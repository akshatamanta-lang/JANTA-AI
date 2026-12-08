import os
from pathlib import Path
import psycopg2
from dotenv import load_dotenv

# Resolve project root directory relative to this file
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"

# Load environment variables from the project root .env
if ENV_FILE.exists():
    load_dotenv(dotenv_path=ENV_FILE, override=True)

EXPECTED_DB_NAME = "janta_ai_antigravity"


def get_db_connection():
    """
    Establish and return a connection to the PostgreSQL database.
    Exclusively connects to the duplicate project database: janta_ai_antigravity.
    """
    db_host = os.getenv("DB_HOST")
    db_port = os.getenv("DB_PORT")
    db_name = os.getenv("DB_NAME")
    db_user = os.getenv("DB_USER")
    db_password = os.getenv("DB_PASSWORD")

    missing_vars = []
    if not db_host:
        missing_vars.append("DB_HOST")
    if not db_port:
        missing_vars.append("DB_PORT")
    if not db_name:
        missing_vars.append("DB_NAME")
    if not db_user:
        missing_vars.append("DB_USER")
    if not db_password:
        missing_vars.append("DB_PASSWORD")

    if missing_vars:
        raise ValueError(
            f"Database configuration error: missing required environment variable(s): "
            f"{', '.join(missing_vars)} in {ENV_FILE}"
        )

    # Strictly enforce that the database name is janta_ai_antigravity
    if db_name != EXPECTED_DB_NAME:
        raise ValueError(
            f"Database configuration error: expected DB_NAME='{EXPECTED_DB_NAME}', "
            f"but found '{db_name}'. Silent fallback to 'janta_ai' or another database is prohibited."
        )

    try:
        port = int(db_port)
    except (ValueError, TypeError):
        raise ValueError(
            f"Database configuration error: invalid DB_PORT value '{db_port}'. Must be a valid integer."
        )

    connection = psycopg2.connect(
        host=db_host,
        port=port,
        database=db_name,
        user=db_user,
        password=db_password
    )

    return connection
