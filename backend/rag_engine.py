import re

from backend.database import get_db_connection

from backend.semantic_search import (
    AVAILABLE_DOCUMENT_DOMAINS,
    UNSUPPORTED_ONLY_DOMAINS,
    detect_legal_domain,
    extract_section_references,
    search_legal_chunks,
)

from backend.llm_service import (
    detect_question_language,
    translate_legal_query_for_search,
    generate_legal_answer,
    generate_legal_answer_structured,
    generate_notice_analysis,
    generate_case_answer
)


# =====================================================
# HELPER: BUILD LEGAL CONTEXT AND SOURCE REFERENCES
# =====================================================

_MAX_PREVIEW_CHARS = 250
_MAX_CONTEXT_CHARS = 40000

_NON_SECTION_SCOPED_LABELS = frozenset({
    "Section not identified",
    "Front Matter / Contents",
    "Schedule",
    "Statement of Objects and Reasons",
    "Annexure / Claim Form",
    "Forest Rights Rules",
})

_FOOTNOTE_PREFIX_RE = re.compile(
    r"^(?:subs\.|ins\.|omitted|inserted|substituted|amended|renumbered|replaced|"
    r"the words|the brackets|the figure|for\s+|added\s+|clause\s+|sub-section\s+|"
    r"section\s+|vide\s+|earlier\s+|w\.e\.f\.|ibid\b|s\.\s+|sec\.|see\s+|chapter\s+)",
    re.IGNORECASE,
)

_PREV_LINE_XREF_RE = re.compile(
    r"\b(?:section|sections|sec\.?|sub-section|clause|clauses|rule|rules|article|no\.|act,)\s*$",
    re.IGNORECASE,
)


def _base_section_label(section_number: str) -> tuple[str, bool]:
    """Return normalized base section identifier and whether chunk is an amendment footnote."""
    cleaned = (section_number or "").strip()
    is_footnote = False
    for suffix in (" (Amendment Footnote)", " (Continuation)"):
        if cleaned.endswith(suffix):
            if suffix == " (Amendment Footnote)":
                is_footnote = True
            cleaned = cleaned[: -len(suffix)].strip()
            break
    return cleaned, is_footnote


def _find_target_section_start(text: str, base_section: str) -> int | None:
    """
    Locate start character offset of the explicit heading for `base_section` inside `text`,
    ignoring footnotes and line-wrapped cross-references.
    """
    if not text or not base_section or base_section in _NON_SECTION_SCOPED_LABELS:
        return None

    rule_match = re.match(r"^Rule\s+(\d+)$", base_section, re.IGNORECASE)
    target_token = rule_match.group(1) if rule_match else base_section

    pattern = re.compile(
        rf"(?:^|\n)\s*(?:[1-9]\d?\s*\[)?{re.escape(target_token)}\.\s+([^\n]+)",
    )
    for match in pattern.finditer(text):
        rest = match.group(1).strip()
        if not rest:
            continue
        if _FOOTNOTE_PREFIX_RE.match(rest):
            continue
        if not (rest[0].isupper() or rest[0] in ("(", "[")):
            continue
        # Ensure wrapped "section \n 39." cross-references are not misread as headings
        offset = match.start() + 1 if text[match.start()] == "\n" else match.start()
        preceding = text[:offset].rstrip()
        if preceding and _PREV_LINE_XREF_RE.search(preceding):
            continue
        return offset

    return None


