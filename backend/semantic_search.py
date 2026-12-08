import hashlib
import re
from sentence_transformers import SentenceTransformer
from pgvector.psycopg2 import register_vector

from backend.database import get_db_connection


# ============================================================
# CONFIGURATION
# ============================================================

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

RRF_K = 60
CANDIDATE_COUNT = 25

# Hardening thresholds & duplicate suppression configuration
MAX_COSINE_DISTANCE = 0.52       # Vector distance cutoff (~0.48 cosine similarity)
MIN_KEYWORD_RELEVANCE = 0.001     # Full-text ts_rank_cd cutoff
SUPPRESSED_DOCUMENT_IDS = (4,)    # Suppress duplicate Forest Rights Act clone doc 4

model = SentenceTransformer(MODEL_NAME)


# ============================================================
# SUPPORTED LEGAL DOMAINS
# ============================================================

# Domains backed by documents currently indexed in `legal_documents`
AVAILABLE_DOCUMENT_DOMAINS = frozenset({
    "Forest Rights",
    "Motor Vehicles",
    "Consumer Protection",
})

# Domains intentionally recognized to avoid cross-domain pollution on unsupported topics
UNSUPPORTED_ONLY_DOMAINS = frozenset({
    "Labour and Employment",
    "Property and Land",
    "Cybercrime and IT",
    "Government Schemes and Notices",
    "Intellectual Property and Copyright",
    "Family and Matrimonial Law",
    "Constitutional Law",
    "Criminal Law",
})

DOMAIN_KEYWORDS = {
    "Forest Rights": [
        "forest rights",
        "forest right",
        "forest rights act",
        "fra act",
        "forest dwelling",
        "forest dweller",
        "traditional forest dweller",
        "scheduled tribe",
        "scheduled tribes",
        "tribal forest",
        "forest land",
        "community forest",
        "community forest resource",
        "minor forest produce",
        "three generations",
        "gram sabha",
        "recognition of forest rights",
        "ಅರಣ್ಯ ಹಕ್ಕು",
        "ಗ್ರಾಮ ಸಭೆ",
        "वन अधिकार",
        "ग्राम सभा",
    ],

    "Motor Vehicles": [
        "motor vehicle",
        "motor vehicles act",
        "third party insurance",
        "third-party insurance",
        "vehicle insurance",
        "motor insurance",
        "car insurance",
        "bike insurance",
        "two wheeler insurance",
        "uninsured vehicle",
        "without insurance",
        "driving without insurance",
        "insurance certificate",
        "traffic",
        "road accident",
        "hit and run",
        "driving licence",
        "driving license",
        "vehicle registration",
        "registration certificate",
        "rc transfer",
        "traffic challan",
        "traffic fine",
        "road safety",
        "vehicle owner",
        "vehicle permit",
        "rto",
        "drunk driving",
        "drink driving",
        "breath analyser",
        "breath analyzer",
        "overspeeding",
        "over speeding",
        "excessive speed",
        "speed limit",
        "speeding",
        "helmet",
        "protective headgear",
        "seatbelt",
        "seat belt",
        "vehicle",
        "motorcycle",
        "scooter",
        "car",
        "bike",
        "ಮೋಟಾರು ವಾಹನ",
        "ವಾಹನ ಚಲಾಯಿಸ",
        "ವಿಮೆ ಇಲ್ಲದೆ",
        "ಕುಡಿದು ವಾಹನ",
        "ಅಪಘಾತ",
        "मोटर वाहन",
        "बिना बीमा",
        "शराब पीकर",
        "वाहन दुर्घटना",
    ],

    "Consumer Protection": [
        "consumer protection",
        "consumer complaint",
        "consumer court",
        "consumer commission",
        "consumer dispute",
        "consumer rights",
        "defective product",
        "defective goods",
        "defect in goods",
        "faulty product",
        "damaged product",
        "damaged goods",
        "deficiency in service",
        "unfair trade practice",
        "misleading advertisement",
        "product liability",
        "refund",
        "replacement",
        "exchange",
        "expired product",
        "expired goods",
        "expiry date",
        "spurious goods",
        "adulterated",
        "warranty",
        "guarantee",
        "overcharging",
        "mrp",
        "unfair contract",
        "shopkeeper",
        "seller",
        "e-commerce",
        "ecommerce",
        "consumer",
        "ಗ್ರಾಹಕ",
        "ಉತ್ಪನ್ನದ ಹೊಣೆಗಾರಿಕೆ",
        "ತಯಾರಿಕಾ ದೋಷ",
        "ದೋಷಪೂರಿತ",
        "ಮರುಪಾವತಿ",
        "उपभोक्ता",
        "उत्पाद दायित्व",
        "निर्माण दोष",
        "रिफंड",
        "रिप्लेसमेंट",
        "district commission",
        "state commission",
        "national commission",
        "consumer disputes redressal commission",
        "district consumer disputes redressal commission",
        "district consumer forum",
        "ಜಿಲ್ಲಾ ಆಯೋಗ",
        "ಜಿಲ್ಲಾ ಗ್ರಾಹಕ ಆಯೋಗ",
        "ಜಿಲ್ಲಾ ಗ್ರಾಹಕ",
        "ರಾಜ್ಯ ಆಯೋಗ",
        "ರಾಷ್ಟ್ರೀಯ ಆಯೋಗ",
        "ಜಿಲ್ಲಾ ವೇದಿಕೆ",
        "जिला आयोग",
        "जिला उपभोक्ता आयोग",
        "जिला उपभोक्ता",
        "राज्य आयोग",
        "राष्ट्रीय आयोग",
        "उपभोक्ता विवाद निवारण आयोग",
        "उपभोक्ता आयोग",
    ],

    "Labour and Employment": [
        "labour law",
        "labor law",
        "employment",
        "employee",
        "employer",
        "minimum wages",
        "minimum wage",
        "wages",
        "salary",
        "gratuity",
        "provident fund",
        "epf",
        "workplace",
        "industrial dispute",
        "maternity benefit",
        "labour code",
        "unfair dismissal",
        "factory worker",
    ],

    "Property and Land": [
        "property registration",
        "land ownership",
        "land dispute",
        "sale deed",
        "rental agreement",
        "tenant",
        "landlord",
        "eviction",
        "inheritance",
        "mutation",
        "khata",
        "property rights",
        "lease agreement",
        "security deposit",
    ],

    "Cybercrime and IT": [
        "cybercrime",
        "cyber crime",
        "online fraud",
        "cyber fraud",
        "upi fraud",
        "phishing",
        "hacking",
        "identity theft",
        "data breach",
        "information technology act",
        "it act",
        "digital fraud",
        "online harassment",
        "unauthorised access",
        "ಸೈಬರ್ ಅಪರಾಧ",
        "ಯುಪಿಐ ವಂಚನೆ",
        "ಆನ್‌ಲೈನ್ ವಂಚನೆ",
        "साइबर अपराध",
        "यूपीआई धोखाधड़ी",
        "ऑनलाइन धोखाधड़ी",
    ],

    "Government Schemes and Notices": [
        "government scheme",
        "government notice",
        "government order",
        "government benefit",
        "subsidy",
        "pension scheme",
        "welfare scheme",
        "eligibility for scheme",
        "government assistance",
        "beneficiary",
        "public notice",
        "department notice",
    ],

    "Intellectual Property and Copyright": [
        "copyright",
        "copyright act",
        "copyright infringement",
        "copyright law",
        "copyright owner",
        "intellectual property",
        "trademark",
        "trade mark",
        "patent",
        "plagiarism",
        "piracy",
        "ಕಾಪಿರೈಟ್",
        "ಹಕ್ಕುಸ್ವಾಮ್ಯ",
        "कॉपीराइट",
        "बौद्धिक संपदा",
    ],

    "Family and Matrimonial Law": [
        "divorce",
        "mutual consent divorce",
        "mutual consent",
        "alimony",
        "child custody",
        "custody",
        "maintenance",
        "dowry",
        "domestic violence",
        "hindu marriage",
        "special marriage",
        "matrimonial",
        "ವಿಚ್ಛೇದನ",
        "ಜೀವನಾಂಶ",
        "तलाक",
        "विवाह विच्छेद",
    ],

    "Constitutional Law": [
        "constitution of india",
        "constitutional",
        "fundamental right",
        "fundamental rights",
        "writ petition",
        "habeas corpus",
        "article 14",
        "article 19",
        "article 21",
        "article 32",
        "ಸಂವಿಧಾನ",
        "ಮೂಲಭೂತ ಹಕ್ಕು",
        "ವಿಧಿ 21",
        "ಆರ್ಟಿಕಲ್ 21",
        "ಆರ್ಟಿಕಲ್ 14",
        "ಆರ್ಟಿಕಲ್ 19",
        "ಆರ್ಟಿಕಲ್ 32",
        "संविधान",
        "मौलिक अधिकार",
        "अनुच्छेद",
        "आर्टिकल 21",
    ],

    "Criminal Law": [
        "indian penal code",
        "bharatiya nyaya sanhita",
        "criminal procedure",
        "anticipatory bail",
        "first information report",
        "ipc",
        "bns",
        "crpc",
        "bnss",
        "fir",
        "bail",
        "murder",
        "theft",
    ],
}


# ============================================================
# DOMAIN DETECTION
# ============================================================

def _keyword_matches_question(keyword: str, question_lower: str) -> bool:
    """Match multi-word phrases and single keywords safely across ASCII and agglutinative Indic scripts."""
    if " " in keyword or "-" in keyword or any(ord(ch) > 127 for ch in keyword):
        return keyword in question_lower
    return bool(re.search(rf"(?<!\w){re.escape(keyword)}(?!\w)", question_lower))


def detect_legal_domain(question: str):
    """
    Identify the likely legal domain from the user's question.

    Prioritizes domains backed by indexed knowledge-base documents whenever any
    available domain matches, preventing phantom domain names or incidental keyword
    overlaps from blocking retrievable answers.

    Returns:
        Domain name if a clear domain is identified.
        None if ambiguous across multiple available domains or unclear.
    """

    question_lower = question.lower()

    available_scores = {}
    unsupported_scores = {}

    for domain, keywords in DOMAIN_KEYWORDS.items():
        score = 0
        for keyword in keywords:
            if _keyword_matches_question(keyword, question_lower):
                score += len(keyword.split())

        if score > 0:
            if domain in AVAILABLE_DOCUMENT_DOMAINS:
                available_scores[domain] = score
            else:
                unsupported_scores[domain] = score

    # Disambiguate seller/sale terms between Motor Vehicles transfer and Consumer Protection
    if "Consumer Protection" in available_scores and "Motor Vehicles" in available_scores:
        has_consumer_signal = any(
            _keyword_matches_question(term, question_lower)
            for term in (
                "consumer", "refund", "replacement", "defective", "expired",
                "warranty", "unfair trade", "deficiency", "shopkeeper",
                "district commission", "redressal commission", "product liability",
            )
        )
        has_mv_signal = any(
            _keyword_matches_question(term, question_lower)
            for term in ("motor vehicle", "rc transfer", "registration certificate", "rto", "insurance", "speeding", "drunk driving", "licence", "license", "helmet", "traffic")
        )
        if has_consumer_signal and not has_mv_signal:
            available_scores.pop("Motor Vehicles", None)

    if available_scores:
        highest_score = max(available_scores.values())
        matching_domains = [
            domain
            for domain, score in available_scores.items()
            if score == highest_score
        ]
        if len(matching_domains) > 1:
            return None
        return matching_domains[0]

    if unsupported_scores:
        highest_score = max(unsupported_scores.values())
        matching_unsupported = [
            domain
            for domain, score in unsupported_scores.items()
            if score == highest_score
        ]
        if len(matching_unsupported) > 1:
            return matching_unsupported[0]
        return matching_unsupported[0]

    return None


# ============================================================
# QUERY EXPANSION
# ============================================================

_MOTOR_TRANSFER_RE = re.compile(
    r"\b(?:transfer|transferred|transferring|selling|sold|sell|buyer|seller|ownership|rc transfer|change of ownership|transferor|transferee)\b",
    re.IGNORECASE,
)


def _is_motor_transfer_query(question_lower: str) -> bool:
    """Detect whether a Motor Vehicles query genuinely asks about ownership/RC transfer."""
    if _MOTOR_TRANSFER_RE.search(question_lower):
        return True
    if "registration certificate" in question_lower and any(
        term in question_lower for term in ("change", "name", "sale", "buy", "new owner")
    ):
        return True
    return False


