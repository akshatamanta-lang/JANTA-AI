import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from backend.auth import get_current_user
from backend.database import get_db_connection
from backend.rate_limiter import general_qa_limiter
from backend.rag_engine import (
    generate_rag_response,
    generate_case_rag_response
)


# =====================================================
# ROUTER CONFIGURATION
# =====================================================

router = APIRouter(
    prefix="/qa",
    tags=["Legal Q&A"]
)


# =====================================================
# REQUEST MODEL
# =====================================================

class QuestionRequest(BaseModel):
    question: str


# =====================================================
# 1. GENERAL LEGAL QUESTION ANSWERING (AUTHENTICATED)
# =====================================================

@router.post("/ask")
def ask_legal_question(
    request: QuestionRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Ask a general legal question against indexed Indian statutes.
    Requires Bearer JWT authentication.
    Applies sliding window rate limiting.
    Atomically persists question, answer, and legal citations into queries and responses.
    """
    # 1. Rate limiting check (20 requests / 60 seconds per user)
    general_qa_limiter.check_rate_limit(f"user:{current_user['id']}")

    # 2. Input validation
    question_text = request.question.strip()
    if not question_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question cannot be empty."
        )

    # 3. RAG generation (fail-safe: if generation fails, no incomplete records are created)
    try:
        result = generate_rag_response(question_text)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )
    except Exception as error:
        print(f"General legal Q&A generation error: {error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not generate legal response."
        )

    # 4. Atomic transaction persistence
    persist_conn = get_db_connection()
    persist_cur = persist_conn.cursor()

    try:
        # Insert into queries (case_id and notice_id are NULL for general Q&A)
        persist_cur.execute(
            """
            INSERT INTO queries (user_id, case_id, notice_id, query_text, language, input_type)
            VALUES (%s, NULL, NULL, %s, %s, %s)
            RETURNING id, created_at;
            """,
            (
                current_user["id"],
                question_text,
                current_user.get("preferred_language") or "English",
                "text"
            )
        )
        q_row = persist_cur.fetchone()
        query_id = q_row[0]
        query_created_at = q_row[1]

        # Insert into responses
        legal_sources = result.get("sources", [])
        document_sources = []
        sources_dict = {
            "document_sources": document_sources,
            "legal_sources": legal_sources
        }

        persist_cur.execute(
            """
            INSERT INTO responses (query_id, response_text, sources, document_sources, legal_sources)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id, created_at;
            """,
            (
                query_id,
                result.get("answer", ""),
                json.dumps(sources_dict),
                json.dumps(document_sources),
                json.dumps(legal_sources)
            )
        )
        r_row = persist_cur.fetchone()
        response_id = r_row[0]
        resp_created_at = r_row[1]

        persist_conn.commit()

        created_iso = (resp_created_at or query_created_at).isoformat()

        return {
            "query_id": query_id,
            "response_id": response_id,
            "question": question_text,
            "answer": result.get("answer", ""),
            "document_sources": document_sources,
            "legal_sources": legal_sources,
            "sources": legal_sources,
            "created_at": created_iso,
            "status": result.get("status", "success")
        }

    except Exception as persist_error:
        persist_conn.rollback()
        print(f"Failed to persist general Q&A record: {persist_error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist legal conversation record."
        )
    finally:
        persist_cur.close()
        persist_conn.close()


# =====================================================
# 2. GENERAL LEGAL CONVERSATION HISTORY (AUTHENTICATED)
# =====================================================

@router.get("/history")
def get_general_qa_history(
    limit: Optional[int] = None,
    offset: Optional[int] = None,
    page: Optional[int] = 1,
    page_size: Optional[int] = 20,
    order: Optional[str] = "asc",
    current_user: dict = Depends(get_current_user)
):
    """
    Retrieve persistent general conversation history for the authenticated citizen.
    Only returns general legal conversations (where case_id IS NULL AND notice_id IS NULL).
    Conversations belonging to other users are strictly isolated.
    Supports pagination via page/page_size or limit/offset.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        user_id = current_user["id"]

        # Calculate pagination
        if limit is not None and offset is not None:
            actual_limit = max(1, min(limit, 100))
            actual_offset = max(0, offset)
            actual_page = (actual_offset // actual_limit) + 1
            actual_page_size = actual_limit
        else:
            actual_page = max(1, page or 1)
            actual_page_size = max(1, min(page_size or 20, 100))
            actual_limit = actual_page_size
            actual_offset = (actual_page - 1) * actual_page_size

        # Count total general queries for user
        cursor.execute(
            """
            SELECT COUNT(*)
            FROM queries q
            JOIN responses r ON q.id = r.query_id
            WHERE q.user_id = %s
              AND q.case_id IS NULL
              AND q.notice_id IS NULL;
            """,
            (user_id,)
        )
        total_count = cursor.fetchone()[0]

        sort_direction = "DESC" if order and order.lower() == "desc" else "ASC"

        query_sql = f"""
            SELECT
                q.id AS query_id,
                q.user_id,
                q.query_text,
                q.created_at AS query_created_at,
                r.id AS response_id,
                r.response_text,
                r.document_sources,
                r.legal_sources,
                r.sources,
                r.created_at AS response_created_at
            FROM queries q
            JOIN responses r ON q.id = r.query_id
            WHERE q.user_id = %s
              AND q.case_id IS NULL
              AND q.notice_id IS NULL
            ORDER BY q.created_at {sort_direction}, q.id {sort_direction}
            LIMIT %s OFFSET %s;
        """

        cursor.execute(query_sql, (user_id, actual_limit, actual_offset))
        rows = cursor.fetchall()

        items = []
        for row in rows:
            q_id = row[0]
            u_id = row[1]
            q_text = row[2]
            q_created = row[3]
            r_id = row[4]
            r_text = row[5]
            doc_sources = row[6]
            leg_sources = row[7]
            raw_sources = row[8]
            r_created = row[9]

            if leg_sources is None and raw_sources and isinstance(raw_sources, dict):
                leg_sources = raw_sources.get("legal_sources", [])
            elif leg_sources is None and raw_sources and isinstance(raw_sources, str):
                try:
                    leg_sources = json.loads(raw_sources).get("legal_sources", [])
                except Exception:
                    leg_sources = []
            elif leg_sources is None:
                leg_sources = []

            if doc_sources is None and raw_sources and isinstance(raw_sources, dict):
                doc_sources = raw_sources.get("document_sources", [])
            elif doc_sources is None:
                doc_sources = []

            if isinstance(leg_sources, str):
                try:
                    leg_sources = json.loads(leg_sources)
                except Exception:
                    leg_sources = []

            created_timestamp = r_created or q_created
            created_str = created_timestamp.isoformat() if created_timestamp else None

            items.append({
                "query_id": q_id,
                "response_id": r_id,
                "question": q_text,
                "answer": r_text,
                "document_sources": doc_sources or [],
                "legal_sources": leg_sources or [],
                "sources": leg_sources or [],
                "created_at": created_str,
                "status": "success"
            })

        total_pages = (total_count + actual_page_size - 1) // actual_page_size if total_count > 0 else 1

        return {
            "items": items,
            "conversations": items,
            "total": total_count,
            "page": actual_page,
            "page_size": actual_page_size,
            "total_pages": total_pages
        }

    finally:
        cursor.close()
        connection.close()


@router.get("/history/{query_id}")
def get_general_qa_conversation(
    query_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Retrieve a specific general legal Q&A conversation by ID.
    Enforces user ownership: rejects attempts to access other users' conversations.
    """
    if query_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid query ID."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT
                q.id AS query_id,
                q.user_id,
                q.query_text,
                q.created_at AS query_created_at,
                r.id AS response_id,
                r.response_text,
                r.document_sources,
                r.legal_sources,
                r.sources,
                r.created_at AS response_created_at,
                q.case_id,
                q.notice_id
            FROM queries q
            JOIN responses r ON q.id = r.query_id
            WHERE q.id = %s;
            """,
            (query_id,)
        )
        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found."
            )

        # Check ownership
        if row[1] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this conversation."
            )

        # Ensure it is a general conversation
        if row[10] is not None or row[11] is not None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found in general Q&A."
            )

        leg_sources = row[7] or []
        if isinstance(leg_sources, str):
            try:
                leg_sources = json.loads(leg_sources)
            except Exception:
                leg_sources = []

        doc_sources = row[6] or []
        if isinstance(doc_sources, str):
            try:
                doc_sources = json.loads(doc_sources)
            except Exception:
                doc_sources = []

        created_ts = row[9] or row[3]
        created_str = created_ts.isoformat() if created_ts else None

        return {
            "query_id": row[0],
            "response_id": row[4],
            "question": row[2],
            "answer": row[5],
            "document_sources": doc_sources,
            "legal_sources": leg_sources,
            "sources": leg_sources,
            "created_at": created_str,
            "status": "success"
        }

    finally:
        cursor.close()
        connection.close()


