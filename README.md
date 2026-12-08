# JANTA-AI
## Intelligent Multilingual Legal Notice Assistant Using AI and RAG

JANTA-AI is an AI-powered legal assistance application designed to help citizens understand legal notices and access relevant legal information through a simple multilingual interface.

The application combines Retrieval-Augmented Generation (RAG), semantic search, hybrid retrieval, and large language models to generate context-aware responses grounded in a legal knowledge base.

## Key Features

- **Legal Notice Explanation:** Upload legal notices and receive simplified explanations.
- **Multilingual Support:** English and Kannada priority, with Hindi support.
- **Legal Question Answering:** Ask questions about legal provisions and retrieve relevant information.
- **Retrieval-Augmented Generation:** Generates responses using retrieved legal documents.
- **Hybrid Retrieval:** Combines semantic and keyword-based retrieval.
- **Case Management:** Organize case-related documents and questions.
- **Voice Assistance:** Speech input and text-to-speech support.
- **User Authentication:** Secure authentication and user-specific data access.
- **Document Management:** Upload and manage legal knowledge-base documents.

## Technology Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- React Query
- i18next

### Backend
- Python
- FastAPI
- Pydantic
- PyJWT
- Argon2
- Uvicorn

### AI and Retrieval
- Google Gemini API
- Sentence Transformers
- all-MiniLM-L6-v2
- Retrieval-Augmented Generation (RAG)
- Hybrid semantic and keyword retrieval

### Database
- PostgreSQL
- pgvector
- Psycopg2

## Project Structure

```text
JANTA-AI/
├── backend/
│   ├── routes/
│   │   ├── cases.py
│   │   ├── legal_documents.py
│   │   ├── notices.py
│   │   ├── qa.py
│   │   └── users.py
│   ├── auth.py
│   ├── database.py
│   ├── document_processor.py
│   ├── embedding_generator.py
│   ├── llm_service.py
│   ├── main.py
│   ├── rag_engine.py
│   ├── rate_limiter.py
│   └── semantic_search.py
├── frontend/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Prerequisites

Install the following:

- Python 3.11 or later
- Node.js and npm
- PostgreSQL with the pgvector extension
- Google Gemini API key

## Installation and Setup

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd JANTA-AI
```

### 2. Create a Python Virtual Environment

```bash
python -m venv .venv
```

Activate it on Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install Backend Dependencies

From the project root:

```bash
pip install -r requirements.txt
```

### 4. Configure Backend Environment Variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Update `.env` with your PostgreSQL credentials, Gemini API key, and a secure JWT secret.

### 5. Configure PostgreSQL

Create a PostgreSQL database named:

```sql
janta_ai_antigravity
```

Ensure that the pgvector extension is installed and enabled in the database:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

The database schema and legal knowledge-base documents must be initialized separately. They are not included in this repository.

### 6. Run the Backend

From the project root:

```bash
uvicorn backend.main:app --reload --port 8000
```

Backend API:

`http://localhost:8000`

API documentation:

`http://localhost:8000/docs`

### 7. Configure the Frontend

Open another terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
```

### 8. Run the Frontend

```bash
npm run dev
```

Frontend:

`http://localhost:5173`

## Environment Variables

### Backend

| Variable | Description |
|---|---|
| DB_HOST | PostgreSQL server host |
| DB_PORT | PostgreSQL server port |
| DB_NAME | Database name |
| DB_USER | PostgreSQL username |
| DB_PASSWORD | PostgreSQL password |
| GEMINI_API_KEY | Google Gemini API key |
| JWT_SECRET_KEY | Secret used for JWT authentication |
| JWT_ALGORITHM | JWT signing algorithm |
| ACCESS_TOKEN_EXPIRE_MINUTES | Authentication token expiry |

### Frontend

| Variable | Description |
|---|---|
| VITE_API_BASE_URL | Backend API base URL |

## Important Notes

- Never commit environment files containing credentials.
- Database backups, uploaded documents, and local knowledge-base data are not included.
- Users must configure their own PostgreSQL database and authorized legal source documents.
- The legal knowledge base and database schema require separate initialization.
- AI-generated explanations are intended to support legal understanding and are not a substitute for professional legal advice.
- Gemini API access requires a valid API key.
- The sentence-transformer model may be downloaded when the application first initializes its embedding component.

## Project Information

Developed as an MCA major project at Dayananda Sagar Academy of Technology and Management (DSATM), affiliated with Visvesvaraya Technological University (VTU).

## License

No open-source license has been assigned yet. All rights are reserved by the project authors unless a license is added.