def _is_product_liability_query(question_lower: str) -> bool:
    """Detect Consumer Protection Chapter VI product liability queries across EN/KN/HI."""
    if any(
        term in question_lower
        for term in (
            "product liability",
            "product manufacturer",
            "product service provider",
            "product seller",
            "ಉತ್ಪನ್ನದ ಹೊಣೆಗಾರಿಕೆ",
            "उत्पाद दायित्व",
        )
    ):
        return True
    return "liability" in question_lower and (
        "manufacturer" in question_lower
        and ("seller" in question_lower or "service provider" in question_lower)
    )


def _is_district_orders_query(question_lower: str) -> bool:
    """Detect Consumer Commission relief/orders queries without triggering on bare 'commission'."""
    return any(
        term in question_lower
        for term in ("order", "orders", "findings", "relief", "directions", "direct", "remedy", "remedies")
    ) and any(
        term in question_lower
        for term in ("district commission", "consumer commission", "redressal commission")
    )


def _append_unique_queries(queries: list[str], additions: list[str]) -> None:
    """Append expansion queries while avoiding duplicates."""
    seen = {q.strip().lower() for q in queries}
    for item in additions:
        cleaned = item.strip()
        if cleaned and cleaned.lower() not in seen:
            queries.append(cleaned)
            seen.add(cleaned.lower())


_INDIC_DIGIT_TRANS = str.maketrans(
    "०१२३४५६७८९"
    "೦೧೨೩೪೫೬೭೮೯",
    "01234567890123456789",
)


def _normalize_for_section_extraction(text: str) -> str:
    """Normalize Indic numerals and zero-width joiners cleanly before statutory extraction."""
    if not text:
        return ""
    return text.translate(_INDIC_DIGIT_TRANS).replace("\u200c", "").replace("\u200d", "")


_EXPLICIT_SECTION_RE = re.compile(
    r"(?:(?<![A-Za-z0-9])(?:sections?|secs?\.?|s\.)\s+|"
    r"(?:^|(?<=[\s(\[\"',.]))(?:ಕಲಂ(?:ಗಳು|ಗಳ|ಗಳಲ್ಲಿ|ಗಳಲ್ಲ|ರ)?|ಸೆಕ್ಷನ್(?:ಗಳು|ಗಳ|ಗೆ)?)\s*|"
    r"(?:^|(?<=[\s(\[\"',.]))(?:धारा(?:एं|एँ|ओं)?)\s*)"
    r"([1-9][0-9]{0,2}[A-Za-z]?)"
    r"(?:\s*\(\s*([0-9]+)\s*\)(?:\s*[-–]\s*\(\s*([0-9]+)\s*\))?)?"
    r"(?:\s*\(\s*([a-zA-Z])\s*\)(?:\s*[-–]\s*\(\s*([a-zA-Z])\s*\))?)?"
    r"(?![A-Za-z0-9])",
    re.IGNORECASE,
)

_CHAINED_SECTION_RE = re.compile(
    r"^(?:\s*,\s*|\s+and\s+|\s*&\s*|\s+(?:ಮತ್ತು|ಹಾಗೂ|और|तथा|एवं)\s+)"
    r"(?!(?:section|sec\.?|article|अनुच्छेद|chapter|अध्याय|ಅಧ್ಯಾಯ)\b)"
    r"([1-9][0-9]{0,2}[A-Za-z]?)"
    r"(?:\s*\(\s*([0-9]+)\s*\)(?:\s*[-–]\s*\(\s*([0-9]+)\s*\))?)?"
    r"(?:\s*\(\s*([a-zA-Z])\s*\)(?:\s*[-–]\s*\(\s*([a-zA-Z])\s*\))?)?"
    r"(?![A-Za-z0-9])",
    re.IGNORECASE,
)

_EXPLICIT_RULE_RE = re.compile(
    r"\brules?\s+([1-9][0-9]?)(?![A-Za-z0-9])",
    re.IGNORECASE,
)

_SUBSEC_OF_SECTION_RE = re.compile(
    r"\b(?:clause\s*\(\s*([a-zA-Z])\s*\)\s+of\s+)?"
    r"sub[-\s]?sections?\s*\(\s*([0-9]+)\s*\)(?:\s*[-–]\s*\(\s*([0-9]+)\s*\))?\s+of\s+"
    r"(?:section|sec\.?)\s+([1-9][0-9]{0,2}[A-Za-z]?)(?![A-Za-z0-9])",
    re.IGNORECASE,
)

_DOMAIN_ACT_LABELS = {
    "motor vehicles": "Motor Vehicles Act 1988",
    "consumer protection": "Consumer Protection Act 2019",
    "forest rights": "Forest Rights Act 2006",
}


def _normalize_section_token(raw_section: str) -> str:
    """Normalize section number token (e.g., '192a' -> '192A', '39' -> '39')."""
    match = re.match(r"^(\d+)([A-Za-z]*)$", raw_section.strip())
    if not match:
        return raw_section.strip()
    return f"{match.group(1)}{match.group(2).upper()}"


def extract_section_references(question: str) -> list[dict]:
    """
    Extract explicit statutory section and rule references across English, Kannada,
    and Hindi (never confusing Constitutional Articles or Chapters with statutory Sections).

    Examples:
        - "Section 196 of the Motor Vehicles Act" -> [{"section": "196", ...}]
        - "Section 39(1)(k)-(n)" -> [{"section": "39", "subsection": "1", "clause": "k", "clause_end": "n", ...}]
        - "Section 39(2)-(4)" -> [{"section": "39", "subsection": "2", "subsection_end": "4", ...}]
        - "ಕಲಂ 84 ಮತ್ತು 86" -> [{"section": "84", ...}, {"section": "86", ...}]
        - "धारा 84 और 86" -> [{"section": "84", ...}, {"section": "86", ...}]
    """
    if not question:
        return []

    norm_question = _normalize_for_section_extraction(question)
    refs: list[dict] = []
    seen_keys: set[tuple[str, str, str | None, str | None]] = set()

    def _add_ref(
        kind: str,
        sec: str,
        sub: str | None = None,
        clause: str | None = None,
        sub_end: str | None = None,
        clause_end: str | None = None,
    ) -> None:
        norm_sec = sec if kind == "rule" else _normalize_section_token(sec)
        norm_sub = sub.strip() if sub else None
        norm_clause = clause.strip().lower() if clause else None
        if norm_sub is None and norm_clause is None:
            if any(
                r["kind"] == kind and r["section"].upper() == norm_sec.upper()
                for r in refs
            ):
                return
        key = (kind, norm_sec.upper(), norm_sub, norm_clause)
        if key not in seen_keys:
            seen_keys.add(key)
            entry = {
                "kind": kind,
                "section": norm_sec,
                "subsection": norm_sub,
                "clause": norm_clause,
            }
            if sub_end and sub_end.strip():
                entry["subsection_end"] = sub_end.strip()
            if clause_end and clause_end.strip():
                entry["clause_end"] = clause_end.strip().lower()
            refs.append(entry)

    # 1. Explicit "clause (x) of sub-section (y) of section Z" forms first
    for match in _SUBSEC_OF_SECTION_RE.finditer(norm_question):
        _add_ref(
            "section",
            match.group(4),
            match.group(2),
            match.group(1),
            sub_end=match.group(3),
        )

    # 2. Explicit EN/KN/HI Section/ಕಲಂ/ಸೆಕ್ಷನ್/धारा + chained lists
    for match in _EXPLICIT_SECTION_RE.finditer(norm_question):
        _add_ref(
            "section",
            match.group(1),
            match.group(2),
            match.group(4),
            sub_end=match.group(3),
            clause_end=match.group(5),
        )
        tail_pos = match.end()
        while True:
            chained = _CHAINED_SECTION_RE.match(norm_question[tail_pos:])
            if not chained:
                break
            _add_ref(
                "section",
                chained.group(1),
                chained.group(2),
                chained.group(4),
                sub_end=chained.group(3),
                clause_end=chained.group(5),
            )
            tail_pos += chained.end()

    # 3. Forest Rights Rule references ("Rule 4")
    for match in _EXPLICIT_RULE_RE.finditer(norm_question):
        _add_ref("rule", f"Rule {match.group(1)}")

    return refs


