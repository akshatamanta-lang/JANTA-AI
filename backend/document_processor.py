import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from pypdf import PdfReader


# =========================================================
# 1. REGULAR EXPRESSIONS
# =========================================================

SECTION_PATTERN = re.compile(
    r"^\s*(?:Section\s+)?(\d+[A-Z]?)\.\s+([A-Z][^\n]*)"
)

SUBSECTION_PATTERN = re.compile(
    r"^\s*\((\d+)\)\s*"
)

SECTION_ONE_PATTERN = re.compile(
    r"(?:^|\n)\s*"
    r"1\.\s*Short\s+title,\s*extent,\s*"
    r"commencement\s+and\s+application"
    r"\s*\.\s*[—–-]?\s*"
    r"\(?1\)?\s*"
    r"This\s+Act\s+may\s+be\s+called\b",
    re.IGNORECASE
)

OBJECTS_REASONS_PATTERN = re.compile(
    r"STATEMENT\s+OF\s+OBJECTS\s+AND\s+REASONS",
    re.IGNORECASE
)

AMENDING_ACTS_PATTERN = re.compile(
    r"LIST\s+OF\s+AMENDING\s+ACTS",
    re.IGNORECASE
)

AMENDMENT_NOTE_PATTERN = re.compile(
    r"^\s*\d+[A-Z]?\.\s*"
    r"(?:Ins\.|Subs\.|Omitted|Inserted|Substituted|"
    r"Amended|Renumbered|Replaced)\s+by\b",
    re.IGNORECASE
)


# =========================================================
# 2. TEXT CLEANING
# =========================================================

def clean_text(text: str) -> str:
    """Clean extracted PDF text while preserving paragraphs."""

    if not text:
        return ""

    text = text.replace("\x00", " ")
    text = text.replace("\r\n", "\n")
    text = text.replace("\r", "\n")

    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


# =========================================================
# 3. PDF PAGE EXTRACTION
# =========================================================

def extract_pages_from_pdf(file_path: str) -> List[Dict]:
    """Extract PDF text page by page."""

    pdf_path = Path(file_path)

    if not pdf_path.exists():
        raise FileNotFoundError(
            f"PDF file not found: {file_path}"
        )

    if not pdf_path.is_file():
        raise ValueError(
            f"Not a valid file: {file_path}"
        )

    pages = []

    try:
        reader = PdfReader(str(pdf_path))

        for page_number, page in enumerate(reader.pages, start=1):
            extracted_text = page.extract_text() or ""

            pages.append({
                "page_number": page_number,
                "text": clean_text(extracted_text)
            })

    except Exception as error:
        raise RuntimeError(
            f"PDF extraction failed: {error}"
        ) from error

    return pages


def extract_text_from_pdf(file_path: str) -> str:
    """Backward-compatible function returning complete PDF text."""

    pages = extract_pages_from_pdf(file_path)

    return "\n\n".join(
        page["text"]
        for page in pages
        if page["text"]
    ).strip()


# =========================================================
# 4. AMENDMENT NOTE DETECTION
# =========================================================

def is_amendment_note(line: str) -> bool:
    """
    Identify amendment footnotes.

    Examples:
        1. Ins. by Act 33 of 2021...
        2. Subs. by Act 17 of 2026...
    """

    if not line:
        return False

    return bool(
        AMENDMENT_NOTE_PATTERN.match(line.strip())
    )


# =========================================================
# 5. LEGAL SECTION DETECTION
# =========================================================

def detect_legal_section(line: str) -> Optional[str]:
    """Detect a statutory section heading, excluding amendment notes."""

    if not line:
        return None

    line = line.strip()

    if is_amendment_note(line):
        return None

    match = SECTION_PATTERN.match(line)

    if match:
        return match.group(1)

    return None


# =========================================================
# 6. SUBSECTION DETECTION
# =========================================================

def detect_subsection(line: str) -> Optional[str]:
    """Detect numbered subsections such as (1), (2), (3)."""

    if not line:
        return None

    match = SUBSECTION_PATTERN.match(line.strip())

    if match:
        return match.group(1)

    return None


# =========================================================
# 7. STATUTORY BODY PAGE DETECTION
# =========================================================

def find_statutory_body_pages(
    pages: List[Dict]
) -> Tuple[Optional[int], Optional[int]]:
    """
    Find the actual statutory body.

    Beginning:
        Actual Section 1 provision containing
        'This Act may be called'.

    End:
        Page immediately before Statement of
        Objects and Reasons.
    """

    body_start = None
    body_end = None

    for page in pages:

        page_number = page["page_number"]
        page_text = page["text"]

        if body_start is None:

            if SECTION_ONE_PATTERN.search(page_text):
                body_start = page_number

                if OBJECTS_REASONS_PATTERN.search(page_text):
                    body_end = page_number - 1
                    break

                continue

        if body_start is not None:

            if OBJECTS_REASONS_PATTERN.search(page_text):
                body_end = page_number - 1
                break

    return body_start, body_end


# =========================================================
# 8. TABLE OF CONTENTS DETECTION
# =========================================================

