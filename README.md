# Folio

Ask questions about your own documents and get answers you can check. Folio indexes PDFs, Word files, slides, spreadsheets and web pages, finds the passages most relevant to a question, and streams back an answer that cites them. Each `[n]` in an answer opens the exact passage in a reader view, highlighted on its page.

## Features

- **Accounts.** Email and password or Google sign-in, with member and admin roles. Every document, collection and chat is private to its owner.
- **Chats with follow-ups.** Answers stream in as they are written, and later questions use earlier turns as context. Chats can be renamed, deleted and exported as Markdown.
- **Cited sources.** Every answer lists the passages it used. Clicking a citation opens the passage in the document reader.
- **Collections.** Group documents, upload straight into a collection, and scope a chat to one document, one collection or the whole library.
- **Answer feedback.** Rate answers to track how often they help.
- **Dashboard.** Documents, questions, response time and helpful rate, a 30-day activity chart, most-cited documents and a recent activity feed.
- **Admin overview.** Workspace totals, daily questions and active users, and a users table to change roles or disable accounts.

## How it works

```
upload ─► extract text ─► split into token-sized chunks ─► embed ─► Qdrant
            (per page)       (tiktoken, 500 / 50 overlap)   (MiniLM)    │
                                                                         │
question (+ previous turn) ─► embed ─► top-k chunks in scope ───────────┘
                                            │
                                            ▼
          numbered passages + recent chat + question ─► gpt-oss-120b (Groq) ─► streamed answer with [n] citations
```

PostgreSQL stores users, documents, chunks, collections, chats and the activity log. Qdrant stores one vector per chunk, with the document id as a payload index, so a search only sees the documents the chat is scoped to.

## Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 19, React Router, Tailwind CSS 4, Vite |
| API       | Flask 3, SQLAlchemy 2, Flask-Migrate, server-sent events |
| Auth      | Signed HTTP-only session cookie, CSRF double-submit token, Google Identity Services |
| Retrieval | sentence-transformers (`all-MiniLM-L6-v2`), Qdrant (server or embedded) |
| Answers   | Groq, `openai/gpt-oss-120b` (any Groq chat model via `GROQ_MODEL`) |
| Storage   | PostgreSQL 16 |

## Run locally (no Docker)

Requires Python 3.12, Node 20 and PostgreSQL. Qdrant runs embedded inside the API process, so there is nothing else to install.

```bash
# Database (once)
createdb -U postgres ragdb

# API
cd backend
python -m venv venv && venv/Scripts/activate   # macOS/Linux: source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                           # then set SECRET_KEY and GROQ_API_KEY
flask --app run db upgrade
python run.py                                  # loads the embedding model in the background

# Web app, in a second terminal
cd frontend
npm install
npm run dev                                    # http://localhost:5173
```

The first account you register becomes the admin. To promote someone later: `flask --app run make-admin someone@example.com`.

The embedding model loads in the background when the API starts (about a minute, longer on a slow machine), so the first upload or question doesn't have to wait for it. On the very first run it is also downloaded; after that it is loaded from disk.

## Run with Docker

```bash
echo "GROQ_API_KEY=your-key" > .env
docker compose up --build
```

Open http://localhost:8080. This runs PostgreSQL and a Qdrant server in containers.

## Google sign-in (optional)

Create an OAuth client of type "Web application" in Google Cloud Console, add `http://localhost:5173` as an authorised JavaScript origin, and set `GOOGLE_CLIENT_ID` in `backend/.env`. The Google button only appears when it is set.

## Tests

```bash
cd backend && pytest
```

The tests swap the embedding model, vector store, LLM and Google verifier for in-memory fakes, so they need no external services.

## API