def expand_query(question: str, domain=None):
    """
    Expand legal questions with targeted statutory search queries across
    Forest Rights, Motor Vehicles, and Consumer Protection domains.
    """

    queries = [question]

    question_lower = question.lower()

    # Detect domain if not provided.
    resolved_domain = domain or detect_legal_domain(question)

    # Normalise domain name.
    if isinstance(resolved_domain, str):
        resolved_domain = resolved_domain.strip().lower()

    # Do not generate speculative expansions for unsupported domains.
    if resolved_domain in {d.lower() for d in UNSUPPORTED_ONLY_DOMAINS}:
        return queries

    explicit_refs = extract_section_references(question)
    explicit_sec_set = {
        ref["section"].upper()
        for ref in explicit_refs
        if ref["kind"] == "section"
    }
    act_label = _DOMAIN_ACT_LABELS.get(resolved_domain or "", "")

    # --------------------------------------------------------
    # EXPLICIT SECTION EXPANSION (ALL DOMAINS)
    # --------------------------------------------------------
    if explicit_refs:
        max_explicit = 2 if len(question) > 800 else 4
        seen_exp_secs: set[str] = set()
        for ref in explicit_refs:
            sec = ref["section"]
            if sec.upper() in seen_exp_secs:
                continue
            seen_exp_secs.add(sec.upper())
            if ref["kind"] == "rule":
                _append_unique_queries(queries, [
                    f"{act_label or 'Forest Rights Rules'} {sec} Gram Sabha procedure claim"
                ])
            else:
                parts = [p for p in (act_label, f"Section {sec}") if p]
                if ref.get("subsection"):
                    parts.append(f"({ref['subsection']})")
                if ref.get("clause"):
                    parts.append(f"({ref['clause']})")
                base_sec_query = " ".join(parts)
                if resolved_domain == "consumer protection" and sec == "39":
                    _append_unique_queries(queries, [
                        f"Consumer Protection Act 2019 Section 39 Findings of District Commission order directing opposite party",
                        "Section 39(1) remove defect replace goods refund interest compensation punitive damages hazardous unfair trade corrective advertisement costs",
                    ])
                elif resolved_domain == "motor vehicles" and sec == "196":
                    _append_unique_queries(queries, [
                        "Section 196 Motor Vehicles Act driving uninsured vehicle causes or allows "
                        "first contravention subsequent contravention penalty base premium Section 147(2) amendment",
                    ])
                else:
                    _append_unique_queries(queries, [base_sec_query])
            if len(seen_exp_secs) >= max_explicit:
                break

    # --------------------------------------------------------
    # FOREST RIGHTS
    # --------------------------------------------------------

    if resolved_domain == "forest rights":
        is_gram_sabha_query = any(
            term in question_lower
            for term in ("gram sabha", "committee", "procedure", "process", "vesting", "authority", "verify claim", "sub-divisional", "district level")
        )
        is_eligibility_query = any(
            term in question_lower
            for term in ("eligible", "eligibility", "scheduled tribe", "traditional", "generation", "25 years", "twenty-five", "december 2005", "who is")
        )

        if is_gram_sabha_query and not is_eligibility_query:
            _append_unique_queries(queries, [
                (
                    "Section 6 Authorities and procedure for vesting of forest rights "
                    "Gram Sabha shall be the authority to initiate process determining individual community forest rights"
                ),
                (
                    "Rule 3 Rule 4 Gram Sabha Forest Rights Committee receive claims consolidate "
                    "verify prepare map pass resolution forest rights"
                ),
                (
                    "Section 6(1) Gram SabhaSub-Divisional Level Committee District Level Committee "
                    "recommend record of forest rights"
                ),
            ])
        elif not explicit_refs:
            _append_unique_queries(queries, [
                (
                    "Section 2(c) definition of forest dwelling Scheduled Tribes, "
                    "residence and dependence on forest land for livelihood"
                ),
                (
                    "Section 2(o) definition of other traditional forest dweller, "
                    "three generations before 13 December 2005"
                ),
                (
                    "Meaning of generation as twenty-five years under the "
                    "Forest Rights Act"
                ),
                (
                    "Section 4 eligibility conditions and recognition of forest rights"
                ),
                (
                    "Section 4(3) occupation of forest land before 13 December 2005"
                ),
                (
                    "Section 6 Gram Sabha authority and procedure for vesting of forest rights"
                ),
            ])

    # --------------------------------------------------------
    # MOTOR VEHICLES
    # --------------------------------------------------------

    elif resolved_domain == "motor vehicles":
        if _is_motor_transfer_query(question_lower) and (not explicit_sec_set or "50" in explicit_sec_set):
            _append_unique_queries(queries, [
                (
                    "Motor Vehicles Act 1988 Section 50 transfer of ownership "
                    "of a motor vehicle notice of transfer to registering authority"
                ),
                (
                    "Section 50(1) Motor Vehicles Act transferor seller "
                    "reporting sale and transfer of vehicle registration"
                ),
                (
                    "Section 50(2) Motor Vehicles Act transferee buyer "
                    "application reporting transfer of ownership registration certificate"
                ),
                (
                    "Transfer of ownership after sale of motor vehicle "
                    "duties of transferor and transferee prescribed time limits"
                ),
            ])

        if any(
            term in question_lower
            for term in ("insurance", "insured", "third party", "third-party", "uninsured", "policy")
        ):
            _append_unique_queries(queries, [
                (
                    "Motor Vehicles Act 1988 Section 146 necessity for insurance "
                    "against third party risks public place policy of insurance"
                ),
                (
                    "Section 196 Motor Vehicles Act driving uninsured vehicle causes or allows "
                    "first contravention subsequent contravention penalty base premium Section 147(2) amendment"
                ),
                (
                    "Section 147 requirements of policies and limits of liability "
                    "third party motor vehicle insurance base premium"
                ),
            ])

        if any(
            term in question_lower
            for term in ("speed", "speeding", "overspeeding", "over speeding", "excessive speed", "fast")
        ):
            _append_unique_queries(queries, [
                (
                    "Motor Vehicles Act 1988 Section 183 driving at excessive speed "
                    "penalty fine contravention of speed limits"
                ),
                (
                    "Motor Vehicles Act 1988 Section 112 limits of speed "
                    "Section 183(1) light motor vehicle medium passenger vehicle"
                ),
            ])

        if any(
            term in question_lower
            for term in ("drunk", "drink driving", "alcohol", "intoxicated", "liquor", "breath", "drugs")
        ):
            _append_unique_queries(queries, [
                (
                    "Motor Vehicles Act 1988 Section 185 driving by a drunken person "
                    "or by a person under the influence of drugs"
                ),
                (
                    "Section 185 blood exceeding 30 mg per 100 ml alcohol detected in breath analyser "
                    "imprisonment fine punishment"
                ),
            ])

        if any(term in question_lower for term in ("helmet", "headgear", "motorcycle", "two wheeler", "two-wheeler", "pillion")):
            _append_unique_queries(queries, [
                "Motor Vehicles Act 1988 Section 129 wearing of protective headgear",
                "Section 194D penalty for not wearing protective headgear",
            ])

        if any(term in question_lower for term in ("seatbelt", "seat belt", "safety belt")):
            _append_unique_queries(queries, [
                "Motor Vehicles Act 1988 Section 194B use of safety belts penalty",
            ])

        if any(term in question_lower for term in ("licence", "license", "driving licence", "driving license")):
            _append_unique_queries(queries, [
                "Motor Vehicles Act 1988 Section 3 necessity for driving licence Section 181 penalty",
            ])

        if any(term in question_lower for term in ("hit and run", "accident", "compensation", "claim")):
            _append_unique_queries(queries, [
                "Motor Vehicles Act 1988 Section 161 hit and run motor accident compensation Section 146 third party risk",
            ])

    # --------------------------------------------------------
    # CONSUMER PROTECTION (ALSO USED ON CLEAR CONSUMER SIGNALS WHEN DOMAIN IS NONE)
    # --------------------------------------------------------

    has_consumer_signal = resolved_domain == "consumer protection" or (
        resolved_domain is None
        and any(
            term in question_lower
            for term in (
                "consumer", "refund", "replacement", "defective", "defect",
                "expired", "deficiency in service", "unfair trade", "warranty",
                "misleading advertisement", "product liability", "insurance",
                "district commission", "redressal commission",
            )
        )
    )

    if has_consumer_signal:
        # When Case Q&A includes case metadata + "User question:", evaluate consumer topic
        # triggers on the user question portion whenever explicit sections or any consumer
        # topic appears there, avoiding false Section 39 expansion from case_description.
        if "user question:" in question_lower:
            user_q_only = question_lower.split("user question:", 1)[-1].strip()
            user_q_has_topic = (
                bool(explicit_sec_set)
                or _is_product_liability_query(user_q_only)
                or _is_district_orders_query(user_q_only)
                or any(
                    term in user_q_only
                    for term in (
                        "consumer rights", "rights of consumer", "right", "redressal",
                        "complaint", "commission", "forum", "file", "defect", "defective",
                        "faulty", "damaged", "broken", "substandard", "quality", "refund",
                        "money back", "return price", "consideration", "refuse", "refusing",
                        "replace", "replacement", "exchange", "warranty", "guarantee",
                        "expir", "stale", "outdated", "spurious", "adulterat", "unsafe",
                        "hazardous", "deficien", "service", "insurance", "banking", "delay",
                        "overcharg", "mrp", "billing", "unfair trade", "mislead", "advertisement",
                    )
                )
            )
            user_q_lower = user_q_only if user_q_has_topic else question_lower
        else:
            user_q_lower = question_lower

        asks_product_liability = _is_product_liability_query(user_q_lower)
        asks_district_orders = _is_district_orders_query(user_q_lower)

        if asks_product_liability and not explicit_sec_set:
            _append_unique_queries(queries, [
                "Consumer Protection Act 2019 Section 82 Section 83 product liability action manufacturer service provider seller",
                "Consumer Protection Act 2019 Section 84 liability of product manufacturer manufacturing defect design express warranty warnings",
                "Consumer Protection Act 2019 Section 85 Section 86 liability of product service provider product seller express warranty harm",
            ])

        if asks_district_orders and not explicit_sec_set:
            _append_unique_queries(queries, [
                "Consumer Protection Act 2019 Section 39 Findings of District Commission order directing opposite party",
                "Section 39(1) remove defect replace goods return price compensation punitive damages hazardous unfair trade",
            ])

        if (
            not explicit_sec_set
            and not asks_district_orders
            and not asks_product_liability
            and (
                any(term in user_q_lower for term in ("consumer rights", "rights of consumer", "right", "redressal", "complaint", "commission", "forum", "file"))
                or "consumer protection" in user_q_lower
            )
        ):
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(9) consumer rights protected against marketing "
                    "informed quality quantity potency purity standard price right to redressal"
                ),
                (
                    "Section 35 manner in which complaint shall be made District Commission consumer complaint"
                ),
            ])

        if any(term in user_q_lower for term in ("defect", "defective", "faulty", "damaged", "broken", "substandard", "quality")) and not asks_product_liability:
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(10) defect fault imperfection shortcoming "
                    "in quality quantity potency purity standard"
                ),
                (
                    "Consumer Protection Act 2019 Section 39 District Commission remove defect "
                    "replace goods return price paid compensation"
                ),
            ])

        if any(term in user_q_lower for term in ("refund", "money back", "return price", "consideration", "refuse", "refusing")):
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(47)(viii) unfair trade practice refusing "
                    "after selling goods to take back defective goods and refund consideration within thirty days"
                ),
                (
                    "Section 39(1)(c) return to the complainant the price or charges paid by the complainant "
                    "with interest consumer complaint"
                ),
            ])

        if any(term in user_q_lower for term in ("replace", "replacement", "exchange", "warranty", "guarantee")) and not asks_product_liability:
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 39(1)(b) replace the goods with new goods "
                    "of similar description which shall be free from any defect"
                ),
                (
                    "Consumer Protection Act 2019 Section 84 Section 86 product liability manufacturer seller "
                    "express warranty harm"
                ),
            ])

        if any(term in user_q_lower for term in ("expir", "stale", "outdated", "spurious", "adulterat", "unsafe", "hazardous")):
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(9) right protected against marketing hazardous goods "
                    "Section 2(10) defect standard quality potency purity"
                ),
                (
                    "Consumer Protection Act 2019 Section 2(47) unfair trade practice falsely represents standard quality "
                    "refuse take back refund Section 39"
                ),
                (
                    "Consumer Protection Act 2019 Section 90 Section 91 punishment selling adulterant or spurious goods"
                ),
            ])

        asks_service_deficiency = (
            any(term in user_q_lower for term in ("deficien", "insurance", "banking", "delay", "overcharg", "mrp", "billing"))
            or (
                "service" in user_q_lower
                and not asks_product_liability
                and "service provider" not in user_q_lower
            )
        )
        if asks_service_deficiency:
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(11) deficiency in service Section 2(42) service "
                    "banking financing insurance transport negligence omission"
                ),
                (
                    "Section 39 discontinue unfair trade practice or deficiency in service compensation complainant"
                ),
            ])

        if any(term in user_q_lower for term in ("unfair trade", "mislead", "advertisement", "false", "deceptive")):
            _append_unique_queries(queries, [
                (
                    "Consumer Protection Act 2019 Section 2(47) unfair trade practice Section 2(28) "
                    "misleading advertisement false representation standard quality price"
                ),
            ])

        # General CPA fallback if consumer protection domain matched with uncommon wording
        if len(queries) == 1 and resolved_domain == "consumer protection":
            _append_unique_queries(queries, [
                "Consumer Protection Act 2019 Section 2(9) consumer rights Section 35 complaint District Commission",
                "Consumer Protection Act 2019 Section 39 findings District Commission replace refund compensation",
            ])

    return queries


# ============================================================
# DOMAIN FILTER HELPER
# ============================================================

def build_domain_filter(domain, table_alias="ld"):
    """
    Build a parameterised SQL domain condition.
    Only filters against known domains; unsupported domain names return 0 rows cleanly.
    """

    if domain:
        return f"AND {table_alias}.domain = %s", [domain]

    return "", []


# ============================================================
# SECTION INFERENCE & METADATA VALIDATION HELPER
# ============================================================

_INDIACODE_HEADING_RE = re.compile(
    r"(?:^|\n|\s)([1-9][0-9]{0,2}[A-Z]{0,2})\.\s+([A-Za-z][^.\n]{2,110}\s*\.\s*—)",
)

_FRA_HEADING_RE = re.compile(
    r"(?:^|\n)\s*([1-9][0-9]?)\.\s+(?:\([0-9a-zA-Z]+\)\s+)?"
    r"(This Act may be called|Short title|Definitions|In this Act|Forest rights|For the purposes|"
    r"Recognition of|Notwithstanding|Duties of holders|The holders of|Authorities|The Gram Sabha|"
    r"Offences|Where any authority|Cognizance|No court shall|Members of authorities|Every member|"
    r"Protection of action|No suit|The Ministry|Power of Central|In the performance|"
    r"Power to make rules|The Central Government|Act not in derogation|Save as otherwise)\b",
    re.IGNORECASE,
)

_FOOTNOTE_PREFIXES = (
    "subs.", "ins.", "omitted", "the words", "the brackets", "the figure",
    "for ", "added ", "renumbered ", "clause ", "sub-section ", "section ",
    "vide ", "earlier ", "w.e.f.", "ibid", "s. ", "sec.", "see ", "chapter ",
)

_VALIDATED_SECTION_CACHE: dict[int, str] | None = None
_VALIDATED_ALL_SECTIONS_CACHE: dict[int, tuple[str, ...]] | None = None


def _detect_chunk_headings(chunk_text: str, doc_id: int) -> list[str]:
    """Extract verified explicit statutory section headings inside chunk_text."""
    max_sec = 217 if doc_id == 5 else (107 if doc_id == 6 else 14)
    found: list[str] = []

    if doc_id in (5, 6):
        for match in _INDIACODE_HEADING_RE.finditer(chunk_text):
            sec = match.group(1)
            title_part = match.group(2).strip()
            num_part = int(re.match(r"\d+", sec).group(0))
            if num_part > max_sec:
                continue
            if title_part.lower().startswith(_FOOTNOTE_PREFIXES):
                continue
            if re.search(r"^\s*(?:under|of|in)\s+section\b", title_part, re.IGNORECASE):
                continue
            if sec not in found:
                found.append(sec)
    elif doc_id in (3, 4):
        for match in _FRA_HEADING_RE.finditer(chunk_text):
            sec = match.group(1)
            num_part = int(sec)
            if num_part <= max_sec and sec not in found:
                found.append(sec)

    return found


