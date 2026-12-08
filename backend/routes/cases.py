from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from backend.auth import get_current_user
from backend.database import get_db_connection

router = APIRouter(
    prefix="/cases",
    tags=["Legal Cases"]
)


# ============================================================
# REQUEST & RESPONSE MODELS
# ============================================================

class CaseCreate(BaseModel):
    user_id: Optional[int] = None  # Ignored if supplied; derived from authenticated identity
    case_title: str
    legal_domain: Optional[str] = None
    case_description: Optional[str] = None


class CaseUpdate(BaseModel):
    case_title: Optional[str] = None
    legal_domain: Optional[str] = None
    case_description: Optional[str] = None
    status: Optional[str] = None


class CaseDocumentCreate(BaseModel):
    case_id: int
    notice_id: int
    document_role: Optional[str] = "Supporting Document"


# ============================================================
# 1. CREATE LEGAL CASE (AUTHENTICATED)
# ============================================================

@router.post("/", status_code=status.HTTP_201_CREATED)
def create_case(
    case: CaseCreate,
    current_user: dict = Depends(get_current_user)
):
    title = case.case_title.strip()
    if not title or len(title) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Case title must be at least 2 characters long."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO legal_cases
            (user_id, case_title, legal_domain, case_description)
            VALUES (%s, %s, %s, %s)
            RETURNING id;
            """,
            (
                current_user["id"],
                title,
                case.legal_domain.strip() if case.legal_domain else None,
                case.case_description.strip() if case.case_description else None
            )
        )

        case_id = cursor.fetchone()[0]
        connection.commit()

        return {
            "message": "Legal case created successfully",
            "case_id": case_id
        }

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 2. LIST CASES (OWNER ONLY)
# ============================================================

@router.get("/")
def get_current_user_cases(current_user: dict = Depends(get_current_user)):
    """
    List all cases belonging to the authenticated user.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id, case_title, legal_domain,
                   case_description, status, created_at
            FROM legal_cases
            WHERE user_id = %s
            ORDER BY created_at DESC;
            """,
            (current_user["id"],)
        )

        cases = cursor.fetchall()

        return [
            {
                "case_id": row[0],
                "case_title": row[1],
                "legal_domain": row[2],
                "case_description": row[3],
                "status": row[4],
                "created_at": row[5]
            }
            for row in cases
        ]

    finally:
        cursor.close()
        connection.close()


@router.get("/{user_id}")
def get_user_cases(
    user_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Legacy user cases listing.
    Enforces authorization: callers can only access cases if user_id matches their identity.
    """
    if user_id != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access cases for this user."
        )

    return get_current_user_cases(current_user=current_user)


# ============================================================
# 3. GET SINGLE CASE (OWNER ONLY)
# ============================================================