# =====================================================
# 2. CASE-LEVEL LEGAL QUESTION ANSWERING (OWNER ONLY)
# =====================================================

@router.post("/case/{case_id}/ask")
def ask_case_question(
    case_id: int,
    request: QuestionRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Ask a question about a case and its attached evidence documents.
    Enforces case ownership: rejects non-owners with 403 Forbidden.
    On success, automatically persists question, answer, and sources.
    Failed generations are not persisted.
    """
    if case_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid case ID."
        )

    if not request.question.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question cannot be empty."
        )

    # Verify case ownership
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        case_row = cursor.fetchone()

        if not case_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Case not found."
            )

        if case_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this case."
            )

    finally:
        cursor.close()
        connection.close()

    try:
        result = generate_case_rag_response(
            case_id,
            request.question.strip()
        )

        if result.get("status") == "Case not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Case not found."
            )

        # Automatically persist conversation history only on successful generation
        persist_conn = get_db_connection()
        persist_cur = persist_conn.cursor()

        try:
            # 1. Insert into queries
            persist_cur.execute(
                """
                INSERT INTO queries (user_id, case_id, query_text, language, input_type)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id, created_at;
                """,
                (
                    current_user["id"],
                    case_id,
                    request.question.strip(),
                    current_user.get("preferred_language") or "English",
                    "text"
                )
            )
            q_row = persist_cur.fetchone()
            query_id = q_row[0]
            query_created_at = q_row[1]

            # 2. Insert into responses
            doc_sources = result.get("document_sources", [])
            leg_sources = result.get("legal_sources", [])
            sources_dict = {
                "document_sources": doc_sources,
                "legal_sources": leg_sources
            }

            persist_cur.execute(
                """
                INSERT INTO responses (query_id, response_text, sources, document_sources, legal_sources)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id, created_at;
                """,
                (
                    query_id,
                    result.get("answer", ""),
                    json.dumps(sources_dict),
                    json.dumps(doc_sources),
                    json.dumps(leg_sources)
                )
            )
            r_row = persist_cur.fetchone()
            response_id = r_row[0]
            resp_created_at = r_row[1]

            persist_conn.commit()

            result["id"] = query_id
            result["query_id"] = query_id
            result["response_id"] = response_id
            result["created_at"] = (resp_created_at or query_created_at).isoformat()

        except Exception as persist_error:
            persist_conn.rollback()
            print(f"Failed to persist case Q&A record: {persist_error}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save case conversation history."
            )
        finally:
            persist_cur.close()
            persist_conn.close()

        return result

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except Exception as error:
        print(f"Case-level Q&A error: {error}")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not generate case-level legal response."
        )


# =====================================================
# 3. CASE CONVERSATION HISTORY (OWNER ONLY)
# =====================================================

@router.get("/case/{case_id}/history")
def get_case_qa_history(
    case_id: int,
    limit: Optional[int] = 100,
    offset: Optional[int] = 0,
    order: Optional[str] = "asc",
    current_user: dict = Depends(get_current_user)
):
    """
    Retrieve persistent conversation history for a specific case dossier.
    Enforces case ownership: returns 403 Forbidden if the case belongs to another citizen.
    Returns previous questions, answers, and citations in chronological order.
    """
    if case_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid case ID."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Verify case ownership
        cursor.execute(
            "SELECT user_id, case_title FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        case_row = cursor.fetchone()

        if not case_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Case not found."
            )

        if case_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this case."
            )

        case_title = case_row[1]

        # Total count
        cursor.execute(
            "SELECT COUNT(*) FROM queries WHERE case_id = %s;",
            (case_id,)
        )
        total_count = cursor.fetchone()[0]

        # Determine sort direction
        sort_direction = "DESC" if order and order.lower() == "desc" else "ASC"

        # Fetch joined queries and responses
        query_sql = f"""
            SELECT
                q.id AS query_id,
                q.case_id,
                q.user_id,
                q.query_text,
                q.created_at AS query_created_at,
                r.id AS response_id,
                r.response_text,
                r.document_sources,
                r.legal_sources,
                r.sources,
                r.created_at AS response_created_at
            FROM queries q
            JOIN responses r ON q.id = r.query_id
            WHERE q.case_id = %s
            ORDER BY q.created_at {sort_direction}, q.id {sort_direction}
            LIMIT %s OFFSET %s;
        """
        cursor.execute(
            query_sql,
            (case_id, max(1, min(limit or 100, 500)), max(0, offset or 0))
        )
        rows = cursor.fetchall()

        conversations = []
        for row in rows:
            q_id = row[0]
            c_id = row[1]
            u_id = row[2]
            q_text = row[3]
            q_created = row[4]
            r_id = row[5]
            r_text = row[6]
            doc_sources = row[7]
            leg_sources = row[8]
            raw_sources = row[9]
            r_created = row[10]

            # Fallback to raw_sources JSONB if dedicated columns are null
            if doc_sources is None and raw_sources and isinstance(raw_sources, dict):
                doc_sources = raw_sources.get("document_sources", [])
            elif doc_sources is None and raw_sources and isinstance(raw_sources, str):
                try:
                    doc_sources = json.loads(raw_sources).get("document_sources", [])
                except Exception:
                    doc_sources = []
            elif doc_sources is None:
                doc_sources = []

            if leg_sources is None and raw_sources and isinstance(raw_sources, dict):
                leg_sources = raw_sources.get("legal_sources", [])
            elif leg_sources is None and raw_sources and isinstance(raw_sources, str):
                try:
                    leg_sources = json.loads(raw_sources).get("legal_sources", [])
                except Exception:
                    leg_sources = []
            elif leg_sources is None:
                leg_sources = []

            # If JSON was returned as string, parse it
            if isinstance(doc_sources, str):
                try:
                    doc_sources = json.loads(doc_sources)
                except Exception:
                    doc_sources = []

            if isinstance(leg_sources, str):
                try:
                    leg_sources = json.loads(leg_sources)
                except Exception:
                    leg_sources = []

            created_timestamp = r_created or q_created
            created_str = created_timestamp.isoformat() if created_timestamp else None

            conversations.append({
                "id": q_id,
                "query_id": q_id,
                "response_id": r_id,
                "case_id": c_id,
                "case_title": case_title,
                "question": q_text,
                "answer": r_text,
                "document_sources": doc_sources,
                "legal_sources": leg_sources,
                "status": "success",
                "created_at": created_str
            })

        return {
            "case_id": case_id,
            "case_title": case_title,
            "total": total_count,
            "conversations": conversations,
            "history": conversations
        }

    finally:
        cursor.close()
        connection.close()