def _classify_document_chunk_sections(rows, doc_id: int) -> dict[int, str]:
    """
    Reconstruct verified statutory section metadata sequentially across all chunks of a document
    so runtime citations override corrupt PDF amendment-footnote or TOC tags cleanly.
    """
    mapping: dict[int, str] = {}
    running_section: str | None = None
    in_end_matter = False
    fra_mode = "front"

    for cid, cidx, pno, _cur_sec, _sub_sec, ctext in rows:
        proposed = "Section not identified"
        upper = ctext.upper()

        if doc_id in (5, 6):
            has_sec1 = bool(re.search(r"(?:^|\n)\s*1\.\s+Short title", ctext))
            has_toc_markers = (
                "ARRANGEMENT OF SECTIONS" in upper
                or "LIST OF AMENDING ACTS" in upper
                or "LIST OF ABBREVIATIONS" in upper
                or (doc_id == 5 and pno is not None and pno <= 9 and not has_sec1)
                or (doc_id == 6 and pno is not None and pno <= 5 and not has_sec1)
            )
            if running_section is None and not has_sec1 and has_toc_markers:
                proposed = "Front Matter / Contents"
            else:
                is_end_heading = (
                    (doc_id == 6 and pno is not None and pno >= 42 and "STATEMENT OF OBJECTS AND REASONS" in upper)
                    or (doc_id == 5 and pno is not None and pno >= 120 and bool(re.search(r"(?:^|\n)\s*(?:THE\s+)?(?:FIRST|SECOND)\s+SCHEDULE\s*(?:\n|$)", upper)))
                    or (doc_id == 5 and running_section == "217" and pno is not None and pno >= 120 and "SCHEDULE" in upper)
                )
                if is_end_heading:
                    in_end_matter = True

                if in_end_matter:
                    if "STATEMENT OF OBJECTS AND REASONS" in upper or (doc_id == 6 and pno == 42):
                        proposed = "Statement of Objects and Reasons"
                    else:
                        proposed = "Schedule"
                else:
                    headings = _detect_chunk_headings(ctext, doc_id)
                    if headings:
                        proposed = headings[0]
                        running_section = headings[-1]
                    elif running_section:
                        proposed = running_section

        elif doc_id in (3, 4):
            if ("THE SCHEDULED TRIBES AND OTHER TRADITIONAL FOREST DWELLERS" in upper and "RULES" in upper and cidx > 30) or ("G.S.R. NO. 1(E)" in upper and cidx >= 35):
                if "ANNEXURE" in upper or "FORM - A" in upper or "FORM – A" in upper:
                    fra_mode = "forms"
                elif cidx >= 35:
                    fra_mode = "rules"

            if "ANNEXURE-I" in upper or "FORM - A" in upper or "FORM A" in upper or "FILLING UP OF CLAIMS" in upper or cidx >= 86:
                fra_mode = "forms"

            if cidx <= 3:
                proposed = "Front Matter / Contents"
            elif fra_mode == "forms":
                proposed = "Annexure / Claim Form"
            elif fra_mode == "rules":
                rule_match = re.search(
                    r"(?:^|\n)\s*([1-9][0-9]?)\.\s+(?:Short title|Definitions|Gram Sabha|Functions of|State Level|Procedure|Process)\b",
                    ctext,
                    re.IGNORECASE,
                )
                if rule_match:
                    running_section = f"Rule {rule_match.group(1)}"
                    proposed = running_section
                elif running_section and str(running_section).startswith("Rule"):
                    proposed = running_section
                else:
                    proposed = "Forest Rights Rules"
            else:
                headings = _detect_chunk_headings(ctext, doc_id)
                if headings:
                    proposed = headings[0]
                    running_section = headings[-1]
                elif running_section:
                    proposed = running_section

        mapping[cid] = proposed

    return mapping


def _populate_validated_section_caches(cursor=None) -> tuple[dict[int, str], dict[int, tuple[str, ...]]]:
    """Lazily compute and cache primary and multi-heading statutory section maps (read-only)."""
    global _VALIDATED_SECTION_CACHE, _VALIDATED_ALL_SECTIONS_CACHE
    if _VALIDATED_SECTION_CACHE is not None and _VALIDATED_ALL_SECTIONS_CACHE is not None:
        return _VALIDATED_SECTION_CACHE, _VALIDATED_ALL_SECTIONS_CACHE

    own_conn = None
    own_cur = None
    cache: dict[int, str] = {}
    all_secs_cache: dict[int, tuple[str, ...]] = {}
    try:
        active_cur = cursor
        if active_cur is None:
            own_conn = get_db_connection()
            own_cur = own_conn.cursor()
            active_cur = own_cur

        for doc_id in (3, 5, 6):
            active_cur.execute(
                """
                SELECT id, chunk_index, page_number, section_number, subsection_number, chunk_text
                FROM document_chunks
                WHERE document_id = %s
                ORDER BY chunk_index ASC;
                """,
                (doc_id,),
            )
            doc_rows = active_cur.fetchall()
            if doc_rows:
                doc_primary = _classify_document_chunk_sections(doc_rows, doc_id)
                cache.update(doc_primary)
                for cid, _cidx, _pno, _cs, _ss, ctext in doc_rows:
                    primary = doc_primary.get(cid, "Section not identified")
                    if primary in _NON_OPERATIVE_SECTION_LABELS:
                        all_secs_cache[cid] = (primary,)
                        continue
                    heads = _detect_chunk_headings(ctext, doc_id)
                    ordered = [primary]
                    for h in heads:
                        if h not in ordered:
                            ordered.append(h)
                    all_secs_cache[cid] = tuple(ordered)

        _VALIDATED_SECTION_CACHE = cache
        _VALIDATED_ALL_SECTIONS_CACHE = all_secs_cache
    except Exception as exc:
        print(f"Section validation cache fallback triggered: {exc}")
    finally:
        if own_cur is not None:
            own_cur.close()
        if own_conn is not None:
            own_conn.close()

    return cache, all_secs_cache


def _get_validated_section_map(cursor=None) -> dict[int, str]:
    """Lazily compute and cache verified section labels for all indexed statutory chunks (read-only)."""
    primary_map, _ = _populate_validated_section_caches(cursor)
    return primary_map


def _get_validated_all_sections_map(cursor=None) -> dict[int, tuple[str, ...]]:
    """Return tuple of all validated operative section headings occurring within each chunk (read-only)."""
    _, all_map = _populate_validated_section_caches(cursor)
    return all_map


def infer_section_number(
    chunk_text: str,
    existing_section: str = None,
    chunk_id: int = None,
    document_id: int = None,
    page_number: int = None,
) -> str:
    """
    Establish validated statutory section identity for a legal chunk.

    Rules:
    1. When chunk_id maps to the verified sequential statutory structure of Documents 3, 5, or 6,
       use that validated section label (preventing corrupt amendment-footnote or TOC tags).
    2. For standalone / unmapped chunk text, parse genuine statutory headings while rejecting
       amendment brackets (`1[...`), footnote lines (`9. Subs. by...`), and cross-references
       (`specified in section 11`, `under section 41`).
    3. Only accept `existing_section` when no heading contradicts it and no footnote artifacts suggest
       corrupt ingestion metadata.
    """
    if chunk_id is not None:
        validated_map = _get_validated_section_map()
        if chunk_id in validated_map:
            return validated_map[chunk_id]

    if not chunk_text or not chunk_text.strip():
        return "Section not identified"

    upper = chunk_text.upper()
    if (
        "ARRANGEMENT OF SECTIONS" in upper
        or "LIST OF AMENDING ACTS" in upper
        or "LIST OF ABBREVIATIONS" in upper
        or (document_id == 5 and page_number is not None and page_number <= 9 and "1. Short title" not in chunk_text)
        or (document_id == 6 and page_number is not None and page_number <= 5 and "1. Short title" not in chunk_text)
    ):
        return "Front Matter / Contents"

    # Check IndiaCode explicit marginal heading ("146. Necessity for insurance...")
    doc_candidates = (document_id,) if document_id in (3, 4, 5, 6) else (5, 3)
    for d_id in doc_candidates:
        headings = _detect_chunk_headings(chunk_text, d_id)
        if headings:
            return headings[0]

    lines = [line.strip() for line in chunk_text.strip().split("\n") if line.strip()]
    if not lines:
        return "Section not identified"

    cross_reference_indicators = [
        r'\b(?:specified|referred|mentioned|defined|contained|provided|arising|empowered|passed|prescribed|described)\s+(?:to\s+|in\s+|under\s+)?(?:clause\s+\([a-z0-9]+\)\s+of\s+)?(?:sub-section\s+\([0-9a-z]+\)\s+of\s+)?section\b',
        r'\b(?:under|subject\s+to|pursuant\s+to|in\s+accordance\s+with|in\s+terms\s+of|by\s+virtue\s+of|in\s+contravention\s+of)\s+(?:clause\s+\([a-z0-9]+\)\s+of\s+)?(?:sub-section\s+\([0-9a-z]+\)\s+of\s+)?section\b',
        r'\bsection\s+[0-9]{1,3}[A-Z]?(?:\s*\([0-9a-z]+\))?\s+of\s+the\b',
    ]

    explicit_section_pattern = re.compile(
        r'^(?:SECTION|Section|Sec\.)\s+([0-9]{1,3}[A-Z]?)(?:\s*[-–:.]|\s*\n|\s+[A-Z])',
        re.IGNORECASE,
    )

    numbered_section_pattern = re.compile(
        r'^([0-9]{1,3}[A-Z]?)\.\s*(?:\([0-9a-zA-Z]+\)\s*)?([A-Z][^\n]+)',
    )

    form_field_pattern = re.compile(
        r'^[0-9]{1,3}\.\s*(?:\([a-z]\)\s*)?[A-Za-z\s/()]+:\s*(?:Yes/No|\w+)?\s*$',
        re.IGNORECASE,
    )

    valid_statutory_openers = (
        "in this act",
        "this act may",
        "notwithstanding",
        "for the purposes",
        "the holders of",
        "save as otherwise",
        "the gram sabha",
        "the state government",
        "the central government",
        "no suit",
        "where any authority",
        "short title",
        "definitions",
        "recognition",
        "authorities",
        "offences",
        "penalties",
        "power",
        "evidence",
        "necessity",
        "driving",
        "transfer",
    )

    for line in lines[:8]:
        if re.match(r'^(?:CHAPTER|PART)\s+[IVXLCDM0-9]+', line, re.IGNORECASE):
            continue
        if re.match(r'^[A-Z\s,–\'-]{4,}$', line):
            continue

        match_explicit = explicit_section_pattern.match(line)
        if match_explicit:
            sec_candidate = match_explicit.group(1).strip()
            if not any(re.search(cr, line, re.IGNORECASE) for cr in cross_reference_indicators):
                return sec_candidate

        match_numbered = numbered_section_pattern.match(line)
        if match_numbered:
            sec_candidate = match_numbered.group(1).strip()
            rest = match_numbered.group(2).strip().lower()
            if rest.startswith(_FOOTNOTE_PREFIXES):
                continue
            if form_field_pattern.match(line) or line.endswith(":"):
                continue
            if any(term in line.lower() for term in ("name of", "village/gram", "khasra", "compartment", "extent of land", "yes/no")):
                continue
            if any(re.search(cr, line, re.IGNORECASE) for cr in cross_reference_indicators):
                continue
            if ".—" in line or any(opener in line.lower() for opener in valid_statutory_openers):
                return sec_candidate

    # Only accept existing DB section metadata if it does not look like a spurious footnote artifact
    if existing_section is not None:
        sec_str = str(existing_section).strip()
        if sec_str and sec_str.lower() not in ("none", "null", "", "not specified", "section not identified"):
            has_footnote_brackets = bool(re.search(rf'\b{re.escape(sec_str)}\[', chunk_text))
            has_footnote_line = bool(
                re.search(
                    rf'(?:^|\n|\s){re.escape(sec_str)}\.\s*(?:Subs\.|Ins\.|Omitted|The words|brackets|figure|clauses|for\s+)',
                    chunk_text,
                    re.IGNORECASE,
                )
            )
            has_cross_ref_only = bool(re.search(rf'\bsection\s+{re.escape(sec_str)}\b', chunk_text, re.IGNORECASE))
            if (
                not has_footnote_brackets
                and not has_footnote_line
                and not (has_cross_ref_only and f"{sec_str}." not in chunk_text)
            ):
                return sec_str

    return "Section not identified"


# ============================================================
# SEMANTIC SEARCH
# ============================================================

