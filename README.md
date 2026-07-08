# Document RAG Frontend

A clean, modern single-page app for uploading PDF documents and asking natural-language questions against a Go backend RAG service.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- The Go RAG backend running (default: `http://localhost:8080`)

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Backend URL

By default the app calls `http://localhost:8080`. To point at a different backend, create a `.env` file:

```bash
cp .env.example .env
```

```env
VITE_API_BASE_URL=http://localhost:8080
```

Restart the dev server after changing environment variables.

## CORS

The Vite dev server runs on a different port than the Go backend. If browser requests are blocked, enable CORS on the backend for your frontend origin (e.g. `http://localhost:5173`). Do not disable browser security as a workaround.

## Scripts

| Command         | Description              |
| --------------- | ------------------------ |
| `npm run dev`   | Start development server |
| `npm run build` | Production build         |
| `npm run preview` | Preview production build |

## Features

- Drag-and-drop PDF upload with client-side validation
- Document list with selectable scope (all documents or one PDF)
- Q&A chat with Markdown-rendered answers
- Loading states, error handling, and responsive layout
