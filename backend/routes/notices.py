import json
import uuid
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status
)
from pydantic import BaseModel

from backend.auth import get_current_user
from backend.database import get_db_connection
from backend.document_processor import extract_text_from_pdf
from backend.rag_engine import generate_notice_rag_response


# ============================================================
# ROUTER CONFIGURATION & SCHEMAS
# ============================================================

router = APIRouter(
    prefix="/notices",
    tags=["Notices"]
)


def fetch_related_case_documents(cursor, notice_id: int, user_id: int) -> List[dict]:
    """Retrieve other readable/linked documents in the same user-owned case(s)."""
    cursor.execute(
        """
        SELECT DISTINCT ON (n.id)
            n.id,
            cd2.document_role,
            n.file_name,
            n.notice_type,
            n.issuing_authority,
            n.notice_date,
            n.extracted_text
        FROM case_documents cd1
        JOIN legal_cases lc
            ON cd1.case_id = lc.id
        JOIN case_documents cd2
            ON cd1.case_id = cd2.case_id
        JOIN notices n
            ON cd2.notice_id = n.id
        WHERE cd1.notice_id = %s
          AND lc.user_id = %s
          AND n.user_id = %s
          AND n.id <> %s
        ORDER BY n.id ASC, cd2.created_at ASC;
        """,
        (notice_id, user_id, user_id, notice_id)
    )
    rows = cursor.fetchall()
    return [
        {
            "notice_id": r[0],
            "document_role": r[1],
            "file_name": r[2],
            "notice_type": r[3],
            "issuing_authority": r[4],
            "notice_date": str(r[5]) if r[5] else None,
            "extracted_text": r[6],
        }
        for r in rows
    ]


def serialize_related_documents_meta(related_docs: List[dict]) -> List[dict]:
    return [
        {
            "notice_id": d["notice_id"],
            "file_name": d["file_name"],
            "document_role": d.get("document_role"),
        }
        for d in related_docs
    ]

class NoticeAnalyseRequest(BaseModel):
    language: Optional[str] = None
    force_regenerate: bool = False

class NoticeLanguageUpdateRequest(BaseModel):
    language: str

SUPPORTED_EXPLANATION_LANGUAGES = {"kn", "hi", "en"}

# Resolve upload directory relative to project root
BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB limit consistent with legal documents


# ============================================================
# 1. UPLOAD LEGAL NOTICE (AUTHENTICATED)
# ============================================================