def semantic_search(cursor, question_embedding, domain=None):
    """
    Retrieve legal chunks using vector similarity with distance thresholding
    and duplicate document suppression.
    """

    domain_condition, domain_params = build_domain_filter(domain)

    sql = f"""
        SELECT
            dc.id,
            dc.document_id,
            dc.chunk_text,
            dc.chunk_index,
            ld.title AS document_title,
            ld.source,
            dc.embedding <=> %s::vector AS distance,
            ld.domain,
            ld.sub_domain,
            dc.page_number,
            dc.section_number,
            dc.subsection_number

        FROM document_chunks dc

        JOIN legal_documents ld
            ON dc.document_id = ld.id

        WHERE dc.embedding IS NOT NULL
          AND dc.document_id NOT IN (4)
          AND (dc.embedding <=> %s::vector) <= %s

        {domain_condition}

        ORDER BY dc.embedding <=> %s::vector

        LIMIT %s
    """

    params = (
        [question_embedding, question_embedding, MAX_COSINE_DISTANCE]
        + domain_params
        + [question_embedding, CANDIDATE_COUNT]
    )

    cursor.execute(sql, params)

    return cursor.fetchall()


# ============================================================
# KEYWORD SEARCH
# ============================================================

_KEYWORD_STOPWORDS = frozenset({
    "a", "an", "the", "and", "or", "but", "if", "of", "on", "in", "to", "for",
    "by", "with", "from", "as", "at", "into", "is", "are", "was", "were", "be",
    "been", "being", "has", "have", "had", "do", "does", "did", "can", "could",
    "will", "would", "shall", "should", "may", "might", "must", "what", "which",
    "who", "whom", "whose", "where", "when", "why", "how", "any", "all", "such",
    "other", "than", "that", "this", "these", "those", "their", "there", "it",
    "its", "not", "no", "under", "per", "according", "regarding", "about",
    "explain", "tell", "state", "states", "say", "says", "give", "list",
    "issue", "issued", "valid", "section", "sections", "sec", "subsection",
    "clause", "act", "law", "laws", "legal", "india", "indian", "1988", "2019",
    "2006", "rights", "person", "someone",
})

_DOMAIN_GENERIC_TERMS = {
    "Motor Vehicles": frozenset({"motor", "vehicles", "vehicle"}),
    "Consumer Protection": frozenset({"consumer", "protection"}),
    "Forest Rights": frozenset({"forest", "rights"}),
}


def _build_keyword_query_spec(question: str, domain: str | None = None) -> dict:
    """
    Build selective sparse retrieval terms from a natural-language question or expansion.

    Avoids overly strict all-token AND failure in PostgreSQL websearch_to_tsquery while
    preventing single generic words from flooding results.
    """
    explicit_refs = extract_section_references(question)
    explicit_tokens: list[str] = []
    seen_tokens: set[str] = set()

    for ref in explicit_refs:
        sec_tok = ref["section"].lower()
        if sec_tok and sec_tok not in seen_tokens:
            explicit_tokens.append(sec_tok)
            seen_tokens.add(sec_tok)

    raw_tokens = re.findall(r"[a-z0-9]+", (question or "").lower())
    domain_generic = _DOMAIN_GENERIC_TERMS.get(domain or "", frozenset())

    specific_tokens: list[str] = []
    fallback_tokens: list[str] = []

    for tok in raw_tokens:
        if len(tok) < 2 and tok not in seen_tokens:
            continue
        if tok in _KEYWORD_STOPWORDS or tok in seen_tokens:
            continue
        if tok in domain_generic:
            if tok not in fallback_tokens:
                fallback_tokens.append(tok)
            continue
        specific_tokens.append(tok)
        seen_tokens.add(tok)

    if len(specific_tokens) + len(explicit_tokens) < 2:
        for tok in fallback_tokens:
            if tok not in seen_tokens:
                specific_tokens.append(tok)
                seen_tokens.add(tok)

    combined_tokens = explicit_tokens + [t for t in specific_tokens if t not in explicit_tokens]
    selected_tokens = combined_tokens[:14]

    if not selected_tokens:
        return {"or_query": "", "tokens": [], "explicit_tokens": set(), "min_hits": 1}

    min_hits = 1 if len(selected_tokens) == 1 else 2
    formatted_or_parts = [
        f'"{tok}"' if " " in tok else tok
        for tok in selected_tokens
    ]
    return {
        "or_query": " OR ".join(formatted_or_parts),
        "tokens": selected_tokens,
        "explicit_tokens": set(explicit_tokens),
        "min_hits": min_hits,
    }


def keyword_search(cursor, question, domain=None):
    """
    Retrieve legal chunks using PostgreSQL full-text search with selective OR-term
    coordination, minimum matched-term filtering, relevance thresholding, and
    duplicate document suppression.
    """
    spec = _build_keyword_query_spec(question, domain=domain)
    if not spec["or_query"]:
        return []

    tokens = spec["tokens"]
    explicit_tokens = spec["explicit_tokens"]
    domain_condition, domain_params = build_domain_filter(domain)

    # Weight explicit section tokens higher and count distinct matched query terms safely
    hit_terms_clauses = []
    hit_terms_params = []
    weighted_terms_clauses = []
    weighted_terms_params = []

    for tok in tokens:
        clause = "(CASE WHEN to_tsvector('english', dc.chunk_text) @@ plainto_tsquery('english', %s) THEN 1 ELSE 0 END)"
        hit_terms_clauses.append(clause)
        hit_terms_params.append(tok)
        weight = 2 if tok in explicit_tokens else 1
        weighted_clause = f"(CASE WHEN to_tsvector('english', dc.chunk_text) @@ plainto_tsquery('english', %s) THEN {weight} ELSE 0 END)"
        weighted_terms_clauses.append(weighted_clause)
        weighted_terms_params.append(tok)

    hit_terms_expr = " + ".join(hit_terms_clauses)
    weighted_hits_expr = " + ".join(weighted_terms_clauses)

    sql = f"""
        WITH ranked AS (
            SELECT
                dc.id,
                dc.document_id,
                dc.chunk_text,
                dc.chunk_index,
                ld.title AS document_title,
                ld.source,

                ts_rank_cd(
                    to_tsvector('english', dc.chunk_text),
                    websearch_to_tsquery('english', %s),
                    32
                ) AS relevance,

                ld.domain,
                ld.sub_domain,
                dc.page_number,
                dc.section_number,
                dc.subsection_number,
                ({hit_terms_expr}) AS hit_terms,
                ({weighted_hits_expr}) AS weighted_hits

            FROM document_chunks dc

            JOIN legal_documents ld
                ON dc.document_id = ld.id

            WHERE to_tsvector('english', dc.chunk_text)
                  @@ websearch_to_tsquery('english', %s)
              AND dc.document_id NOT IN (4)
            {domain_condition}
        )
        SELECT
            id,
            document_id,
            chunk_text,
            chunk_index,
            document_title,
            source,
            (relevance * (1.0 + 0.15 * weighted_hits)) AS relevance,
            domain,
            sub_domain,
            page_number,
            section_number,
            subsection_number
        FROM ranked
        WHERE relevance >= %s
          AND (hit_terms >= %s OR weighted_hits >= 2)
        ORDER BY weighted_hits DESC, relevance DESC
        LIMIT %s
    """

    params = (
        [spec["or_query"]]
        + hit_terms_params
        + weighted_terms_params
        + [spec["or_query"]]
        + domain_params
        + [MIN_KEYWORD_RELEVANCE, spec["min_hits"], CANDIDATE_COUNT]
    )

    cursor.execute(sql, params)

    return cursor.fetchall()


# ============================================================
# EXACT FOREST RIGHTS PHRASE SEARCH
# ============================================================

def retrieve_exact_legal_phrases(cursor, question, domain=None):
    """
    Retrieve exact Forest Rights statutory definitions.

    Section 2(c): Forest Dwelling Scheduled Tribes.
    Section 2(o): Other Traditional Forest Dwellers.
    Three-generation requirement.
    Twenty-five-year definition of a generation.
    """

    question_lower = question.lower()

    relevant_terms = [
        "forest rights act",
        "forest dweller",
        "forest dwelling",
        "scheduled tribe",
        "scheduled tribes",
        "eligibility",
        "eligible",
        "three generation",
        "three generations",
        "25 years",
        "twenty-five years",
        "twenty five years"
    ]

    if not any(term in question_lower for term in relevant_terms):
        return []

    if domain and domain != "Forest Rights":
        return []

    sql = """
        WITH normalized_chunks AS (

            SELECT
                dc.id,
                dc.document_id,
                dc.chunk_text,
                dc.chunk_index,
                ld.title AS document_title,
                ld.source,
                ld.domain,
                ld.sub_domain,
                dc.page_number,
                dc.section_number,
                dc.subsection_number,

                regexp_replace(
                    lower(dc.chunk_text),
                    '[^a-z0-9]+',
                    ' ',
                    'g'
                ) AS normalized_text

            FROM document_chunks dc

            JOIN legal_documents ld
                ON dc.document_id = ld.id

            WHERE ld.domain = 'Forest Rights'
              AND dc.document_id NOT IN (4)
        )

        SELECT
            id,
            document_id,
            chunk_text,
            chunk_index,
            document_title,
            source,
            domain,
            sub_domain,
            page_number,
            section_number,
            subsection_number,

            (
                CASE
                    WHEN normalized_text LIKE
                    '%forest dwelling scheduled tribes means the members%'
                    THEN 3 ELSE 0
                END

                +

                CASE
                    WHEN normalized_text LIKE
                    '%other traditional forest dweller means any member%'
                    THEN 3 ELSE 0
                END

                +

                CASE
                    WHEN normalized_text LIKE
                    '%three generations prior to%'
                    THEN 2 ELSE 0
                END

                +

                CASE
                    WHEN normalized_text LIKE
                    '%generation means a period comprising of twenty five years%'
                    THEN 2 ELSE 0
                END

                +

                CASE
                    WHEN normalized_text LIKE
                    '%twenty five years%'
                    THEN 1 ELSE 0
                END

            ) AS phrase_matches

        FROM normalized_chunks

        WHERE
            normalized_text LIKE
            '%forest dwelling scheduled tribes means the members%'

            OR normalized_text LIKE
            '%other traditional forest dweller means any member%'

            OR normalized_text LIKE
            '%three generations prior to%'

            OR normalized_text LIKE
            '%twenty five years%'

        ORDER BY
            phrase_matches DESC,
            chunk_index ASC

        LIMIT 10;
    """

    cursor.execute(sql)

    return cursor.fetchall()


# ============================================================
# EXPLICIT SECTION LOOKUP & CONTINUATION RETRIEVAL HELPERS
# ============================================================

_NON_OPERATIVE_SECTION_LABELS = frozenset({
    "Section not identified",
    "Front Matter / Contents",
    "Schedule",
    "Statement of Objects and Reasons",
    "Annexure / Claim Form",
    "Forest Rights Rules",
})

_MAX_INTERIOR_SECTION_CHUNKS = 7
_MAX_CONTINUATION_EXTRA = 3

_LINE_START_INDIACODE_HEADING_RE = re.compile(
    r"(?:^|\n)\s*([1-9][0-9]{0,2}[A-Z]{0,2})\.\s+"
    r"([A-Za-z][^.\n]{2,110}\s*\.\s*—|\[[^\]]{3,100}\.\]\s*(?:Omitted|Repealed)\b)",
)

_LINE_START_FOOTNOTE_RE = re.compile(r"^([1-9][0-9]?)\.\s+(.+)$")

_INLINE_FOOTNOTE_MARKER_RE = re.compile(r"(?<![A-Za-z0-9])([1-9][0-9]?)\[")


def _row_to_result_dict(row, relevance_score: float = 0.0, exact_match: bool = False) -> dict:
    """Convert a 11/12-column chunk SQL row into the standard search result dictionary."""
    # Support both semantic/keyword 12-col rows (score at idx 6) and plain 11-col DB rows
    if len(row) == 12:
        return {
            "chunk_id": row[0],
            "document_id": row[1],
            "chunk_text": row[2],
            "chunk_index": row[3],
            "document_title": row[4],
            "source": row[5],
            "relevance_score": relevance_score,
            "exact_match": exact_match,
            "domain": row[7],
            "sub_domain": row[8],
            "page_number": row[9],
            "section_number": row[10],
            "subsection_number": row[11],
        }
    return {
        "chunk_id": row[0],
        "document_id": row[1],
        "chunk_text": row[2],
        "chunk_index": row[3],
        "document_title": row[4],
        "source": row[5],
        "relevance_score": relevance_score,
        "exact_match": exact_match,
        "domain": row[6],
        "sub_domain": row[7],
        "page_number": row[8],
        "section_number": row[9],
        "subsection_number": row[10],
    }


