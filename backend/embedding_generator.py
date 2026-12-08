
from sentence_transformers import SentenceTransformer
from pgvector.psycopg2 import register_vector

from backend.database import get_db_connection


# Load the embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

print("Loading embedding model...")
model = SentenceTransformer(MODEL_NAME)
print("Embedding model loaded successfully.")


def generate_embeddings():
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Register pgvector support for PostgreSQL
        register_vector(connection)

        # Fetch chunks that do not have embeddings
        cursor.execute("""
            SELECT id, chunk_text
            FROM document_chunks
            WHERE embedding IS NULL
            ORDER BY id;
        """)

        chunks = cursor.fetchall()

        if not chunks:
            print("All document chunks already have embeddings.")
            return

        print(f"Found {len(chunks)} chunks without embeddings.")

        batch_size = 32
        total_processed = 0

        for start in range(0, len(chunks), batch_size):
            batch = chunks[start:start + batch_size]

            texts = [row[1] for row in batch]
            chunk_ids = [row[0] for row in batch]

            # Generate embeddings
            embeddings = model.encode(
                texts,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False
            )

            # Store embeddings in PostgreSQL
            for chunk_id, embedding in zip(chunk_ids, embeddings):
                cursor.execute(
                    """
                    UPDATE document_chunks
                    SET embedding = %s
                    WHERE id = %s;
                    """,
                    (embedding, chunk_id)
                )

            connection.commit()

            total_processed += len(batch)
            print(f"Processed {total_processed}/{len(chunks)} chunks.")

        print("Embedding generation completed successfully.")

    except Exception as error:
        connection.rollback()
        print("Error generating embeddings:", error)
        raise

    finally:
        cursor.close()
        connection.close()


if __name__ == "__main__":
    generate_embeddings()

