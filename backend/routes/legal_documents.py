import hashlib
import uuid
from datetime import date
from pathlib import Path
from functools import lru_cache

import numpy as np

from fastapi import (
    APIRouter,
    File,
    UploadFile,
    HTTPException,
    Form,
    Depends
)

from psycopg2.extras import execute_values
from pgvector.psycopg2 import register_vector
from sentence_transformers import SentenceTransformer

from backend.auth import get_current_admin_user
from backend.database import get_db_connection
from backend.document_processor import (
    extract_pages_from_pdf,
    create_page_aware_chunks
)


router = APIRouter(
    prefix="/legal-documents",
    tags=["Legal Documents"]
)


DOCUMENT_DIR = Path("documents")
DOCUMENT_DIR.mkdir(exist_ok=True)

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

EMBEDDING_DIMENSIONS = 384
EMBEDDING_BATCH_SIZE = 32
MAX_FILE_SIZE = 20 * 1024 * 1024

SUPPORTED_DOMAINS = {
    "Forest Rights",
    "Motor Vehicles",
    "Consumer Protection",
    "Insurance",
    "Labour and Employment",
    "Property and Land",
    "Cybercrime and IT",
    "Government Schemes and Notices"
}


# --------------------------------------------------
# EMBEDDING MODEL
# --------------------------------------------------

@lru_cache(maxsize=1)
def get_embedding_model():
    print("Loading JANTA-AI embedding model...")

    model = SentenceTransformer(MODEL_NAME)

    print("Embedding model loaded successfully.")

    return model


def generate_embeddings(texts):
    """
    Generate normalized 384-dimensional embeddings
    in batches.
    """

    model = get_embedding_model()

    all_embeddings = []

    for start in range(0, len(texts), EMBEDDING_BATCH_SIZE):

        batch = texts[
            start:start + EMBEDDING_BATCH_SIZE
        ]

        embeddings = model.encode(
            batch,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False
        )

        all_embeddings.extend(embeddings.tolist())

    if any(
        len(embedding) != EMBEDDING_DIMENSIONS
        for embedding in all_embeddings
    ):
        raise ValueError(
            "Generated embedding dimension does not match 384."
        )

    return all_embeddings


# --------------------------------------------------
# GET ALL LEGAL DOCUMENTS
# --------------------------------------------------

@router.get("/")
def get_legal_documents():

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                id,
                title,
                source,
                issuing_authority,
                document_type,
                category,
                language,
                document_date,
                source_url,
                file_path,
                created_at,
                domain,
                sub_domain,
                effective_from,
                effective_to,
                version_date,
                document_status,
                last_verified_at
            FROM legal_documents
            ORDER BY id;
        """)

        documents = cursor.fetchall()

        return {
            "legal_documents": [
                {
                    "id": row[0],
                    "title": row[1],
                    "source": row[2],
                    "issuing_authority": row[3],
                    "document_type": row[4],
                    "category": row[5],
                    "language": row[6],
                    "document_date": row[7],
                    "source_url": row[8],
                    "file_path": row[9],
                    "created_at": row[10],
                    "domain": row[11],
                    "sub_domain": row[12],
                    "effective_from": row[13],
                    "effective_to": row[14],
                    "version_date": row[15],
                    "document_status": row[16],
                    "last_verified_at": row[17]
                }
                for row in documents
            ]
        }

    finally:
        cursor.close()
        connection.close()


# --------------------------------------------------
# CREATE DOCUMENT METADATA WITHOUT UPLOADING A PDF
# --------------------------------------------------

@router.post("/")
def create_legal_document(
    title: str,
    source: str,
    issuing_authority: str | None = None,
    document_type: str | None = None,
    category: str | None = None,
    language: str = "English",
    document_date: date | None = None,
    source_url: str | None = None,
    file_path: str | None = None,
    domain: str | None = None,
    sub_domain: str | None = None,
    current_user: dict = Depends(get_current_admin_user)
):

    if domain and domain not in SUPPORTED_DOMAINS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported legal domain."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO legal_documents
            (
                title,
                source,
                issuing_authority,
                document_type,
                category,
                language,
                document_date,
                source_url,
                file_path,
                domain,
                sub_domain
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, title, source, language, domain;
        """, (
            title,
            source,
            issuing_authority,
            document_type,
            category,
            language,
            document_date,
            source_url,
            file_path,
            domain,
            sub_domain
        ))

        new_document = cursor.fetchone()

        connection.commit()

        return {
            "message": "Legal document created successfully",
            "legal_document": {
                "id": new_document[0],
                "title": new_document[1],
                "source": new_document[2],
                "language": new_document[3],
                "domain": new_document[4]
            }
        }

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


# --------------------------------------------------
# UPLOAD AND PROCESS LEGAL DOCUMENT
# --------------------------------------------------