def _find_first_section_heading_offset(
    text: str,
    doc_id: int,
    exclude_sec: str | None = None,
) -> tuple[int, str] | None:
    """Locate character offset of the first line-start section heading other than exclude_sec."""
    if not text:
        return None

    max_sec = 217 if doc_id == 5 else (107 if doc_id == 6 else 14)
    exclude_norm = (exclude_sec or "").strip().upper()

    if doc_id in (5, 6) or doc_id not in (3, 4):
        for match in _LINE_START_INDIACODE_HEADING_RE.finditer(text):
            sec = match.group(1).strip()
            title_part = match.group(2).strip()
            num_part = int(re.match(r"\d+", sec).group(0))
            if num_part > max_sec:
                continue
            if title_part.lower().startswith(_FOOTNOTE_PREFIXES):
                continue
            if re.search(r"^\s*(?:under|of|in)\s+section\b", title_part, re.IGNORECASE):
                continue
            if sec.upper() == exclude_norm:
                continue
            offset = match.start() + 1 if text[match.start()] == "\n" else match.start()
            return offset, sec
    else:
        for match in _FRA_HEADING_RE.finditer(text):
            sec = match.group(1).strip()
            if int(sec) <= max_sec and sec.upper() != exclude_norm:
                offset = match.start() + 1 if text[match.start()] == "\n" else match.start()
                return offset, sec

    return None


def _novel_continuation_length(prev_text: str, prefix_text: str) -> int:
    """Measure non-overlapping novel text in prefix_text compared to prev_text tail."""
    cleaned_prefix = re.sub(r"^\d{1,3}\s*\n+", "", prefix_text).strip()
    if not cleaned_prefix:
        return 0

    prev_tail = re.sub(r"\s+", " ", (prev_text or "")[-500:]).strip()
    norm_prefix = re.sub(r"\s+", " ", cleaned_prefix).strip()
    if not norm_prefix:
        return 0

    if norm_prefix in prev_tail:
        return 0

    # Find longest suffix of prev_tail matching a prefix of norm_prefix (handles split-word boundary overlaps)
    max_overlap = min(len(prev_tail), len(norm_prefix))
    overlap_len = 0
    for k in range(max_overlap, 11, -1):
        if prev_tail.endswith(norm_prefix[:k]):
            overlap_len = k
            break

    novel = norm_prefix[overlap_len:].strip()
    return len(novel)


def _extract_trailing_continuation_slice(
    prev_text: str,
    next_text: str,
    doc_id: int,
    current_sec: str,
) -> str | None:
    """
    Extract novel continuation text of `current_sec` from `next_text` before the next
    statutory section heading starts, returning None if no new section text exists.
    """
    if not next_text or not next_text.strip():
        return None

    heading_hit = _find_first_section_heading_offset(
        next_text, doc_id, exclude_sec=current_sec
    )
    if heading_hit is not None:
        heading_offset, _next_sec = heading_hit
        prefix = next_text[:heading_offset].strip()
    else:
        # Check end-matter transitions (Schedule / Statement of Objects and Reasons)
        end_match = re.search(
            r"(?:^|\n)\s*(?:STATEMENT\s+OF\s+OBJECTS\s+AND\s+REASONS|(?:THE\s+)?(?:FIRST|SECOND)\s+SCHEDULE)\b",
            next_text,
            re.IGNORECASE,
        )
        prefix = next_text[: end_match.start()].strip() if end_match else next_text.strip()

    if not prefix:
        return None

    if _novel_continuation_length(prev_text, prefix) < 12:
        return None

    return prefix


def _slice_section_span(text: str, sec_token: str) -> str:
    """Return substring starting at the explicit section heading when present in chunk_text."""
    m = re.search(rf"(?:^|\n)\s*{re.escape(sec_token)}\.\s+", text)
    return text[m.start() :] if m else text


def _extract_page_footnotes(
    doc_rows: list[dict],
    section_chunks: list[dict],
    target_sec: str,
) -> list[dict]:
    """
    Recover amendment footnotes referenced inline (e.g. `1[...`) inside `target_sec`
    from footnote lines on the same page without pulling unrelated section text.
    """
    if not section_chunks:
        return []

    first_idx = section_chunks[0]["chunk_index"]
    existing_text = "\n".join(c["chunk_text"] for c in section_chunks)

    # Collect inline footnote numbers strictly inside `target_sec` span per page
    page_to_markers: dict[int, list[str]] = {}
    for idx, chunk in enumerate(section_chunks):
        pno = chunk.get("page_number")
        if pno is None:
            continue
        span_text = _slice_section_span(chunk["chunk_text"], target_sec) if idx == 0 else chunk["chunk_text"]
        for m in _INLINE_FOOTNOTE_MARKER_RE.finditer(span_text):
            num = m.group(1)
            markers = page_to_markers.setdefault(pno, [])
            if num not in markers:
                markers.append(num)

    if not page_to_markers:
        return []

    footnote_items: list[dict] = []
    seen_notes: set[str] = set()

    for row in doc_rows:
        pno = row.get("page_number")
        if row["chunk_index"] < first_idx or pno not in page_to_markers:
            continue

        wanted_nums = set(page_to_markers[pno])
        lines = row["chunk_text"].splitlines()
        matched_lines: list[str] = []
        i = 0
        while i < len(lines):
            stripped = lines[i].strip()
            fn_m = _LINE_START_FOOTNOTE_RE.match(stripped)
            if (
                fn_m
                and fn_m.group(1) in wanted_nums
                and fn_m.group(2).strip().lower().startswith(_FOOTNOTE_PREFIXES)
            ):
                block = [stripped]
                j = i + 1
                while j < len(lines):
                    nxt = lines[j].strip()
                    nxt_m = _LINE_START_FOOTNOTE_RE.match(nxt)
                    if (
                        not nxt
                        or nxt == "IndiaCode"
                        or nxt_m
                        or (nxt_m and nxt_m.group(2).strip().lower().startswith(_FOOTNOTE_PREFIXES))
                    ):
                        break
                    block.append(nxt)
                    j += 1
                note_text = " ".join(block)
                if note_text not in existing_text and note_text not in seen_notes:
                    matched_lines.append(note_text)
                    seen_notes.add(note_text)
                i = j
                continue
            i += 1

        if matched_lines:
            seed_score = max(c.get("relevance_score", 0.0) for c in section_chunks)
            footnote_items.append({
                "chunk_id": row["chunk_id"],
                "document_id": row["document_id"],
                "chunk_text": f"Amendment footnote to Section {target_sec} (Page {pno}):\n" + "\n".join(matched_lines),
                "chunk_index": row["chunk_index"],
                "document_title": row["document_title"],
                "source": row["source"],
                "relevance_score": seed_score - 0.002,
                "exact_match": False,
                "domain": row["domain"],
                "sub_domain": row["sub_domain"],
                "page_number": pno,
                "section_number": f"{target_sec} (Amendment Footnote)",
                "subsection_number": None,
                "is_amendment_footnote": True,
            })

    return footnote_items


def _fetch_explicit_section_chunks(
    cursor,
    explicit_refs: list[dict],
    detected_domain: str | None,
    validated_map: dict[int, str],
    all_sections_map: dict[int, tuple[str, ...]],
    combined_results: dict[int, dict],
    seen_text_hashes: dict[str, int],
) -> None:
    """
    Ensure chunks belonging explicitly to a requested statutory section (including sections
    starting mid-chunk alongside another heading) are present in combined_results even when
    dense/sparse top-25 cutoffs missed them.
    """
    if not explicit_refs:
        return

    requested_secs = [ref["section"] for ref in explicit_refs]
    requested_upper = {s.upper() for s in requested_secs}
    domain_condition, domain_params = build_domain_filter(detected_domain)

    # 1. Exact validated_map & multi-heading chunk IDs (Docs 3, 5, 6) + DB section_number fallback
    candidate_ids = [
        cid for cid, sec_label in validated_map.items()
        if (sec_label and sec_label.strip().upper() in requested_upper)
        or any(s.strip().upper() in requested_upper for s in all_sections_map.get(cid, ()))
    ]

    where_clauses = []
    params: list = []
    if candidate_ids:
        where_clauses.append("dc.id = ANY(%s)")
        params.append(candidate_ids)

    db_sec_variants = list({s for s in requested_secs} | {s.upper() for s in requested_secs})
    where_clauses.append("(dc.document_id NOT IN (3, 5, 6) AND UPPER(TRIM(COALESCE(dc.section_number, ''))) = ANY(%s))")
    params.append([v.upper() for v in db_sec_variants])

    sql = f"""
        SELECT
            dc.id,
            dc.document_id,
            dc.chunk_text,
            dc.chunk_index,
            ld.title AS document_title,
            ld.source,
            ld.domain,
            ld.sub_domain,
            dc.page_number,
            dc.section_number,
            dc.subsection_number
        FROM document_chunks dc
        JOIN legal_documents ld
            ON dc.document_id = ld.id
        WHERE ({' OR '.join(where_clauses)})
          AND dc.document_id NOT IN (4)
          {domain_condition}
        ORDER BY dc.document_id ASC, dc.chunk_index ASC
    """

    cursor.execute(sql, params + domain_params)
    rows = cursor.fetchall()

    # Cap injected chunks per (document_id, section) to protect context on huge definition sections
    per_group_count: dict[tuple[int, str], int] = {}
    for row in rows:
        cid = row[0]
        doc_id = row[1]
        ctext = row[2]
        val_sec = validated_map.get(cid) or infer_section_number(
            ctext, row[9], chunk_id=cid, document_id=doc_id, page_number=row[8]
        )
        chunk_secs = all_sections_map.get(cid) or (val_sec,)
        matched_sec = None
        if val_sec.strip().upper() in requested_upper:
            matched_sec = val_sec
        else:
            for cand_s in chunk_secs:
                if cand_s.strip().upper() in requested_upper:
                    matched_sec = cand_s
                    break

        if val_sec == "Front Matter / Contents" or matched_sec is None:
            continue

        # If domain is completely unclear across multiple Acts, only inject when semantic/keyword already hit that document
        if detected_domain is None:
            doc_already_hit = any(item["document_id"] == doc_id for item in combined_results.values())
            if not doc_already_hit:
                continue

        grp_key = (doc_id, matched_sec.strip().upper())
        if per_group_count.get(grp_key, 0) >= _MAX_INTERIOR_SECTION_CHUNKS:
            continue
        per_group_count[grp_key] = per_group_count.get(grp_key, 0) + 1

        text_hash = hashlib.md5(ctext.strip().encode("utf-8")).hexdigest()
        if cid in combined_results or text_hash in seen_text_hashes:
            continue

        seen_text_hashes[text_hash] = cid
        item_dict = _row_to_result_dict(row, relevance_score=0.02, exact_match=False)
        item_dict["section_number"] = matched_sec
        combined_results[cid] = item_dict