@router.post("/upload")
async def upload_notice(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Upload a legal notice or dispute document.
    Requires authentication; associates notice with authenticated user ID.
    """
    # --------------------------------------------------------
    # STEP 1: VALIDATE FILE TYPE
    # --------------------------------------------------------

    allowed_types = [
        "application/pdf",
        "image/jpeg",
        "image/png"
    ]

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, JPG, and PNG files are allowed."
        )

    # --------------------------------------------------------
    # STEP 2: VALIDATE FILE CONTENT & SIZE
    # --------------------------------------------------------

    file_content = await file.read(MAX_FILE_SIZE + 1)

    if not file_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty."
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds the 20 MB upload limit."
        )

    # --------------------------------------------------------
    # STEP 3: PREVENT FILE OVERWRITES VIA UNIQUE DISK NAME
    # --------------------------------------------------------

    original_filename = Path(file.filename or "uploaded_notice").name
    safe_disk_filename = f"{uuid.uuid4().hex}_{original_filename}"
    file_path = UPLOAD_DIR / safe_disk_filename

    try:
        with open(file_path, "wb") as buffer:
            buffer.write(file_content)

        # ----------------------------------------------------
        # STEP 4: EXTRACT TEXT FROM PDF
        # ----------------------------------------------------

        extracted_text = None

        if file.content_type == "application/pdf":
            try:
                extracted_text = extract_text_from_pdf(str(file_path))
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Could not extract PDF text: {str(e)}"
                )

        # ----------------------------------------------------
        # STEP 5: STORE NOTICE IN DATABASE (TIED TO AUTH USER)
        # ----------------------------------------------------

        connection = get_db_connection()
        cursor = connection.cursor()

        try:
            cursor.execute(
                """
                INSERT INTO notices
                (
                    user_id,
                    file_name,
                    file_path,
                    file_type,
                    extracted_text
                )
                VALUES (%s, %s, %s, %s, %s)
                RETURNING
                    id,
                    file_name,
                    file_path,
                    file_type,
                    extracted_text;
                """,
                (
                    current_user["id"],
                    original_filename,
                    str(file_path),
                    file.content_type,
                    extracted_text
                )
            )

            notice = cursor.fetchone()
            connection.commit()

            return {
                "message": "Notice uploaded successfully.",
                "notice": {
                    "id": notice[0],
                    "file_name": notice[1],
                    "file_path": notice[2],
                    "file_type": notice[3],
                    "extracted_text": notice[4]
                }
            }

        except Exception as e:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Notice upload failed: {str(e)}"
            )

        finally:
            cursor.close()
            connection.close()

    except HTTPException:
        if file_path and file_path.exists():
            file_path.unlink()
        raise

    except Exception as e:
        if file_path and file_path.exists():
            file_path.unlink()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Notice processing failed: {str(e)}"
        )


# ============================================================
# 2. LIST NOTICES (OWNER ONLY)
# ============================================================

@router.get("/")
def list_user_notices(current_user: dict = Depends(get_current_user)):
    """
    List all notices belonging to the authenticated user.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT
                id,
                file_name,
                file_path,
                file_type,
                extracted_text,
                notice_type,
                issuing_authority,
                notice_date,
                created_at,
                explanation_language
            FROM notices
            WHERE user_id = %s
            ORDER BY id DESC;
            """,
            (current_user["id"],)
        )

        rows = cursor.fetchall()

        return {
            "notices": [
                {
                    "id": row[0],
                    "file_name": row[1],
                    "file_path": row[2],
                    "file_type": row[3],
                    "extracted_text_preview": (row[4][:200] if row[4] else None),
                    "notice_type": row[5],
                    "issuing_authority": row[6],
                    "notice_date": str(row[7]) if row[7] else None,
                    "created_at": str(row[8]) if row[8] else None,
                    "explanation_language": row[9] or "kn"
                }
                for row in rows
            ]
        }

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 3. GET SINGLE NOTICE (OWNER ONLY)
# ============================================================

@router.get("/{notice_id}")
def get_notice(
    notice_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Retrieve notice details by ID.
    Enforces ownership check: rejects non-owners with 403 Forbidden.
    Exposes explanation_language, whether analysis exists, and cached explanations.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT
                id,
                user_id,
                file_name,
                file_path,
                file_type,
                extracted_text,
                notice_type,
                issuing_authority,
                notice_date,
                created_at,
                explanation_language
            FROM notices
            WHERE id = %s;
            """,
            (notice_id,)
        )

        notice = cursor.fetchone()

        if not notice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notice not found."
            )

        # Enforce notice ownership
        if notice[1] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this notice."
            )

        current_expl_lang = notice[10] or "kn"

        # Check existing cached explanations for this notice
        cursor.execute(
            """
            SELECT language, analysis, sources, updated_at
            FROM notice_explanations
            WHERE notice_id = %s;
            """,
            (notice_id,)
        )
        expl_rows = cursor.fetchall()
        available_languages = [r[0] for r in expl_rows]

        # Match cached explanation for the currently selected explanation language
        active_expl = None
        for r in expl_rows:
            if r[0] == current_expl_lang:
                active_expl = r
                break

        has_analysis = bool(expl_rows)
        cached_analysis = active_expl[1] if active_expl else None
        cached_sources = active_expl[2] if active_expl else None
        related_documents = fetch_related_case_documents(
            cursor, notice_id, current_user["id"]
        )

        return {
            "notice": {
                "id": notice[0],
                "file_name": notice[2],
                "file_path": notice[3],
                "file_type": notice[4],
                "extracted_text": notice[5],
                "notice_type": notice[6],
                "issuing_authority": notice[7],
                "notice_date": str(notice[8]) if notice[8] else None,
                "created_at": str(notice[9]) if notice[9] else None,
                "explanation_language": current_expl_lang,
                "has_analysis": has_analysis,
                "available_languages": available_languages,
                "cached_analysis": cached_analysis,
                "cached_sources": cached_sources,
                "related_documents": serialize_related_documents_meta(related_documents),
            }
        }

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 3B. UPDATE NOTICE EXPLANATION LANGUAGE (OWNER ONLY)
# ============================================================

