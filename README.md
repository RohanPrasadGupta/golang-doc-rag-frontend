# Document RAG Frontend

React frontend for a document-based RAG (Retrieval-Augmented Generation) system. Upload PDFs, manage your knowledge base, and ask questions scoped to a single document or across all documents.

This app talks to a Go backend API (default: `http://localhost:8080`).

## Tech stack

- **React 19** + **TypeScript**
- **Vite 7** (dev server & build)
- **Tailwind CSS 4**
- **react-markdown** (rendered answers)

## What is implemented

| Feature | Description |
| --- | --- |
| **PDF upload** | Drag-and-drop or file picker; PDF-only validation; upload progress and success/error feedback |
| **Document list** | Lists uploaded documents with filename, chunk count, and created time |
| **Document selection** | Scope Q&A to one document, or search across all documents |
| **Delete document** | Confirmation dialog before permanently removing a document |
| **Ask questions** | Conversation-style Q&A with Enter to submit / Shift+Enter for new line |
| **Markdown answers** | Answers rendered with headings, lists, code blocks, etc. |
| **Error handling** | API and validation errors surfaced in the UI |
| **Loading states** | Spinners for document load, upload, ask, and delete |

### Backend API used

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/documents` | List documents |
| `POST` | `/documents` | Upload a PDF (`multipart/form-data`, field: `file`) |
| `DELETE` | `/documents` | Delete a document (`{ id, s3_path }`) |
| `POST` | `/ask` | Ask a question (`{ question, document_id? }`) |

## Prerequisites

- **Node.js** 20+ (recommended)
- **npm** (comes with Node)
- A running **Go RAG backend** that exposes the endpoints above (default port `8080`)

## Environment variables

Copy the example file and adjust if needed:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:8080` | Base URL of the Go backend API |

Example `.env`:

```env
VITE_API_BASE_URL=http://localhost:8080
```

> Vite only exposes variables prefixed with `VITE_` to the client. Restart the dev server after changing `.env`.

## Getting started

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:5173)
npm run dev
```

Make sure the backend is running and reachable at `VITE_API_BASE_URL` before using the UI.

### Other scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check and build production assets to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Folder structure

```
golang-doc-rag-frontend/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── AnswerCard.tsx    # Q&A card with markdown answer
│   │   ├── AskPanel.tsx      # Question input + conversation thread
│   │   ├── DocumentList.tsx  # Document list, selection, delete dialog
│   │   └── UploadZone.tsx    # PDF drag-and-drop / browse upload
│   ├── api.ts                # Fetch helpers for backend endpoints
│   ├── App.tsx               # Root layout & app state
│   ├── config.ts             # API base URL from env
│   ├── index.css             # Tailwind theme & prose styles
│   ├── main.tsx              # React entry point
│   ├── types.ts              # Shared TypeScript types
│   └── vite-env.d.ts         # Vite client type refs
├── .env.example              # Example environment variables
├── index.html
├── package.json
├── vite.config.ts
└── tsconfig*.json
```

## UI layout

- **Left sidebar** — upload zone + document list (select / delete)
- **Main panel** — ask questions and view the conversation history

Selecting a document scopes the next question to that file; choosing **All documents** searches the full knowledge base.