def _expand_section_continuations(
    cursor,
    ranked_results: list[dict],
    explicit_refs: list[dict],
    validated_map: dict[int, str],
    all_sections_map: dict[int, tuple[str, ...]],
    top_k: int,
    question_len: int,
    preserve_diverse_siblings: bool = False,
) -> list[dict]:
    """
    Recover missing interior chunks, trailing cross-boundary continuation slices, and
    matching page amendment footnotes for the primary retrieved statutory section(s).
    """
    if not ranked_results or question_len > 800:
        return ranked_results[:top_k]

    explicit_upper = {
        ref["section"].strip().upper()
        for ref in explicit_refs
    }

    # On multi-section chapter queries (e.g., Product Liability 82-86), avoid duplicating
    # the rank-1 section across two slots; instead attach trailing continuations ONLY for
    # mid-chunk truncated sections (e.g., Section 84 starting second in chunk 83/84) right
    # after their parent item while keeping distinct sibling sections up to top_k.
    if not explicit_upper and preserve_diverse_siblings:
        doc_rows_cache: dict[int, list[dict]] = {}
        diversified: list[dict] = []
        seen_item_keys: set[tuple[int, str]] = set()
        seen_single_secs: set[tuple[int, str]] = set()

        for item in ranked_results:
            if len(diversified) >= top_k:
                break
            cid = item["chunk_id"]
            doc_id = item["document_id"]
            sec_str = str(item.get("section_number") or "").strip()
            sec_upper = sec_str.upper()
            item_key = (cid, sec_upper)
            if item_key in seen_item_keys:
                continue
            if sec_upper and (doc_id, sec_upper) in seen_single_secs:
                continue

            seen_item_keys.add(item_key)
            if sec_upper:
                seen_single_secs.add((doc_id, sec_upper))
            diversified.append(item)

            # Recover trailing continuation inline when this section began mid-chunk
            # as a secondary heading (e.g. Section 84 after Section 83 in DOC 6 idx=149).
            primary_label = str(validated_map.get(cid) or "").strip().upper()
            if (
                len(diversified) < top_k
                and sec_str
                and primary_label
                and sec_upper != primary_label
            ):
                if doc_id not in doc_rows_cache:
                    cursor.execute(
                        """
                        SELECT
                            dc.id, dc.document_id, dc.chunk_text, dc.chunk_index,
                            ld.title AS document_title, ld.source, ld.domain, ld.sub_domain,
                            dc.page_number, dc.section_number, dc.subsection_number
                        FROM document_chunks dc
                        JOIN legal_documents ld ON dc.document_id = ld.id
                        WHERE dc.document_id = %s
                        ORDER BY dc.chunk_index ASC
                        """,
                        (doc_id,),
                    )
                    doc_rows_cache[doc_id] = [
                        _row_to_result_dict(r, relevance_score=0.0)
                        for r in cursor.fetchall()
                    ]
                idx_to_row = {r["chunk_index"]: r for r in doc_rows_cache[doc_id]}
                next_row = idx_to_row.get(item["chunk_index"] + 1)
                if next_row is not None:
                    cont_slice = _extract_trailing_continuation_slice(
                        item["chunk_text"],
                        next_row["chunk_text"],
                        doc_id,
                        sec_str,
                    )
                    if cont_slice is not None:
                        cont_dict = dict(next_row)
                        cont_dict["chunk_text"] = cont_slice
                        cont_dict["section_number"] = sec_str
                        cont_dict["is_continuation"] = True
                        cont_dict["relevance_score"] = item["relevance_score"] - 0.001
                        diversified.append(cont_dict)

        return diversified[:top_k]

    target_groups: list[tuple[int, str, float]] = []
    seen_groups: set[tuple[int, str]] = set()

    if explicit_upper:
        max_explicit_groups = min(3, max(2, len(explicit_upper)))
        for item in ranked_results:
            sec_str = str(item.get("section_number") or "").strip()
            if sec_str.upper() in explicit_upper and sec_str not in _NON_OPERATIVE_SECTION_LABELS:
                key = (item["document_id"], sec_str)
                if key not in seen_groups:
                    seen_groups.add(key)
                    target_groups.append((item["document_id"], sec_str, item["relevance_score"]))
                    if len(target_groups) >= max_explicit_groups:
                        break
    else:
        top_item = ranked_results[0]
        top_sec = str(top_item.get("section_number") or "").strip()
        if (
            top_sec
            and top_sec not in _NON_OPERATIVE_SECTION_LABELS
            and re.match(r"^(?:[1-9]\d{0,2}[A-Za-z]?|Rule\s+[1-9]\d?)$", top_sec, re.IGNORECASE)
        ):
            target_groups.append((top_item["document_id"], top_sec, top_item["relevance_score"]))

    if not target_groups:
        return ranked_results[:top_k]

    doc_rows_cache = {}
    primary_completed_chunks: list[dict] = []
    consumed_keys: set[tuple[int, str]] = set()
    primary_sec_key: tuple[int, str] | None = (target_groups[0][0], target_groups[0][1])

    for _grp_idx, (doc_id, target_sec, group_score) in enumerate(target_groups):
        if doc_id not in doc_rows_cache:
            cursor.execute(
                """
                SELECT
                    dc.id,
                    dc.document_id,
                    dc.chunk_text,
                    dc.chunk_index,
                    ld.title AS document_title,
                    ld.source,
                    ld.domain,
                    ld.sub_domain,
                    dc.page_number,
                    dc.section_number,
                    dc.subsection_number
                FROM document_chunks dc
                JOIN legal_documents ld
                    ON dc.document_id = ld.id
                WHERE dc.document_id = %s
                ORDER BY dc.chunk_index ASC
                """,
                (doc_id,),
            )
            doc_rows_cache[doc_id] = [
                _row_to_result_dict(r, relevance_score=0.0)
                for r in cursor.fetchall()
            ]

        doc_rows = doc_rows_cache[doc_id]
        idx_to_row = {r["chunk_index"]: r for r in doc_rows}

        # Find contiguous interior chunks belonging to target_sec (including multi-heading chunks)
        matching_rows = []
        for r in doc_rows:
            cid = r["chunk_id"]
            val_sec = validated_map.get(cid) or infer_section_number(
                r["chunk_text"], r["section_number"], chunk_id=cid, document_id=doc_id, page_number=r["page_number"]
            )
            chunk_secs = all_sections_map.get(cid) or (val_sec,)
            if val_sec.strip().upper() == target_sec.upper() or any(
                cs.strip().upper() == target_sec.upper() for cs in chunk_secs
            ):
                r_copy = dict(r)
                r_copy["section_number"] = target_sec
                matching_rows.append(r_copy)

        if not matching_rows:
            continue

        # Select contiguous block containing top-ranked seed chunk of this group
        seed_indices = {
            item["chunk_index"]
            for item in ranked_results
            if item["document_id"] == doc_id
            and str(item.get("section_number") or "").strip().upper() == target_sec.upper()
        }
        contiguous_blocks: list[list[dict]] = []
        for r in matching_rows:
            if not contiguous_blocks or r["chunk_index"] != contiguous_blocks[-1][-1]["chunk_index"] + 1:
                contiguous_blocks.append([r])
            else:
                contiguous_blocks[-1].append(r)

        chosen_block = max(
            contiguous_blocks,
            key=lambda blk: (sum(1 for r in blk if r["chunk_index"] in seed_indices), -len(blk)),
        )
        if explicit_upper:
            chosen_block = chosen_block[:_MAX_INTERIOR_SECTION_CHUNKS]
        else:
            max_non_explicit = min(3, top_k)
            if len(chosen_block) > max_non_explicit:
                # Keep window anchored around the best-ranked hit in the block
                best_pos = 0
                best_pos_score = -1.0
                for idx_pos, cand in enumerate(chosen_block):
                    sc = next(
                        (it["relevance_score"] for it in ranked_results if it["chunk_id"] == cand["chunk_id"]),
                        0.0,
                    )
                    if sc > best_pos_score:
                        best_pos_score = sc
                        best_pos = idx_pos
                start_win = max(0, min(best_pos - 1, len(chosen_block) - max_non_explicit))
                chosen_block = chosen_block[start_win : start_win + max_non_explicit]

        for r in chosen_block:
            # Preserve existing high relevance score if retrieved, else seed from group_score
            existing = next((it for it in ranked_results if it["chunk_id"] == r["chunk_id"]), None)
            r["relevance_score"] = existing["relevance_score"] if existing else (group_score - 0.001)

        # Check trailing boundary overflow chunk (`chunk_index + 1`)
        last_chunk = chosen_block[-1]
        next_row = idx_to_row.get(last_chunk["chunk_index"] + 1)
        trailing_items: list[dict] = []
        if next_row is not None:
            next_val_sec = validated_map.get(next_row["chunk_id"]) or ""
            if next_val_sec.strip().upper() != target_sec.upper():
                cont_slice = _extract_trailing_continuation_slice(
                    last_chunk["chunk_text"],
                    next_row["chunk_text"],
                    doc_id,
                    target_sec,
                )
                if cont_slice is not None:
                    cont_dict = dict(next_row)
                    cont_dict["chunk_text"] = cont_slice
                    cont_dict["section_number"] = target_sec
                    cont_dict["is_continuation"] = True
                    cont_dict["relevance_score"] = group_score - 0.001
                    trailing_items.append(cont_dict)

        statutory_group = chosen_block + trailing_items
        footnote_items = _extract_page_footnotes(doc_rows, statutory_group, target_sec)

        group_all = statutory_group + footnote_items
        if not explicit_upper:
            group_all = group_all[: min(3, top_k)]
        elif len(target_groups) >= 2:
            per_group_cap = max(2, (top_k // len(target_groups)) + (1 if len(target_groups) == 2 else 0))
            group_all = group_all[:per_group_cap]

        for g_item in group_all:
            g_key = (g_item["chunk_id"], str(g_item.get("section_number") or "").strip().upper())
            if g_key not in consumed_keys:
                consumed_keys.add(g_key)
                primary_completed_chunks.append(g_item)

        # For non-explicit queries, expand only the single top section so supporting hits remain
        if (not explicit_upper) or len(primary_completed_chunks) >= top_k:
            break

    # Remaining non-consumed results preserve RRF + section relevance ranking
    remaining = [
        item for item in ranked_results
        if (item["chunk_id"], str(item.get("section_number") or "").strip().upper()) not in consumed_keys
    ]

    final_list = primary_completed_chunks + remaining

    if explicit_upper and len(target_groups) == 1 and primary_sec_key is not None:
        p_sec_norm = primary_sec_key[1].strip().upper()
        primary_only_count = sum(
            1
            for item in primary_completed_chunks
            if item["document_id"] == primary_sec_key[0]
            and (
                str(item.get("section_number") or "").strip().upper() == p_sec_norm
                or str(item.get("section_number") or "").strip().upper().startswith(f"{p_sec_norm} (")
            )
        )
        max_allowed = max(top_k, min(primary_only_count, top_k + _MAX_CONTINUATION_EXTRA))
        return final_list[:max_allowed]

    return final_list[:top_k]


# ============================================================
# MULTI-QUERY HYBRID SEARCH
# ============================================================

def search_legal_chunks(question: str, top_k: int = 5):
    """
    Perform multi-query hybrid legal retrieval.

    Combines:
        1. Domain detection & explicit section reference extraction
        2. Query expansion
        3. Semantic search
        4. Keyword search
        5. Exact Forest Rights phrase search
        6. Explicit section lookup & Reciprocal Rank Fusion
        7. Domain-agnostic section & topic alignment scoring
        8. Section-aware continuation & amendment-footnote retrieval
    """

    connection = None
    cursor = None

    try:

        connection = get_db_connection()

        register_vector(connection)

        cursor = connection.cursor()

        # ----------------------------------------------------
        # DOMAIN DETECTION
        # ----------------------------------------------------

        detected_domain = detect_legal_domain(question)

        print("\nDetected legal domain:", detected_domain)

        if detected_domain in UNSUPPORTED_ONLY_DOMAINS:
            print(
                f"Detected unsupported domain '{detected_domain}': "
                "no indexed legal documents exist in knowledge base."
            )
            return []

        if detected_domain:
            print("Domain-restricted retrieval enabled.")
        else:
            print("Domain unclear. Searching across available domains.")

        # Warm cached validated statutory section maps once (read-only)
        validated_map, all_sections_map = _populate_validated_section_caches(cursor)

        explicit_refs = extract_section_references(question)

        # ----------------------------------------------------
        # QUERY EXPANSION
        # ----------------------------------------------------

        expanded_queries = expand_query(
            question,
            domain=detected_domain
        )

        print("\nExpanded queries:")

        for index, query in enumerate(expanded_queries, start=1):
            print(f"{index}. {query}")

        combined_results = {}
        seen_text_hashes = {}

        # ----------------------------------------------------
        # SEMANTIC AND KEYWORD RETRIEVAL
        # ----------------------------------------------------

        for index, query in enumerate(expanded_queries, start=1):

            print(
                f"\nSearching query {index}/{len(expanded_queries)}..."
            )

            # Weight primary user query higher than supplementary expansions
            query_weight = 2.0 if index == 1 else 1.0

            query_embedding = model.encode(
                query,
                normalize_embeddings=True
            ).tolist()

            # ------------------------------------------------
            # SEMANTIC RETRIEVAL
            # ------------------------------------------------

            semantic_rows = semantic_search(
                cursor,
                query_embedding,
                detected_domain
            )

            for rank, row in enumerate(semantic_rows, start=1):

                chunk_id = row[0]
                chunk_text = row[2]
                text_hash = hashlib.md5(chunk_text.strip().encode("utf-8")).hexdigest()

                if text_hash in seen_text_hashes:
                    existing_id = seen_text_hashes[text_hash]
                    combined_results[existing_id]["semantic_hit"] = True
                    combined_results[existing_id]["relevance_score"] += (
                        query_weight / (RRF_K + rank)
                    )
                    continue

                if chunk_id not in combined_results:
                    seen_text_hashes[text_hash] = chunk_id
                    combined_results[chunk_id] = _row_to_result_dict(row, relevance_score=0.0)

                combined_results[chunk_id]["semantic_hit"] = True
                combined_results[chunk_id]["relevance_score"] += (
                    query_weight / (RRF_K + rank)
                )

            # ------------------------------------------------
            # KEYWORD RETRIEVAL
            # ------------------------------------------------

            keyword_rows = keyword_search(
                cursor,
                query,
                detected_domain
            )

            for rank, row in enumerate(keyword_rows, start=1):

                chunk_id = row[0]
                chunk_text = row[2]
                text_hash = hashlib.md5(chunk_text.strip().encode("utf-8")).hexdigest()

                if text_hash in seen_text_hashes:
                    existing_id = seen_text_hashes[text_hash]
                    combined_results[existing_id]["relevance_score"] += (
                        query_weight / (RRF_K + rank)
                    )
                    continue

                if chunk_id not in combined_results:
                    seen_text_hashes[text_hash] = chunk_id
                    combined_results[chunk_id] = _row_to_result_dict(row, relevance_score=0.0)

                combined_results[chunk_id]["relevance_score"] += (
                    query_weight / (RRF_K + rank)
                )

        # ----------------------------------------------------
        # EXACT LEGAL PHRASE RETRIEVAL
        # ----------------------------------------------------

        print("\nRunning exact legal phrase search...")

        exact_rows = retrieve_exact_legal_phrases(
            cursor,
            question,
            detected_domain
        )

        print("\nEXACT PHRASE RETRIEVAL RESULTS:")

        for rank, row in enumerate(exact_rows, start=1):

            chunk_id = row[0]
            chunk_text = row[2]
            phrase_matches = row[11]
            text_hash = hashlib.md5(chunk_text.strip().encode("utf-8")).hexdigest()

            print(
                f"Chunk ID: {chunk_id}, "
                f"Rank: {rank}, "
                f"Phrase matches: {phrase_matches}, "
                f"Text: {row[2][:200]}"
            )

            if text_hash in seen_text_hashes:
                existing_id = seen_text_hashes[text_hash]
                combined_results[existing_id]["exact_match"] = True
                combined_results[existing_id]["relevance_score"] += (
                    0.20 + (0.05 * phrase_matches)
                )
                continue

            if chunk_id not in combined_results:
                seen_text_hashes[text_hash] = chunk_id
                combined_results[chunk_id] = _row_to_result_dict(row, relevance_score=0.0, exact_match=True)

            combined_results[chunk_id]["exact_match"] = True

            combined_results[chunk_id]["relevance_score"] += (
                0.20 + (0.05 * phrase_matches)
            )

        # Ensure explicit section interior chunks enter candidate pool on short questions
        if explicit_refs and len(question) <= 800:
            _fetch_explicit_section_chunks(
                cursor,
                explicit_refs,
                detected_domain,
                validated_map,
                all_sections_map,
                combined_results,
                seen_text_hashes,
            )

        # ----------------------------------------------------
        # SECTION VALIDATION & TOPIC ALIGNMENT SCORING
        # ----------------------------------------------------

        explicit_sec_upper = {ref["section"].strip().upper() for ref in explicit_refs}
        question_lower = question.lower()
        wants_schedule_or_form = any(
            term in question_lower for term in ("schedule", "annexure", "claim form", "form a")
        )

        for item in combined_results.values():
            cid = item.get("chunk_id")
            validated_sec = infer_section_number(
                item["chunk_text"],
                item["section_number"],
                chunk_id=cid,
                document_id=item.get("document_id"),
                page_number=item.get("page_number"),
            )
            # On explicit section queries, prefer matching heading inside multi-heading chunks
            if explicit_sec_upper and len(question) <= 800 and validated_sec.upper() not in explicit_sec_upper:
                for cand_sec in all_sections_map.get(cid, ()):
                    if cand_sec.strip().upper() in explicit_sec_upper:
                        validated_sec = cand_sec
                        break
            item["section_number"] = validated_sec

            # Downrank non-operative end/front matter relative to operative statutory sections
            if validated_sec in ("Front Matter / Contents", "Statement of Objects and Reasons"):
                item["relevance_score"] *= 0.25
            elif validated_sec in ("Schedule", "Annexure / Claim Form") and not wants_schedule_or_form:
                item["relevance_score"] *= 0.30

        # Apply domain-agnostic exact explicit-section boost (supports multi-heading & ranges)
        if explicit_refs and len(question) <= 800:
            for result in combined_results.values():
                cid = result.get("chunk_id")
                sec_upper = str(result["section_number"] or "").strip().upper()
                if not sec_upper or sec_upper in _NON_OPERATIVE_SECTION_LABELS:
                    continue
                chunk_secs_upper = {sec_upper} | {
                    s.strip().upper() for s in all_sections_map.get(cid, ()) if s
                }
                for ref in explicit_refs:
                    ref_sec = ref["section"].strip().upper()
                    if ref_sec in chunk_secs_upper:
                        result["relevance_score"] += 0.30
                        chunk_lower = result["chunk_text"].lower()
                        db_sub = str(result.get("subsection_number") or "").strip().lower()
                        if ref.get("subsection"):
                            sub_start = ref["subsection"].lower()
                            sub_end = ref.get("subsection_end")
                            if sub_start.isdigit() and sub_end and sub_end.isdigit():
                                sub_nums = [
                                    str(n) for n in range(int(sub_start), min(int(sub_end), int(sub_start) + 10) + 1)
                                ]
                            else:
                                sub_nums = [sub_start]
                            if any((f"({sn})" in chunk_lower or db_sub == f"({sn})") for sn in sub_nums):
                                result["relevance_score"] += 0.06
                        if ref.get("clause"):
                            c_start = ref["clause"].lower()
                            c_end = (ref.get("clause_end") or "").lower()
                            if len(c_start) == 1 and len(c_end) == 1 and ord("a") <= ord(c_start) <= ord(c_end) <= ord("z"):
                                c_letters = [chr(k) for k in range(ord(c_start), min(ord(c_end), ord(c_start) + 12) + 1)]
                            else:
                                c_letters = [c_start]
                            if any((f"({cl})" in chunk_lower or db_sub == f"({cl})") for cl in c_letters):
                                result["relevance_score"] += 0.08
                        break

        is_motor_transfer_question = (
            detected_domain == "Motor Vehicles"
            and _is_motor_transfer_query(question_lower)
        )

        if is_motor_transfer_question:
            print("\nApplying Motor Vehicles Section 50 relevance boost...")
            for result in combined_results.values():
                text = result["chunk_text"].lower()
                section_text = str(result["section_number"] or "").strip()

                if section_text == "50":
                    result["relevance_score"] += 0.15
                if "50. transfer of ownership" in text or "transfer of ownership" in text:
                    result["relevance_score"] += 0.20
                if "transferor shall" in text or "transferee shall" in text:
                    result["relevance_score"] += 0.10
                if any(p in text for p in ("within fourteen days", "within forty-five days", "within thirty days")):
                    result["relevance_score"] += 0.05

        elif detected_domain == "Motor Vehicles":
            asks_uninsured_penalty = any(
                term in question_lower
                for term in ("without insurance", "uninsured", "no insurance", "penalty", "fine", "offence")
            ) and any(
                term in question_lower
                for term in ("insurance", "insured", "uninsured")
            )
            asks_insurance_rule = any(
                term in question_lower
                for term in ("insurance", "insured", "third party", "third-party")
            )
            asks_speeding = any(
                term in question_lower
                for term in ("speed", "speeding", "overspeeding", "over speeding", "excessive speed")
            )
            asks_drunk = any(
                term in question_lower
                for term in ("drunk", "drink driving", "alcohol", "intoxicated", "breath", "liquor")
            )
            asks_helmet = any(term in question_lower for term in ("helmet", "headgear"))

            for result in combined_results.values():
                sec = str(result["section_number"] or "").strip()
                if asks_uninsured_penalty:
                    if sec == "196":
                        result["relevance_score"] += 0.16
                    elif sec == "146":
                        result["relevance_score"] += 0.06 if "196" in explicit_sec_upper else 0.10
                    elif sec == "147":
                        result["relevance_score"] += 0.04
                elif asks_insurance_rule:
                    if sec == "146":
                        result["relevance_score"] += 0.18
                    elif sec == "147":
                        result["relevance_score"] += 0.05
                if asks_speeding and sec == "183":
                    result["relevance_score"] += 0.12
                if asks_drunk and sec == "185":
                    result["relevance_score"] += 0.12
                if asks_helmet and sec in ("129", "194D"):
                    result["relevance_score"] += 0.10

        elif detected_domain == "Forest Rights" and "gram sabha" in question_lower:
            for result in combined_results.values():
                sec = str(result["section_number"] or "").strip()
                if sec == "6":
                    result["relevance_score"] += 0.16
                elif sec in ("Rule 3", "Rule 4"):
                    result["relevance_score"] += 0.12

        extra_multi_heading_items: list[dict] = []
        preserve_diverse_siblings = False

        if detected_domain == "Consumer Protection" and not explicit_sec_upper:
            asks_district_orders = _is_district_orders_query(question_lower)
            asks_product_liability = _is_product_liability_query(question_lower)

            if asks_product_liability:
                represented_secs = {
                    str(it.get("section_number") or "").strip().upper()
                    for it in combined_results.values()
                }
                for item in combined_results.values():
                    cid = item.get("chunk_id")
                    for alt_sec in all_sections_map.get(cid, ())[1:]:
                        alt_upper = alt_sec.strip().upper()
                        if alt_upper in ("83", "84", "85", "86") and alt_upper not in represented_secs:
                            alt_clone = dict(item)
                            alt_clone["section_number"] = alt_sec
                            extra_multi_heading_items.append(alt_clone)
                            represented_secs.add(alt_upper)

            for result in list(combined_results.values()) + extra_multi_heading_items:
                sec = str(result["section_number"] or "").strip()
                if asks_district_orders and sec == "39":
                    result["relevance_score"] += 0.20
                elif asks_product_liability and sec in ("83", "84", "85", "86"):
                    result["relevance_score"] += 0.165 if sec == "84" else 0.16
                elif asks_product_liability and sec == "82":
                    result["relevance_score"] += 0.10

            if asks_product_liability:
                preserve_diverse_siblings = True

        # Guard against weak cross-domain keyword noise when domain & section refs are both absent
        results = list(combined_results.values()) + extra_multi_heading_items
        if detected_domain is None and not explicit_refs:
            results = [
                item for item in results
                if item.get("semantic_hit") or item.get("exact_match") or item["relevance_score"] >= 0.06
            ]

        for item in results:
            item.pop("semantic_hit", None)

        if not results:
            print("\nNo relevant legal chunks met the similarity or relevance threshold.")
            return []

        results.sort(
            key=lambda item: item["relevance_score"],
            reverse=True
        )

        if preserve_diverse_siblings:
            top_ch6 = {
                str(it.get("section_number") or "").strip()
                for it in results[:8]
                if str(it.get("section_number") or "").strip() in ("82", "83", "84", "85", "86", "87")
            }
            preserve_diverse_siblings = len(top_ch6) >= 3

        final_results = _expand_section_continuations(
            cursor,
            results,
            explicit_refs if len(question) <= 800 else [],
            validated_map,
            all_sections_map,
            top_k=top_k,
            question_len=len(question),
            preserve_diverse_siblings=preserve_diverse_siblings,
        )

        print("\nDetected domain:", detected_domain)
        print("Total unique retrieved chunks:", len(results))

        return final_results

    except Exception as error:

        print("\nERROR DURING LEGAL SEARCH:")
        print(error)

        raise

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# ============================================================
# TESTING
# ============================================================

if __name__ == "__main__":

    test_questions = [
        (
            "Who is eligible to claim rights under the Forest Rights Act "
            "and what is the three-generation requirement?"
        ),
        (
            "What happens if a vehicle owner fails to transfer the "
            "registration certificate after selling a vehicle?"
        )
    ]

    for test_question in test_questions:

        print("\n")
        print("=" * 60)
        print("JANTA-AI MULTI-DOMAIN HYBRID SEARCH")
        print("=" * 60)

        print("\nOriginal question:")
        print(test_question)

        results = search_legal_chunks(
            test_question,
            top_k=5
        )

        print("\nFINAL SEARCH RESULTS")

        for index, result in enumerate(results, start=1):

            print("\n" + "=" * 60)
            print(f"RESULT {index}")
            print("=" * 60)

            print("Document:", result["document_title"])
            print("Source:", result["source"])
            print("Domain:", result["domain"])
            print("Sub-domain:", result["sub_domain"])
            print("Page:", result["page_number"])
            print("Section:", result["section_number"])
            print("Subsection:", result["subsection_number"])
            print("Chunk ID:", result["chunk_id"])
            print("Chunk Index:", result["chunk_index"])
            print("Exact Legal Match:", result["exact_match"])

            print(
                "Relevance Score:",
                round(result["relevance_score"], 5)
            )

            print("\nChunk Text:\n")
            print(result["chunk_text"][:1500])

        print("\nSEARCH COMPLETED")