def _find_next_section_boundary(text: str, base_section: str) -> int | None:
    """
    Locate where an unrelated neighbouring subsequent section heading (e.g. 197 after 196,
    or 40 after 39) begins later inside `text`, ignoring footnotes and wrapped xrefs.
    """
    if not text or not base_section or base_section in _NON_SECTION_SCOPED_LABELS:
        return None

    rule_match = re.match(r"^(?:Rule\s+)?(\d+)[A-Za-z]*$", base_section, re.IGNORECASE)
    if not rule_match:
        return None
    base_num = int(rule_match.group(1))

    pattern = re.compile(
        r"(?:^|\n)\s*(?:[1-9]\d?\s*\[)?(\d{1,3})[A-Za-z]?\.\s+([^\n]+)",
    )
    for match in pattern.finditer(text):
        cand_num = int(match.group(1))
        if not (base_num < cand_num <= base_num + 5):
            continue
        rest = match.group(2).strip()
        if not rest or _FOOTNOTE_PREFIX_RE.match(rest):
            continue
        if not (rest[0].isupper() or rest[0] in ("(", "[")):
            continue
        offset = match.start() + 1 if text[match.start()] == "\n" else match.start()
        if offset == 0:
            continue
        preceding = text[:offset].rstrip()
        if preceding and _PREV_LINE_XREF_RE.search(preceding):
            continue
        return offset

    return None


def _strip_leading_page_number(text: str) -> str:
    """Remove standalone PDF page-number header lines at the start of a chunk."""
    return re.sub(r"^\d{1,3}\s*\n+", "", text or "").strip()


def _deduplicate_sequential_overlap(prev_text: str, curr_text: str) -> str:
    """
    Remove already-complete overlapping prefix lines/words when `curr_text` immediately
    continues `prev_text`, snapping cleanly onto an intact clause, subsection, or word boundary.
    """
    cleaned_curr = _strip_leading_page_number(curr_text)
    if not prev_text or not cleaned_curr:
        return cleaned_curr

    prev_tokens = prev_text.split()[-140:]
    curr_token_matches = list(re.finditer(r"\S+", cleaned_curr))
    if len(prev_tokens) < 4 or len(curr_token_matches) < 2:
        return cleaned_curr

    curr_words = [m.group(0) for m in curr_token_matches]

    # Try exact token-suffix overlap first, then tolerate a 1-token mid-word cut at index 0
    matched_end_tok: int | None = None
    for skip_first in (0, 1):
        sub_words = curr_words[skip_first:]
        if not sub_words:
            continue
        max_len = min(len(prev_tokens), len(sub_words))
        for k in range(max_len, 2, -1):
            if prev_tokens[-k:] != sub_words[:k]:
                continue
            if skip_first == 1:
                prev_before = prev_tokens[-(k + 1)] if len(prev_tokens) > k else ""
                if not prev_before.endswith(curr_words[0]):
                    continue
            matched_end_tok = skip_first + k
            break
        if matched_end_tok is not None:
            break

    if matched_end_tok is None:
        return cleaned_curr

    if matched_end_tok >= len(curr_words):
        return ""

    # If the previous chunk ended cleanly on clause punctuation (":" / ";" / "."),
    # start right at the new text after overlap; if it broke mid-clause, anchor back
    # to the start of the active split clause/subsection (or comma / short bridge).
    prev_last = prev_tokens[-1]
    cut_tok = matched_end_tok
    if prev_last[-1:] not in (":", ";", ".", "—", "]"):
        found_boundary = False
        for back in range(matched_end_tok - 1, 0, -1):
            tok = curr_words[back]
            prev_tok = curr_words[back - 1]
            if prev_tok[-1:] in (":", ";", ".", "—") or re.match(r"^\(\d+\)$", tok) or re.match(r"^\([a-z]\)$", tok):
                cut_tok = back
                found_boundary = True
                break
        if not found_boundary:
            for back in range(matched_end_tok - 1, 0, -1):
                if curr_words[back - 1][-1:] == ",":
                    cut_tok = back
                    found_boundary = True
                    break
        if not found_boundary:
            cut_tok = max(skip_first, matched_end_tok - 3)

    return cleaned_curr[curr_token_matches[cut_tok].start() :].strip()


def _truncate_at_word_boundary(text: str, max_chars: int) -> str:
    """Shorten `text` cleanly up to `max_chars` without cutting through a word."""
    normalized = re.sub(r"[ \t]+", " ", (text or "").strip())
    if len(normalized) <= max_chars:
        return normalized
    clipped = normalized[:max_chars]
    last_space = clipped.rfind(" ")
    if last_space >= max_chars // 2:
        return clipped[:last_space].rstrip(" ,;:-")
    return clipped.rstrip()