@router.post("/upload")
async def upload_legal_document(

    title: str = Form(...),
    source: str = Form(...),

    domain: str = Form(...),
    sub_domain: str | None = Form(None),

    issuing_authority: str | None = Form(None),
    document_type: str | None = Form(None),
    category: str | None = Form(None),

    language: str = Form("English"),

    document_date: date | None = Form(None),
    effective_from: date | None = Form(None),
    effective_to: date | None = Form(None),
    version_date: date | None = Form(None),

    source_url: str | None = Form(None),

    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_admin_user)
):

    saved_file_path = None

    # ----------------------------------------------
    # 1. VALIDATE DOMAIN
    # ----------------------------------------------

    if domain not in SUPPORTED_DOMAINS:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Unsupported legal domain.",
                "supported_domains": sorted(SUPPORTED_DOMAINS)
            }
        )

    # ----------------------------------------------
    # 2. VALIDATE PDF
    # ----------------------------------------------

    if not file.filename or Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed."
        )

    file_content = await file.read(MAX_FILE_SIZE + 1)

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty."
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="PDF size exceeds the 20 MB upload limit."
        )

    # Use a unique filename to avoid overwriting existing documents.
    safe_filename = f"{uuid.uuid4().hex}.pdf"

    saved_file_path = DOCUMENT_DIR / safe_filename

    try:

        # ------------------------------------------
        # 3. SAVE PDF
        # ------------------------------------------

        with open(saved_file_path, "wb") as buffer:
            buffer.write(file_content)

        # ------------------------------------------
        # 4. EXTRACT PAGE-WISE TEXT
        # ------------------------------------------

        pages = extract_pages_from_pdf(
            str(saved_file_path)
        )

        extracted_text = "\n".join(
            page["text"]
            for page in pages
            if page["text"]
        ).strip()

        if not extracted_text:
            raise HTTPException(
                status_code=400,
                detail="No text could be extracted from this PDF."
            )

        # ------------------------------------------
        # 5. CREATE PAGE-AWARE CHUNKS
        # ------------------------------------------

        chunks = create_page_aware_chunks(
            pages,
            chunk_size=1000,
            overlap=200
        )

        if not chunks:
            raise HTTPException(
                status_code=400,
                detail="No usable document chunks were created."
            )

        # ------------------------------------------
        # 6. GENERATE EMBEDDINGS
        # ------------------------------------------

        chunk_texts = [
            chunk["chunk_text"]
            for chunk in chunks
        ]

        embeddings = generate_embeddings(chunk_texts)

        # ------------------------------------------
        # 7. STORE DOCUMENT AND CHUNKS
        # ------------------------------------------

        connection = get_db_connection()
        cursor = connection.cursor()

        try:

            register_vector(connection)

            cursor.execute("""
                INSERT INTO legal_documents
                (
                    title,
                    source,
                    issuing_authority,
                    document_type,
                    category,
                    language,
                    document_date,
                    source_url,
                    file_path,
                    domain,
                    sub_domain,
                    effective_from,
                    effective_to,
                    version_date
                )
                VALUES (
                    %s, %s, %s, %s, %s, %s, %s,
                    %s, %s, %s, %s, %s, %s, %s
                )
                RETURNING id;
            """, (
                title,
                source,
                issuing_authority,
                document_type,
                category,
                language,
                document_date,
                source_url,
                str(saved_file_path),
                domain,
                sub_domain,
                effective_from,
                effective_to,
                version_date
            ))

            document_id = cursor.fetchone()[0]

            chunk_data = []

            for chunk, embedding in zip(chunks, embeddings):

                chunk_data.append((
                    document_id,
                    chunk["chunk_text"],
                    chunk["chunk_index"],
                    embedding,
                    chunk["page_number"],
                    chunk["section_number"],
                    chunk["subsection_number"]
                ))

            execute_values(
                cursor,
                """
                INSERT INTO document_chunks
                (
                    document_id,
                    chunk_text,
                    chunk_index,
                    embedding,
                    page_number,
                    section_number,
                    subsection_number
                )
                VALUES %s
                """,
                chunk_data,
                page_size=100
            )

            connection.commit()

        except Exception:
            connection.rollback()
            raise

        finally:
            cursor.close()
            connection.close()

        # ------------------------------------------
        # 8. RETURN RESULT
        # ------------------------------------------

        return {
            "message": "Legal document uploaded, embedded and stored successfully.",

            "legal_document": {
                "id": document_id,
                "title": title,
                "source": source,
                "domain": domain,
                "sub_domain": sub_domain,
                "language": language,
                "file_path": str(saved_file_path),
                "extracted_text_length": len(extracted_text),
                "page_count": len(pages),
                "chunk_count": len(chunks),
                "embedding_dimensions": EMBEDDING_DIMENSIONS,
                "extracted_text_preview": extracted_text[:500]
            }
        }

    except HTTPException:
        if saved_file_path and saved_file_path.exists():
            saved_file_path.unlink()
        raise

    except Exception as error:
        if saved_file_path and saved_file_path.exists():
            saved_file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail=f"Legal document processing failed: {str(error)}"
        )