@router.patch("/{notice_id}/language")
@router.put("/{notice_id}/language")
def update_notice_explanation_language(
    notice_id: int,
    payload: NoticeLanguageUpdateRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Persist the selected Notice Explanation Language for a specific notice
    without triggering generation or modifying existing explanations.
    Enforces ownership check.
    """
    raw_lang = payload.language.strip().lower()
    if raw_lang in ("kn", "kannada", "kan"):
        target_lang = "kn"
    elif raw_lang in ("hi", "hindi", "hin"):
        target_lang = "hi"
    elif raw_lang in ("en", "english", "eng"):
        target_lang = "en"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported language '{payload.language}'. Supported: kn, hi, en."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("SELECT id, user_id FROM notices WHERE id = %s;", (notice_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notice not found."
            )
        if row[1] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to modify this notice."
            )

        cursor.execute(
            """
            UPDATE notices
            SET explanation_language = %s
            WHERE id = %s;
            """,
            (target_lang, notice_id)
        )
        connection.commit()

        return {
            "notice_id": notice_id,
            "explanation_language": target_lang,
            "status": "success"
        }
    finally:
        cursor.close()
        connection.close()


# ============================================================
# 4. ANALYSE UPLOADED LEGAL NOTICE (MULTILINGUAL, OWNER ONLY)
# ============================================================

@router.post("/{notice_id}/analyse")
def analyse_notice(
    notice_id: int,
    payload: Optional[NoticeAnalyseRequest] = None,
    language: Optional[str] = None,
    force_regenerate: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    """
    Analyse an uploaded legal notice using hybrid legal RAG in the selected language.
    Enforces ownership check before processing.
    Caches results in notice_explanations; returns cached result when force_regenerate is False.
    """
    # Resolve requested language from body or query parameter
    raw_lang = None
    if payload and payload.language:
        raw_lang = payload.language
    elif language:
        raw_lang = language

    # Resolve force_regenerate flag
    should_force = False
    if payload and payload.force_regenerate:
        should_force = True
    elif force_regenerate is True:
        should_force = True

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT
                id,
                user_id,
                file_name,
                file_type,
                extracted_text,
                explanation_language
            FROM notices
            WHERE id = %s;
            """,
            (notice_id,)
        )

        notice = cursor.fetchone()

        if not notice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notice not found."
            )

        # Enforce notice ownership
        if notice[1] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this notice."
            )

        notice_id = notice[0]
        file_name = notice[2]
        extracted_text = notice[4]
        current_saved_lang = notice[5] or "kn"

        # Determine target language: explicit parameter or notice's current language
        lang_to_use = raw_lang or current_saved_lang or "kn"
        cleaned_lang = lang_to_use.strip().lower()
        if cleaned_lang in ("kn", "kannada", "kan"):
            target_lang = "kn"
        elif cleaned_lang in ("hi", "hindi", "hin"):
            target_lang = "hi"
        elif cleaned_lang in ("en", "english", "eng"):
            target_lang = "en"
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported language '{lang_to_use}'. Supported languages: kn, hi, en."
            )

        if not extracted_text or not extracted_text.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "No readable text is available for this notice. "
                    "Image OCR is not implemented yet. "
                    "Please upload a text-based PDF."
                )
            )

        related_documents = fetch_related_case_documents(
            cursor, notice_id, current_user["id"]
        )
        related_docs_meta = serialize_related_documents_meta(related_documents)

        # STEP 1: Check if explanation is already cached for this language
        if not should_force:
            cursor.execute(
                """
                SELECT analysis, sources, created_at, updated_at
                FROM notice_explanations
                WHERE notice_id = %s AND language = %s;
                """,
                (notice_id, target_lang)
            )
            cached_row = cursor.fetchone()
            if cached_row:
                # Update notice's active explanation_language
                cursor.execute(
                    """
                    UPDATE notices
                    SET explanation_language = %s
                    WHERE id = %s;
                    """,
                    (target_lang, notice_id)
                )
                connection.commit()
                return {
                    "notice_id": notice_id,
                    "file_name": file_name,
                    "language": target_lang,
                    "analysis": cached_row[0],
                    "retrieved_context": "",
                    "sources": cached_row[1] or [],
                    "related_documents": related_docs_meta,
                    "status": "success",
                    "cached": True,
                    "updated_at": str(cached_row[3] or cached_row[2])
                }

        # STEP 2: Generate notice analysis using RAG engine in target language
        result = generate_notice_rag_response(
            notice_text=extracted_text,
            language=target_lang,
            notice_id=notice_id,
            related_documents=related_documents,
        )

        # STEP 3: Upsert into notice_explanations table
        cursor.execute(
            """
            INSERT INTO notice_explanations (notice_id, language, analysis, sources, updated_at)
            VALUES (%s, %s, %s, %s, CURRENT_TIMESTAMP)
            ON CONFLICT (notice_id, language)
            DO UPDATE SET
                analysis = EXCLUDED.analysis,
                sources = EXCLUDED.sources,
                updated_at = CURRENT_TIMESTAMP;
            """,
            (
                notice_id,
                target_lang,
                result["analysis"],
                json.dumps(result.get("sources", []))
            )
        )

        # STEP 4: Update active explanation_language on notice
        cursor.execute(
            """
            UPDATE notices
            SET explanation_language = %s
            WHERE id = %s;
            """,
            (target_lang, notice_id)
        )
        connection.commit()

        return {
            "notice_id": notice_id,
            "file_name": file_name,
            "language": target_lang,
            "analysis": result["analysis"],
            "retrieved_context": result.get("retrieved_context", ""),
            "sources": result.get("sources", []),
            "related_documents": related_docs_meta,
            "status": result.get("status", "success"),
            "cached": False
        }

    except HTTPException:
        if connection:
            connection.rollback()
        raise

    except Exception as e:
        if connection:
            connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Notice analysis failed: {str(e)}"
        )

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()