def _format_citation_preview(
    scoped_text: str,
    base_section: str,
    is_continuation: bool,
    is_footnote: bool,
    has_heading: bool,
) -> str:
    """Build an accurate section-aware preview for `legal_sources.extracted_content`."""
    clean_body = _strip_leading_page_number(scoped_text)
    if not clean_body:
        return ""

    if is_footnote:
        return _truncate_at_word_boundary(clean_body, _MAX_PREVIEW_CHARS)

    if (is_continuation or (base_section not in _NON_SECTION_SCOPED_LABELS and not has_heading)):
        prefix = f"[Continuation of Section {base_section}] "
        remaining_budget = max(80, _MAX_PREVIEW_CHARS - len(prefix))
        return prefix + _truncate_at_word_boundary(clean_body, remaining_budget)

    return _truncate_at_word_boundary(clean_body, _MAX_PREVIEW_CHARS)


def build_legal_context(retrieved_chunks):
    """
    Assemble retrieved statutory chunks into a clean, section-scoped Gemini prompt
    context and section-accurate `legal_sources` metadata.
    """
    context_blocks = []
    sources = []
    total_context_chars = 0
    prev_meta = None
    seen_previews: set[tuple[str, str]] = set()
    context_truncated = False

    for index, chunk in enumerate(retrieved_chunks or [], start=1):

        document_title = chunk.get(
            "document_title",
            "Unknown"
        )

        raw_section = chunk.get("section_number")
        if not raw_section or str(raw_section).strip().lower() in ("not specified", "none", "null", ""):
            section_number = "Section not identified"
        else:
            section_number = str(raw_section).strip()

        base_section, inferred_footnote = _base_section_label(section_number)
        is_footnote = bool(chunk.get("is_amendment_footnote")) or inferred_footnote
        is_continuation = bool(chunk.get("is_continuation"))

        document_id = chunk.get("document_id")
        chunk_index = chunk.get("chunk_index")
        page_number = chunk.get("page_number")
        raw_text = (chunk.get("chunk_text") or "").strip()

        has_heading = False
        scoped_text = raw_text

        if is_footnote:
            if not scoped_text.lower().startswith("amendment footnote"):
                scoped_text = f"Amendment footnote to Section {base_section}:\n{scoped_text}"
        elif base_section not in _NON_SECTION_SCOPED_LABELS:
            heading_offset = _find_target_section_start(raw_text, base_section)
            if heading_offset is not None:
                scoped_text = raw_text[heading_offset:].strip()
                has_heading = True
            else:
                scoped_text = _strip_leading_page_number(raw_text)
                is_continuation = True

            next_offset = _find_next_section_boundary(scoped_text, base_section)
            if next_offset is not None and next_offset > 0:
                trimmed_trailing = scoped_text[:next_offset].strip()
                if trimmed_trailing:
                    scoped_text = trimmed_trailing

        # Deduplicate overlap only when this chunk sequentially continues the preceding chunk
        if (
            not is_footnote
            and prev_meta is not None
            and base_section not in _NON_SECTION_SCOPED_LABELS
            and not has_heading
            and prev_meta["document_title"] == document_title
            and prev_meta["base_section"] == base_section
            and (
                document_id is None
                or prev_meta["document_id"] is None
                or (
                    document_id == prev_meta["document_id"]
                    and chunk_index is not None
                    and prev_meta["chunk_index"] is not None
                    and chunk_index == prev_meta["chunk_index"] + 1
                )
            )
        ):
            deduped = _deduplicate_sequential_overlap(prev_meta["scoped_text"], scoped_text)
            if deduped:
                scoped_text = deduped
            is_continuation = True

        prev_meta = {
            "document_id": document_id,
            "document_title": document_title,
            "base_section": base_section,
            "chunk_index": chunk_index,
            "scoped_text": scoped_text,
        }

        if is_footnote:
            context_section_header = f"{base_section} (Amendment Footnote)"
            source_section_label = f"{base_section} (Amendment Footnote)"
        elif is_continuation and base_section not in _NON_SECTION_SCOPED_LABELS and not has_heading:
            context_section_header = f"{base_section} (Continuation)"
            source_section_label = base_section
        else:
            context_section_header = section_number
            source_section_label = section_number

        block = f"""

LEGAL SOURCE {index}

Document: {document_title}
Section: {context_section_header}
Page: {page_number}

Supporting Legal Content:
{scoped_text}

--------------------------------------------------
"""
        if total_context_chars + len(block) > _MAX_CONTEXT_CHARS and context_blocks:
            context_truncated = True
            break

        context_blocks.append(block)
        total_context_chars += len(block)

        preview = _format_citation_preview(
            scoped_text=scoped_text,
            base_section=base_section,
            is_continuation=is_continuation,
            is_footnote=is_footnote,
            has_heading=has_heading,
        )
        # Avoid duplicate citation previews within the same document/section
        if preview and (document_title, preview) in seen_previews and scoped_text:
            lines_after_first = [ln.strip() for ln in scoped_text.splitlines()[1:] if ln.strip()]
            if lines_after_first:
                preview = _format_citation_preview(
                    scoped_text=" ".join(lines_after_first),
                    base_section=base_section,
                    is_continuation=is_continuation,
                    is_footnote=is_footnote,
                    has_heading=False,
                )
        if preview:
            seen_previews.add((document_title, preview))

        sources.append({
            "document_title": document_title,
            "section_number": source_section_label,
            "page_number": page_number,
            "extracted_content": preview,
        })

    if context_truncated:
        context_blocks.append(
            "\n[NOTICE: Statutory context limit reached; later supporting sources omitted.]\n"
        )

    return "".join(context_blocks), sources


