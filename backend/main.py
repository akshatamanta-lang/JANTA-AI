from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import get_db_connection
from backend.routes.users import router as users_router
from backend.routes.legal_documents import router as legal_documents_router
from backend.routes.notices import router as notices_router
from backend.routes.qa import router as qa_router
from backend.routes.cases import router as cases_router

app = FastAPI(
    title="JANTA-AI",
    description="Voice-Driven Multilingual AI Platform for Government Legal Notice Understanding",
    version="1.0.0"
)

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


app.include_router(users_router)
app.include_router(legal_documents_router)
app.include_router(notices_router)
app.include_router(qa_router)
app.include_router(cases_router)

@app.get("/")
def home():
    return {
        "message": "Welcome to JANTA-AI",
        "status": "Backend is running"
    }


@app.get("/db-test")
def database_test():
    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("SELECT current_database();")
    database_name = cursor.fetchone()[0]

    cursor.close()
    connection.close()

    return {
        "message": "Database connection successful",
        "database": database_name
    }