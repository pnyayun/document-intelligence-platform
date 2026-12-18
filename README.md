# Folio

Ask questions about your own documents and get answers you can check. Folio indexes PDFs, Word files, slides, spreadsheets and web pages, retrieves the passages most relevant to a question, and writes an answer that cites them. Each `[n]` in an answer opens the exact passage, with its document and page.

## How it works

```
upload ─► extract text ─► split into token-sized chunks ─► embed ─► Qdrant
            (per page)       (tiktoken, 500 / 50 overlap)   (MiniLM)    │
                                                                         │
question ─► embed ─► top-k similar chunks ──────────────────────────────┘
                          │
                          ▼
               numbered passages + question ─► Llama 3.3 (Groq) ─► answer with [n] citations
```

PostgreSQL stores documents, chunks and question history. Qdrant stores one vector per chunk, with the document id as a payload index so searches can be limited to a single document.

## Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 19, React Router, Tailwind CSS 4, Vite |
| API       | Flask 3, SQLAlchemy 2, Flask-Migrate |
| Retrieval | sentence-transformers (`all-MiniLM-L6-v2`), Qdrant |
| Answers   | Groq, `llama-3.3-70b-versatile` |
| Storage   | PostgreSQL 16 |

## Run with Docker

```bash
echo "GROQ_API_KEY=your-key" > .env
docker compose up --build
```

Open http://localhost:8080. The first upload takes longer while the embedding model downloads.

## Run locally

Requires Python 3.12, Node 20, and PostgreSQL and Qdrant running (`docker compose up db qdrant` starts both).

```bash
# API
cd backend
python -m venv venv && venv/Scripts/activate   # macOS/Linux: source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                           # then set GROQ_API_KEY
flask --app run db upgrade
flask --app run run --debug

# Web app, in a second terminal
cd frontend
npm install
npm run dev                                    # http://localhost:5173
```

## Tests

```bash
cd backend && pytest
```

The API tests swap the embedding model, vector store and LLM for in-memory fakes, so they need no external services.

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/documents` | List documents |
| `POST` | `/api/documents` | Upload a file (`multipart/form-data`, field `file`) |
| `GET` | `/api/documents/:id` | A document and its chunks |
| `DELETE` | `/api/documents/:id` | Delete a document and its vectors |
| `POST` | `/api/queries` | Ask: `{ "question": "...", "document_id": null }` |
| `GET` | `/api/queries` | Question history |
| `DELETE` | `/api/queries/:id` | Delete a history entry |
| `GET` | `/api/config` | Supported file types and upload limit |
| `GET` | `/api/health` | Health check |

Errors are returned as `{ "error": "message" }` with an appropriate status code.

## Project layout

```
backend/
  app/
    api/            HTTP routes only: parse the request, call a service, return JSON
    services/
      extraction.py         one extractor class per file format, chosen by a registry
      chunking.py           token-based splitting that keeps page numbers
      embeddings.py         embedding model behind an Embedder interface
      vector_store.py       Qdrant behind a VectorStore interface
      llm.py                prompt and Groq client behind an AnswerGenerator interface
      ingestion.py          upload → chunks → vectors, and deletion
      question_answering.py retrieval → answer → history
    container.py    the one place that picks concrete implementations
    errors.py       typed errors and JSON error handlers
    models.py
  migrations/
  tests/
frontend/src/
  api/              one module per resource
  components/       ask/, library/, history/ and shared pieces
  hooks/            data loading, upload queue, theme
  lib/              formatting and answer parsing
  pages/
```

## Configuration

Set in `backend/.env` (see `.env.example`):

| Variable | Default |
|----------|---------|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/ragdb` |
| `QDRANT_URL` | `http://localhost:6333` |
| `GROQ_API_KEY` | required to answer questions |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` |
| `EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` |
| `CHUNK_SIZE_TOKENS` / `CHUNK_OVERLAP_TOKENS` | `500` / `50` |
| `RETRIEVAL_TOP_K` | `5` |
| `MAX_UPLOAD_MB` | `50` |
| `CORS_ORIGINS` | `http://localhost:5173` |

Changing `EMBEDDING_MODEL` to one with a different vector size needs a new `QDRANT_COLLECTION`.

## License

MIT