# =====================================================
# 1. GENERAL LEGAL QUESTION ANSWERING
# =====================================================

INSUFFICIENT_KB_MESSAGES = {
    "en": (
        "I could not find sufficient relevant legal information "
        "in the available Indian statutory knowledge base. "
        "The current knowledge base covers the Motor Vehicles Act 1988, "
        "Consumer Protection Act 2019, and Forest Rights Act 2006. "
        "Please consult a qualified legal professional for matters "
        "outside these statutes."
    ),
    "kn": (
        "ಲಭ್ಯವಿರುವ ಭಾರತೀಯ ಶಾಸನಬದ್ಧ ಕಾನೂನು ಜ್ಞಾನಕೋಶದಲ್ಲಿ ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ "
        "ಸಂಬಂಧಿಸಿದ ಸಾಕಷ್ಟು ಕಾನೂನು ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ. ಪ್ರಸ್ತುತ ಈ ವ್ಯವಸ್ಥೆಯು "
        "ಮೋಟಾರು ವಾಹನಗಳ ಕಾಯ್ದೆ 1988 (Motor Vehicles Act, 1988), ಗ್ರಾಹಕ ಸಂರಕ್ಷಣಾ ಕಾಯ್ದೆ 2019 "
        "(Consumer Protection Act, 2019), ಮತ್ತು ಅರಣ್ಯ ಹಕ್ಕುಗಳ ಕಾಯ್ದೆ 2006 (Forest Rights Act, 2006) "
        "ಅನ್ನು ಮಾತ್ರ ಒಳಗೊಂಡಿದೆ. ಈ ಕಾಯ್ದೆಗಳ ವ್ಯಾಪ್ತಿಯ ಹೊರಗಿನ ವಿಷಯಗಳಿಗೆ ದಯವಿಟ್ಟು "
        "ಅರ್ಹ ಕಾನೂನು ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ."
    ),
    "hi": (
        "उपलब्ध भारतीय वैधानिक ज्ञान आधार में आपके प्रश्न से संबंधित "
        "पर्याप्त कानूनी जानकारी उपलब्ध नहीं है। वर्तमान ज्ञान आधार केवल "
        "मोटर वाहन अधिनियम 1988 (Motor Vehicles Act, 1988), उपभोक्ता संरक्षण अधिनियम 2019 "
        "(Consumer Protection Act, 2019), और वन अधिकार अधिनियम 2006 (Forest Rights Act, 2006) "
        "को कवर करता है। इन अधिनियमों के बाहर के कानूनी विषयों के लिए कृपया किसी "
        "योग्य कानूनी विशेषज्ञ से परामर्श लें।"
    ),
}