All routes are under `/api`. Apart from `health`, `config` and the sign-in routes, they need a session. Requests that change data must send the `csrf_token` cookie's value in an `X-CSRF-Token` header.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/register`, `/auth/login`, `/auth/google` | Sign up or sign in |
| `POST` | `/auth/logout` | Sign out |
| `GET` `PATCH` | `/auth/me` | Current user; update name |
| `POST` | `/auth/password` | Set or change password |
| `GET` | `/documents?collection=<id\|none>&q=` | List your documents |
| `POST` | `/documents` | Upload (`multipart/form-data`: `file`, optional `collection_id`) |
| `GET` | `/documents/:id` | A document and its passages |
| `PATCH` | `/documents/:id` | Move to a collection: `{ "collection_id": "..." }` |
| `DELETE` | `/documents/:id` | Delete a document and its vectors |
| `GET` `POST` | `/collections` | List or create collections |
| `PATCH` `DELETE` | `/collections/:id` | Rename or delete (documents become unfiled) |
| `GET` `POST` | `/conversations` | List chats, or start one: `{ "document_id" \| "collection_id" }` |
| `GET` `PATCH` `DELETE` | `/conversations/:id` | A chat with its messages; rename; delete |
| `POST` | `/conversations/:id/messages` | Ask; responds with `text/event-stream` (`sources`, `token`, `done`, `error`) |
| `PUT` | `/conversations/:id/messages/:mid/feedback` | Rate an answer: `{ "value": 1 \| -1 \| 0 }` |
| `GET` | `/dashboard` | Personal stats and activity |
| `GET` | `/admin/overview` | Workspace stats and users (admin) |
| `PATCH` | `/admin/users/:id` | Change `role` or `is_active` (admin) |
| `GET` | `/config` | Supported file types, upload limit, Google client id |
| `GET` | `/health` | Health check |

Errors are returned as `{ "error": "message" }` with an appropriate status code.

## Project layout

```
backend/
  app/
    api/            HTTP routes only: parse the request, call a service, return JSON
    services/
      extraction.py   one extractor class per file format, chosen by a registry
      chunking.py     token-based splitting that keeps page numbers
      embeddings.py   embedding model behind an Embedder interface
      vector_store.py Qdrant behind a VectorStore interface
      llm.py          prompt and streaming Groq client behind an AnswerGenerator interface
      ingestion.py    upload → chunks → vectors, and deletion
      chat.py         scoped retrieval → streamed answer → stored message
      auth.py         accounts, passwords and Google sign-in
      dashboard.py    personal and admin statistics
      activity.py     activity log
    security.py     session, CSRF and role checks
    container.py    the one place that picks concrete implementations
    errors.py       typed errors and JSON error handlers
    models.py
  migrations/
  tests/
frontend/src/
  api/              one module per resource
  components/       auth/, chat/, library/, dashboard/, charts/, layout/ and shared pieces
  context/          signed-in user
  hooks/            data loading, uploads, theme
  lib/              formatting, answer parsing, export
  pages/
```

## Configuration

Set in `backend/.env` (see `.env.example`):

| Variable | Default |
|----------|---------|
| `SECRET_KEY` | signs session cookies; set a long random value |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/ragdb` |
| `QDRANT_PATH` | unset; when set, Qdrant runs embedded and stores vectors in this folder |
| `QDRANT_URL` | `http://localhost:6333`, used when `QDRANT_PATH` is unset |
| `GROQ_API_KEY` | required to answer questions |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `GOOGLE_CLIENT_ID` | unset; enables Google sign-in |
| `SESSION_DAYS` | `7` |
| `SESSION_COOKIE_SECURE` | unset; set to `1` behind HTTPS |
| `EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` |
| `CHUNK_SIZE_TOKENS` / `CHUNK_OVERLAP_TOKENS` | `500` / `50` |
| `RETRIEVAL_TOP_K` | `5` |
| `MAX_UPLOAD_MB` | `50` |
| `CORS_ORIGINS` | `http://localhost:5173` |

Changing `EMBEDDING_MODEL` to one with a different vector size needs a new `QDRANT_COLLECTION`.

## License

MIT