def is_table_of_contents_page(page_text: str) -> bool:
    """Identify explicitly labelled Table of Contents pages."""

    if not page_text:
        return False

    patterns = [
        r"ARRANGEMENT\s+OF\s+SECTIONS",
        r"TABLE\s+OF\s+CONTENTS",
        r"LIST\s+OF\s+SECTIONS"
    ]

    return any(
        re.search(pattern, page_text, re.IGNORECASE)
        for pattern in patterns
    )


# =========================================================
# 9. TEXT CHUNKING WITH OVERLAP
# =========================================================

def split_text_with_overlap(
    text: str,
    chunk_size: int = 1000,
    overlap: int = 200
) -> List[str]:
    """Split text into overlapping character-based chunks."""

    if not text or not text.strip():
        return []

    if chunk_size <= 0:
        raise ValueError(
            "chunk_size must be greater than zero"
        )

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "Overlap must be non-negative and smaller than chunk_size"
        )

    text = text.strip()

    if len(text) <= chunk_size:
        return [text]

    chunks = []
    start = 0
    step = chunk_size - overlap

    while start < len(text):

        end = min(start + chunk_size, len(text))

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end == len(text):
            break

        start += step

    return chunks


# =========================================================
# 10. PAGE-AWARE LEGAL CHUNKING
# =========================================================

def create_page_aware_chunks(
    pages: List[Dict],
    chunk_size: int = 1000,
    overlap: int = 200
) -> List[Dict]:
    """
    Generate page-aware legal document chunks.

    Preserves:
        - Chunk index
        - Chunk text
        - PDF page number
        - Legal section number
        - Legal subsection number

    Amendment notes are retained without statutory
    section or subsection metadata.

    Section context continues across PDF pages.
    """

    if not pages:
        return []

    if chunk_size <= 0:
        raise ValueError(
            "chunk_size must be greater than zero"
        )

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "Overlap must be non-negative and smaller than chunk_size"
        )

    chunks = []

    body_start, body_end = find_statutory_body_pages(pages)

    current_section = None
    current_subsection = None

    for page in pages:

        page_number = page["page_number"]
        page_text = page["text"]

        if not page_text:
            continue

        is_statutory_page = (
            body_start is not None
            and page_number >= body_start
            and (
                body_end is None
                or page_number <= body_end
            )
        )

        is_amending_acts_page = bool(
            AMENDING_ACTS_PATTERN.search(page_text)
        )

        is_toc_page = is_table_of_contents_page(page_text)

        allow_section_detection = (
            is_statutory_page
            and not is_amending_acts_page
            and not is_toc_page
        )

        current_text = []

        # Metadata for the current buffer.
        buffer_section = None
        buffer_subsection = None

        def save_current_buffer():
            nonlocal current_text

            if not current_text:
                return

            combined_text = "\n".join(current_text).strip()

            if not combined_text:
                current_text = []
                return

            text_chunks = split_text_with_overlap(
                combined_text,
                chunk_size=chunk_size,
                overlap=overlap
            )

            for text_chunk in text_chunks:

                chunks.append({
                    "chunk_index": len(chunks),
                    "chunk_text": text_chunk,
                    "page_number": page_number,
                    "section_number": buffer_section,
                    "subsection_number": buffer_subsection
                })

            current_text = []

        for line in page_text.split("\n"):

            line = line.strip()

            if not line:
                continue

            # -------------------------------------------------
            # AMENDMENT FOOTNOTES
            # -------------------------------------------------

            if allow_section_detection and is_amendment_note(line):

                save_current_buffer()

                # Preserve the amendment note as text, but
                # do not assign it to a statutory section.
                chunks.append({
                    "chunk_index": len(chunks),
                    "chunk_text": line,
                    "page_number": page_number,
                    "section_number": None,
                    "subsection_number": None
                })

                continue

            detected_section = None
            detected_subsection = None

            if allow_section_detection:

                detected_section = detect_legal_section(line)

                detected_subsection = detect_subsection(line)

            # -------------------------------------------------
            # NEW LEGAL SECTION
            # -------------------------------------------------

            if detected_section is not None:

                save_current_buffer()

                current_section = detected_section
                current_subsection = None

                buffer_section = current_section
                buffer_subsection = current_subsection

                current_text.append(line)

                continue

            # -------------------------------------------------
            # NEW LEGAL SUBSECTION
            # -------------------------------------------------

            if detected_subsection is not None:

                save_current_buffer()

                current_subsection = detected_subsection

                buffer_section = current_section
                buffer_subsection = current_subsection

                current_text.append(line)

                continue

            # -------------------------------------------------
            # NORMAL TEXT
            # -------------------------------------------------

            if not current_text:

                if allow_section_detection:
                    buffer_section = current_section
                    buffer_subsection = current_subsection
                else:
                    buffer_section = None
                    buffer_subsection = None

            current_text.append(line)

        save_current_buffer()

    return chunks


# =========================================================
# 11. BACKWARD-COMPATIBLE CHUNKING
# =========================================================

def create_chunks(
    text: str,
    chunk_size: int = 1000,
    overlap: int = 200
) -> List[str]:
    """General-purpose chunking function."""

    return split_text_with_overlap(
        text,
        chunk_size=chunk_size,
        overlap=overlap
    )