def generate_rag_response(question: str):

    if not question or not question.strip():
        raise ValueError("Question cannot be empty.")

    question = question.strip()
    detected_language = detect_question_language(question)
    search_query = translate_legal_query_for_search(
        question,
        language_code=detected_language,
    )

    retrieved_chunks = search_legal_chunks(
        search_query,
        top_k=5
    )

    if not retrieved_chunks:

        return {
            "question": question,
            "answer": INSUFFICIENT_KB_MESSAGES.get(
                detected_language,
                INSUFFICIENT_KB_MESSAGES["en"],
            ),
            "sources": [],
            "status": "insufficient_evidence"
        }

    legal_context, sources = build_legal_context(
        retrieved_chunks
    )

    structured_result = generate_legal_answer_structured(
        question,
        legal_context,
        target_language=detected_language,
    )
    answer = structured_result.get("answer", "").strip()
    llm_status = structured_result.get("status", "ANSWERED")

    # Secondary guardrail: inspect both structured status and explicit KB-silence signals
    insufficient_signals = [
        "not covered in the provided",
        "no mention of",
        "provided context does not contain",
        "supplied context does not contain",
        "context does not provide",
        "not mentioned in the trusted legal context",
        "context provided does not mention",
        "does not provide information regarding",
        "cannot be answered using the supplied",
        "knowledge base do not cover",
        "knowledge base does not cover",
        "available statutory provisions in janta-ai",
        "available statutory provisions in the knowledge base do not",
        "does not mention grounds for divorce",
        "does not contain information about copyright",
        "ಜ್ಞಾನಕೋಶದಲ್ಲಿ",
        "ಜ್ಞಾನ ಭಂಡಾರದಲ್ಲಿ",
        "ಒದಗಿಸಲಾದ ಕಾನೂನು ಸಂದರ್ಭವು",
        "ज्ञान आधार में",
        "उपलब्ध वैधानिक प्रावधान",
        "कवर नहीं करते",
        "कवर नहीं करता",
        "पर्याप्त कानूनी जानकारी उपलब्ध नहीं",
    ]
    answer_lower = answer.lower()
    is_insufficient = (
        llm_status == "INSUFFICIENT_EVIDENCE"
        or any(signal in answer_lower for signal in insufficient_signals)
    )

    if is_insufficient:
        # Suppress false citations when the context was determined to be off-topic
        return {
            "question": question,
            "answer": answer,
            "sources": [],
            "status": "insufficient_evidence"
        }

    return {
        "question": question,
        "answer": answer,
        "sources": sources,
        "status": "success"
    }


# =====================================================
# 2. LEGAL NOTICE ANALYSIS WITH RAG (MULTILINGUAL)
# =====================================================

def format_related_case_documents_context(related_documents):
    """Format supporting case documents with DOC-<id> identifiers for cross-checking."""
    if not related_documents:
        return ""

    blocks = []
    for doc in related_documents:
        doc_id = doc.get("notice_id")
        text = (doc.get("extracted_text") or "").strip()
        if not doc_id or not text:
            continue
        blocks.append(
            f"""
EVIDENCE ID: DOC-{doc_id}
DOCUMENT ROLE: {doc.get("document_role") or "Supporting Document"}
FILE NAME: {doc.get("file_name") or "Unknown"}
NOTICE TYPE: {doc.get("notice_type") or "Unspecified"}
ISSUING AUTHORITY: {doc.get("issuing_authority") or "Unspecified"}
RECORDED DATE: {doc.get("notice_date") or "Unspecified"}
CONTENT:
{text[:4000]}
END OF DOCUMENT: DOC-{doc_id}
""".strip()
        )
    return "\n\n--------------------------------------------------\n\n".join(blocks)