@router.get("/case/{case_id}")
def get_case(
    case_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Retrieve single case details by case ID.
    Enforces ownership verification.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id, user_id, case_title, legal_domain,
                   case_description, status, created_at
            FROM legal_cases
            WHERE id = %s;
            """,
            (case_id,)
        )

        case_row = cursor.fetchone()

        if not case_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found."
            )

        if case_row[1] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this case."
            )

        return {
            "case": {
                "case_id": case_row[0],
                "case_title": case_row[2],
                "legal_domain": case_row[3],
                "case_description": case_row[4],
                "status": case_row[5],
                "created_at": case_row[6]
            }
        }

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 4. UPDATE CASE (OWNER ONLY)
# ============================================================

@router.put("/case/{case_id}")
def update_case(
    case_id: int,
    case_update: CaseUpdate,
    current_user: dict = Depends(get_current_user)
):
    """
    Update permitted case details. Enforces ownership verification.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found."
            )

        if row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to modify this case."
            )

        new_title = case_update.case_title.strip() if case_update.case_title else None
        new_domain = case_update.legal_domain.strip() if case_update.legal_domain else None
        new_desc = case_update.case_description.strip() if case_update.case_description else None
        new_status = case_update.status.strip() if case_update.status else None

        cursor.execute(
            """
            UPDATE legal_cases
            SET case_title = COALESCE(%s, case_title),
                legal_domain = COALESCE(%s, legal_domain),
                case_description = COALESCE(%s, case_description),
                status = COALESCE(%s, status)
            WHERE id = %s
            RETURNING id, case_title, legal_domain, case_description, status, created_at;
            """,
            (new_title, new_domain, new_desc, new_status, case_id)
        )

        updated = cursor.fetchone()
        connection.commit()

        return {
            "message": "Legal case updated successfully",
            "case": {
                "case_id": updated[0],
                "case_title": updated[1],
                "legal_domain": updated[2],
                "case_description": updated[3],
                "status": updated[4],
                "created_at": updated[5]
            }
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 5. DELETE CASE (OWNER ONLY)
# ============================================================

@router.delete("/case/{case_id}")
def delete_case(
    case_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Delete a case and its document associations.
    Enforces ownership verification.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found."
            )

        if row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to delete this case."
            )

        # Remove case documents association first
        cursor.execute(
            "DELETE FROM case_documents WHERE case_id = %s;",
            (case_id,)
        )

        # Delete the case
        cursor.execute(
            "DELETE FROM legal_cases WHERE id = %s;",
            (case_id,)
        )

        connection.commit()

        return {
            "message": "Legal case deleted successfully",
            "case_id": case_id
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 6. ATTACH NOTICE TO CASE (OWNER OF BOTH ONLY)
# ============================================================

@router.post("/documents")
def add_notice_to_case(
    document: CaseDocumentCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Link an uploaded notice to a case with a designated role.
    Verifies that caller owns BOTH the case and the notice.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Step A: Verify notice exists and is owned by caller
        cursor.execute(
            "SELECT user_id FROM notices WHERE id = %s;",
            (document.notice_id,)
        )
        notice_row = cursor.fetchone()

        if notice_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notice not found"
            )

        if notice_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to use this notice."
            )

        # Step B: Verify case exists and is owned by caller
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (document.case_id,)
        )
        case_row = cursor.fetchone()

        if case_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found"
            )

        if case_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to modify this case."
            )

        # Step C: Link document
        cursor.execute(
            """
            INSERT INTO case_documents
            (case_id, notice_id, document_role)
            VALUES (%s, %s, %s)
            ON CONFLICT (case_id, notice_id) DO NOTHING
            RETURNING id;
            """,
            (
                document.case_id,
                document.notice_id,
                document.document_role
            )
        )

        result = cursor.fetchone()
        connection.commit()

        return {
            "message": (
                "Notice added to case successfully"
                if result else "Notice is already linked to this case"
            )
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 7. LIST CASE DOCUMENTS (OWNER ONLY)
# ============================================================

@router.get("/{case_id}/documents")
def get_case_documents(
    case_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    List all documents associated with a case.
    Verifies that the caller owns the case.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Verify case ownership
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        case_row = cursor.fetchone()

        if not case_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found"
            )

        if case_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access documents for this case."
            )

        cursor.execute(
            """
            SELECT
                cd.id,
                cd.notice_id,
                cd.document_role,
                cd.created_at,
                n.file_name,
                n.notice_type,
                n.issuing_authority,
                n.notice_date
            FROM case_documents cd
            JOIN notices n ON cd.notice_id = n.id
            WHERE cd.case_id = %s
            ORDER BY cd.created_at;
            """,
            (case_id,)
        )

        documents = cursor.fetchall()

        return [
            {
                "case_document_id": row[0],
                "notice_id": row[1],
                "document_role": row[2],
                "created_at": row[3],
                "file_name": row[4],
                "notice_type": row[5],
                "issuing_authority": row[6],
                "notice_date": row[7]
            }
            for row in documents
        ]

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 8. REMOVE DOCUMENT FROM CASE (OWNER ONLY)
# ============================================================

@router.delete("/{case_id}/documents/{notice_id}")
def remove_notice_from_case(
    case_id: int,
    notice_id: int,
    current_user: dict = Depends(get_current_user)
):
    """
    Remove a linked document from a case.
    Verifies case ownership.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Verify case ownership
        cursor.execute(
            "SELECT user_id FROM legal_cases WHERE id = %s;",
            (case_id,)
        )
        case_row = cursor.fetchone()

        if not case_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Legal case not found"
            )

        if case_row[0] != current_user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to modify this case."
            )

        cursor.execute(
            """
            DELETE FROM case_documents
            WHERE case_id = %s AND notice_id = %s
            RETURNING id;
            """,
            (case_id, notice_id)
        )

        deleted = cursor.fetchone()
        connection.commit()

        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document is not linked to this case."
            )

        return {
            "message": "Document removed from case successfully",
            "case_id": case_id,
            "notice_id": notice_id
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

    finally:
        cursor.close()
        connection.close()
