import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


def _int_env(name: str, default: int) -> int:
    return int(os.getenv(name, default))


def _list_env(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key")

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/ragdb"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    MAX_UPLOAD_MB = _int_env("MAX_UPLOAD_MB", 50)
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024
    CORS_ORIGINS = _list_env("CORS_ORIGINS", "http://localhost:5173")

    QDRANT_URL = os.getenv("QDRANT_URL", "http://localhost:6333")
    QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "documents")
    # Set to a folder to run Qdrant embedded instead of connecting to QDRANT_URL.
    QDRANT_PATH = os.getenv("QDRANT_PATH") or None

    EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    CHUNK_SIZE_TOKENS = _int_env("CHUNK_SIZE_TOKENS", 500)
    CHUNK_OVERLAP_TOKENS = _int_env("CHUNK_OVERLAP_TOKENS", 50)
    RETRIEVAL_TOP_K = _int_env("RETRIEVAL_TOP_K", 5)

    GROQ_API_KEY = os.getenv("GROQ_API_KEY")
    GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    LLM_MAX_TOKENS = _int_env("LLM_MAX_TOKENS", 2048)
    CHAT_HISTORY_MESSAGES = _int_env("CHAT_HISTORY_MESSAGES", 6)

    # Sessions are signed HttpOnly cookies, so scripts can't read them. Requests
    # that change data must also echo the csrf_token cookie in an X-CSRF-Token header.
    SESSION_COOKIE_NAME = "folio_session"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE") == "1"
    PERMANENT_SESSION_LIFETIME = timedelta(days=_int_env("SESSION_DAYS", 7))

    # Optional. When set, the sign-in page shows "Continue with Google".
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID") or None


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    CORS_ORIGINS = ["http://localhost:5173"]
    SECRET_KEY = "test-secret-key"
    GOOGLE_CLIENT_ID = "test-client-id"