def generate_notice_rag_response(
    notice_text: str,
    language: str = "kn",
    notice_id: int | None = None,
    related_documents=None,
):

    if not notice_text or not notice_text.strip():
        raise ValueError("Notice text cannot be empty.")

    notice_text = notice_text.strip()

    retrieved_chunks = search_legal_chunks(
        notice_text[:3000],
        top_k=5
    )

    legal_context, sources = build_legal_context(
        retrieved_chunks
    )

    related_context = format_related_case_documents_context(related_documents)

    answer = generate_notice_analysis(
        notice_text,
        legal_context,
        language=language,
        notice_id=notice_id,
        related_context=related_context,
    )

    return {
        "analysis": answer,
        "retrieved_context": legal_context,
        "sources": sources,
        "status": "success",
        "language": language
    }


# =====================================================
# 3. RETRIEVE ALL DOCUMENTS LINKED TO A CASE
# =====================================================

def retrieve_case_documents(case_id: int):

    connection = get_db_connection()

    if connection is None:
        raise RuntimeError("Database connection failed.")

    cursor = connection.cursor()

    try:

        # Retrieve case information
        cursor.execute(
            """
            SELECT
                id,
                case_title,
                legal_domain,
                case_description,
                status
            FROM legal_cases
            WHERE id = %s
            """,
            (case_id,)
        )

        case_row = cursor.fetchone()

        if not case_row:
            return None

        case_info = {
            "case_id": case_row[0],
            "case_title": case_row[1],
            "legal_domain": case_row[2],
            "case_description": case_row[3],
            "status": case_row[4]
        }

        # Retrieve all linked documents
        cursor.execute(
            """
            SELECT
                n.id,
                cd.document_role,
                n.file_name,
                n.notice_type,
                n.issuing_authority,
                n.notice_date,
                n.extracted_text
            FROM case_documents cd
            JOIN notices n
                ON cd.notice_id = n.id
            WHERE cd.case_id = %s
            ORDER BY cd.created_at ASC, n.id ASC
            """,
            (case_id,)
        )

        document_rows = cursor.fetchall()

        case_context = ""
        document_sources = []

        readable_document_count = 0

        for row in document_rows:

            notice_id = row[0]
            document_role = row[1]
            file_name = row[2]
            notice_type = row[3]
            issuing_authority = row[4]
            notice_date = row[5]
            extracted_text = row[6]

            # Preserve document metadata
            document_sources.append({
                "notice_id": notice_id,
                "document_role": document_role,
                "file_name": file_name,
                "notice_type": notice_type,
                "issuing_authority": issuing_authority,
                "notice_date": (
                    str(notice_date)
                    if notice_date else None
                )
            })

            if extracted_text and extracted_text.strip():

                readable_document_count += 1

                # Give every document a unique evidence identifier
                case_context += f"""

==================================================
CASE DOCUMENT EVIDENCE
==================================================

EVIDENCE ID: DOC-{notice_id}

DOCUMENT ID: {notice_id}

FILE NAME: {file_name}

DOCUMENT ROLE: {document_role}

NOTICE TYPE: {notice_type}

ISSUING AUTHORITY: {issuing_authority}

NOTICE DATE: {notice_date}

DOCUMENT CONTENT:

{extracted_text}

END OF DOCUMENT: DOC-{notice_id}

==================================================
"""

        return {
            "case_info": case_info,
            "case_context": case_context,
            "document_sources": document_sources,
            "total_documents": len(document_rows),
            "readable_documents": readable_document_count
        }

    finally:

        cursor.close()
        connection.close()


# =====================================================
# 4. CASE-LEVEL QUESTION ANSWERING
# =====================================================

def generate_case_rag_response(case_id: int, question: str):

    if not question or not question.strip():
        raise ValueError("Question cannot be empty.")

    if case_id <= 0:
        raise ValueError("Invalid case ID.")

    question = question.strip()
    detected_language = detect_question_language(question)

    # Retrieve all documents belonging to the case
    case_data = retrieve_case_documents(case_id)

    if not case_data:

        return {
            "case_id": case_id,
            "status": "Case not found.",
            "answer": None,
            "document_sources": [],
            "legal_sources": []
        }

    case_info = case_data["case_info"]

    case_context = case_data["case_context"]

    document_sources = case_data["document_sources"]

    if not case_context.strip():

        return {
            "case_id": case_id,
            "case_title": case_info["case_title"],
            "question": question,
            "status": "No readable case documents found.",
            "answer": (
                "No readable document content is available "
                "for this case. Please upload a readable document."
            ),
            "document_sources": document_sources,
            "legal_sources": []
        }

    # Normalize question for English legal retrieval while retaining original language for final answer
    search_question = translate_legal_query_for_search(
        question,
        language_code=detected_language,
    )

    # Detect user-question domain and section refs independently of case metadata
    # so case domain/description never overrides unsupported topics or another statute.
    user_q_domain = detect_legal_domain(search_question)
    if user_q_domain is None and search_question != question:
        user_q_domain = detect_legal_domain(question)

    user_explicit_refs = extract_section_references(search_question)
    if not user_explicit_refs and search_question != question:
        user_explicit_refs = extract_section_references(question)

    if user_q_domain in UNSUPPORTED_ONLY_DOMAINS:
        legal_context = (
            f"UNSUPPORTED LEGAL DOMAIN DETECTED: '{user_q_domain}'.\n"
            "No statutory provisions for this topic exist in the JANTA-AI statutory knowledge base "
            "(which covers only the Motor Vehicles Act, 1988, Consumer Protection Act, 2019, "
            "and Forest Rights Act, 2006).\n"
            "Do NOT apply or cite unrelated Consumer Protection Act or case-domain statutory sections. "
            "State clearly in the response language that the available statutory knowledge base does "
            "not cover this topic, while noting strictly whether the uploaded case documents contain "
            "any relevant factual record."
        )
        answer = generate_case_answer(
            question,
            case_context,
            legal_context,
            target_language=detected_language,
        )
        return {
            "case_id": case_id,
            "case_title": case_info["case_title"],
            "question": question,
            "answer": answer,
            "document_sources": document_sources,
            "legal_sources": [],
            "total_documents": case_data["total_documents"],
            "readable_documents": case_data["readable_documents"],
            "status": "insufficient_evidence",
        }

    # Prepare legal retrieval query: isolate user question when it already identifies an
    # available domain or explicit section so boilerplate case_description cannot hijack focus.
    if user_q_domain in AVAILABLE_DOCUMENT_DOMAINS:
        retrieval_query = search_question
    elif user_explicit_refs:
        retrieval_query = (
            f"Legal domain: {case_info['legal_domain']}\n\n"
            f"User question: {search_question}"
        )
    else:
        retrieval_query = f"""
Legal domain: {case_info['legal_domain']}

Case title: {case_info['case_title']}

Case description: {case_info['case_description']}

User question: {search_question}
"""

    # Retrieve trusted legal knowledge
    retrieved_chunks = search_legal_chunks(
        retrieval_query,
        top_k=5
    )

    legal_context, legal_sources = build_legal_context(
        retrieved_chunks
    )

    # Generate case-specific answer
    answer = generate_case_answer(
        question,
        case_context,
        legal_context,
        target_language=detected_language,
    )

    return {
        "case_id": case_id,
        "case_title": case_info["case_title"],
        "question": question,
        "answer": answer,
        "document_sources": document_sources,
        "legal_sources": legal_sources,
        "total_documents": case_data["total_documents"],
        "readable_documents": case_data["readable_documents"],
        "status": "success"
    }


# =====================================================
# 5. TEST CASE-LEVEL RAG
# =====================================================

if __name__ == "__main__":

    test_case_id = 1

    test_question = (
        "What are the important events and dates "
        "mentioned in the uploaded documents?"
    )

    result = generate_case_rag_response(
        test_case_id,
        test_question
    )

    print("\nJANTA-AI CASE RESPONSE:\n")

    print(result)
