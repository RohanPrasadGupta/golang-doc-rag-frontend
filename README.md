# Doc Intelligence Frontend

React frontend for **document RAG** and **resume analysis**. Upload PDFs, ask questions over your knowledge base, score resumes against job descriptions, generate cover letters, and build tailored LaTeX resumes with live PDF preview.

Talks to the sibling Go backend ([`golang-doc-rag`](https://github.com/RohanPrasadGupta/golang-doc-rag)) — default API base: `http://localhost:8080`.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript |
| Bundler | Vite 7 |
| Routing | React Router 7 |
| Styling | Tailwind CSS 4 (design tokens) |
| Typography | IBM Plex Sans |
| Accordion | MUI Accordion |
| Icons | lucide-react |
| Markdown | react-markdown (RAG answers) |
| PDF preview | LaTeX-On-HTTP (`latex.ytotech.com`) → blob iframe |

---

## Design system

Theme: **Graphite & Navy** — slate surfaces, deep navy primary (`#1E3A5F`), IBM Plex Sans. Flat panels, light borders, no decorative gradients.

Responsive layout:
- **Desktop (lg+)** — two-pane workspace (library sidebar + main)
- **Mobile / tablet** — Library / Workspace tab switcher (`WorkspaceShell`)
- Compact sticky top nav with Document RAG / Resume Analyzer tabs

Score ring colors:
| Score | Color |
| --- | --- |
| 75–100 | Green |
| 60–74 | Yellow |
| 40–59 | Orange |
| 0–39 | Red |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (Vite / React)                                     │
│  ┌──────────────┐  ┌─────────────────────────────────────┐  │
│  │ Navbar       │  │ Routes                              │  │
│  │  /           │──│ DocumentRagPage                     │  │
│  │  /resume-…   │──│ ResumeAnalyzerPage                  │  │
│  └──────────────┘  └──────────────┬──────────────────────┘  │
│                                   │                         │
│                    src/api.ts  (typed fetch helpers)         │
│                    src/lib/*   (parsers / LaTeX→PDF)         │
└───────────────────────────┬─────────────────────────────────┘
                            │
            VITE_API_BASE_URL (default localhost:8080)
                            │
                            ▼
              ┌──────────────────────────┐
              │  Go backend (Chi)        │
              │  /documents  /ask        │
              │  /resumeAnalysis/*       │
              └──────────────────────────┘

LaTeX PDF compile (browser → external, CORS-enabled):
  POST https://latex.ytotech.com/builds/sync  (override: VITE_LATEX_COMPILE_URL)
```

### App flow (Resume Analyzer)

1. Upload / select a resume → fetch analysis (`getAll` / `get/:id`)
2. Paste a job description (≥ 20 chars) → **Score resume against JD**
3. View color-coded score ring + match / JD report accordions
4. **Once per score session:**
   - Generate a cover letter (letter + eligibility warning)
   - Or open **Update Resume** → pick missing skills / notes → generate LaTeX resume
5. Edit LaTeX → **Update PDF** to recompile → **Download PDF**
6. Re-score with a new/changed JD to unlock generate actions again

---

## What is implemented

### Navigation

| Tab | Route | Purpose |
| --- | --- | --- |
| **Document RAG** | `/` | Upload PDFs and ask questions |
| **Resume Analyzer** | `/resume-analyzer` | Resume upload, JD scoring, cover letter, resume builder |

### Document RAG

| Feature | Description |
| --- | --- |
| PDF upload | Drag-and-drop or picker; PDF-only; max 10 MB; async ingest (poll until ready) |
| Document list | Filename, chunk count, created time |
| Selection | Scope Q&A to one doc, or all |
| Delete | Confirmation; `{ id, s3_path }` |
| Ask | Min 20 characters; Enter submit / Shift+Enter newline |
| Answers | Markdown-rendered conversation thread |

### Resume Analyzer

| Feature | Description |
| --- | --- |
| Resume upload | `.pdf`, `.doc`, `.docx`; max 10 MB; async ingest (poll until ready) |
| Auto-select on upload | New resume becomes selected |
| Single selection | One resume at a time |
| Delete | Confirmation; `{ id, s3_path }` |
| Analysis view | Skills, titles, domains, experience, projects, education, certifications, achievements, timeline, soft skills, action verbs |
| JD scoring | Paste JD → score ring + Resume Match / Job description accordions |
| Cover letter | One-shot per score; copyable letter + eligibility note |
| Update resume | Select missing skills, add skills, notes → generate LaTeX |
| LaTeX editor | Editable source above PDF preview; **Update PDF** recompiles |
| PDF download | Downloads compiled `resume.pdf` |

---

## Prerequisites

- **Node.js** 20+ (recommended)
- **npm**
- Running **Go backend** reachable at `VITE_API_BASE_URL`
- Network access to the LaTeX compile service (for PDF preview / download)

---

## Environment variables

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:8080` | Go backend API base URL |
| `VITE_LATEX_COMPILE_URL` | No | `https://latex.ytotech.com/builds/sync` | LaTeX → PDF compile endpoint |

```env
VITE_API_BASE_URL=http://localhost:8080
# VITE_LATEX_COMPILE_URL=https://latex.ytotech.com/builds/sync
```

> Vite only exposes variables prefixed with `VITE_`. Restart the dev server after changing `.env`.

---

## Getting started

```bash
npm install
npm run dev
```

App: `http://localhost:5173`  
Backend: `http://localhost:8080` (or your `VITE_API_BASE_URL`)

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check and production build → `dist/` |
| `npm run preview` | Preview production build |
| `npm run lint` | ESLint |

---

## Folder structure

```
golang-doc-rag-frontend/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── resume/
│   │   │   ├── JdScorePanel.tsx        # JD textarea, score action, score ring
│   │   │   ├── JdScoreResult.tsx       # Match + JD report accordions
│   │   │   ├── KeywordSection.tsx      # Collapsible tagged keyword group
│   │   │   ├── LatexResumeOutput.tsx   # Editable LaTeX + PDF preview/download
│   │   │   ├── PostScoreActions.tsx    # Cover letter + update-resume actions
│   │   │   ├── ResumeAnalysisView.tsx  # Structured resume analysis UI
│   │   │   ├── ResumeList.tsx          # Sidebar resume library
│   │   │   └── ScoreRing.tsx           # Color-coded match score ring
│   │   ├── AnswerCard.tsx
│   │   ├── AskPanel.tsx
│   │   ├── DocumentList.tsx
│   │   ├── Navbar.tsx
│   │   ├── SectionAccordion.tsx
│   │   ├── UploadZone.tsx
│   │   └── WorkspaceShell.tsx          # Responsive library / workspace shell
│   ├── lib/
│   │   ├── coverLetter.ts              # Parse CoverLetter + warning payload
│   │   ├── jdScore.ts                  # Parse score_jd JDScoring / jdReport
│   │   ├── latexPdf.ts                 # Compile LaTeX → PDF blob + download
│   │   └── resume.ts                   # Normalize resume list / analysis
│   ├── pages/
│   │   ├── DocumentRagPage.tsx
│   │   └── ResumeAnalyzerPage.tsx
│   ├── api.ts                          # All backend HTTP clients
│   ├── App.tsx                         # Routes + shell layout
│   ├── config.ts                       # API_BASE_URL
│   ├── index.css                       # Tailwind theme tokens
│   ├── main.tsx
│   ├── types.ts                        # Shared request/response types
│   └── vite-env.d.ts
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
└── README.md
```

---

## Backend APIs

Base URL = `VITE_API_BASE_URL` (examples use `http://localhost:8080`).

### Health

```http
GET /health
```

```json
{
  "Status": 200,
  "Message": "Server is running!"
}
```

---

### Document RAG

#### List documents

```http
GET /documents
```

```json
{
  "Status": 200,
  "Message": "…",
  "Documents": [
    {
      "id": "uuid",
      "filename": "report.pdf",
      "s3_path": "documents/uuid",
      "chunk_count": 42,
      "created_at": "2026-07-11T10:00:00Z"
    }
  ]
}
```

#### Upload PDF

```http
POST /documents
Content-Type: multipart/form-data

file=<pdf>
```

Accepted immediately (HTTP **202**). Ingest runs in the background. Max file size **10 MB**; upload rate limit **10 req/IP/minute**.

```json
{
  "Status": 202,
  "Message": "…",
  "ID": "uuid",
  "File": "report.pdf"
}
```

Poll `GET /documents` until the returned `ID` appears in `Documents` before treating the upload as ready for `/ask`.

#### Delete document

```http
DELETE /documents
Content-Type: application/json

{ "id": "uuid", "s3_path": "documents/uuid" }
```

#### Ask a question

```http
POST /ask
Content-Type: application/json

{
  "question": "What are the main findings in the report?",
  "document_id": "uuid"
}
```

`document_id` is optional (omit to search across all documents).

```json
{
  "Status": 200,
  "Question": "What are the main findings in the report?",
  "Answer": "…"
}
```

---

### Resume Analyzer

#### List analyses

```http
GET /resumeAnalysis/getAll
```

```json
{
  "Status": 200,
  "Message": "…",
  "Analyses": [
    {
      "id": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
      "filename": "resume.pdf",
      "s3_path": "resumes/…",
      "skills": ["React", "TypeScript", "Node.js"],
      "job_titles": ["Software Developer"],
      "certifications": ["AWS Certified Developer – Associate"]
    }
  ]
}
```

#### Get one analysis

```http
GET /resumeAnalysis/get/{id}
```

```json
{
  "Status": 200,
  "Message": "…",
  "Analysis": {
    "skills": ["React", "TypeScript"],
    "experience_keywords": ["full-stack"],
    "job_titles": ["Software Developer"],
    "project_keywords": ["e-commerce"],
    "education_keywords": ["Computer Science"],
    "certifications": ["AWS Certified Developer – Associate"],
    "domain_keywords": ["web"],
    "soft_skills": ["communication"],
    "action_verbs": ["developed", "implemented"],
    "quantified_achievements": ["reduced load times by 45%"],
    "explicit_years_of_experience": ["2+ years"]
  }
}
```

#### Upload resume

```http
POST /resumeAnalysis/upload
Content-Type: multipart/form-data

file=<pdf|doc|docx>
```

Accepted immediately (HTTP **202**). Analysis runs in the background. Max file size **10 MB**; upload rate limit **10 req/IP/minute**.

```json
{
  "Status": 202,
  "Message": "…",
  "ID": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
  "File": "resume.pdf"
}
```

Poll `GET /resumeAnalysis/get/{id}` until it succeeds before showing analysis or scoring.

#### Delete resume

```http
DELETE /resumeAnalysis/delete
Content-Type: application/json

{
  "id": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
  "s3_path": "resumes/…"
}
```

#### Score resume against JD

```http
POST /resumeAnalysis/score_jd
Content-Type: application/json

{
  "id": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
  "content": "Full job description text…"
}
```

```json
{
  "Status": 200,
  "Message": "…",
  "JDScoring": {
    "overall_score": 82,
    "matched_skills": ["Node.js", "SQL"],
    "missing_skills": ["Java"],
    "matched_requirements": ["Bachelor's degree"],
    "gaps": ["Years of experience slightly below stated range"],
    "summary": "Strong overall match with a few gaps."
  },
  "jdReport": {
    "job_title": "Software Developer",
    "company_name": "Hitachi Digital Services",
    "required_skills": ["Node.js", "Java", "SQL"],
    "summary": "…"
  }
}
```

> `JDScoring` / `jdReport` may arrive as JSON objects **or** JSON strings (optionally fenced). The frontend normalizes both in `src/lib/jdScore.ts`.

#### Generate cover letter

```http
POST /resumeAnalysis/cover_letter
Content-Type: application/json

{
  "id": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
  "job_description": "Full job description text…"
}
```

```json
{
  "Status": 200,
  "Message": "Cover letter generated successfully!",
  "CoverLetter": {
    "cover_letter": "Dear Hiring Manager,\n\n…\n\nBest regards",
    "warning": {
      "has_warning": true,
      "eligibility_risk": "medium",
      "missing_or_weak_requirements": [
        "Explicit years of experience may be below the stated 2–3 years."
      ],
      "reason": "…",
      "recommendation": "…"
    }
  }
}
```

> `CoverLetter` may also be a **JSON string** with the same shape. Parsed in `src/lib/coverLetter.ts`. UI shows the letter plus an eligibility note when warning content is present. Generation is **one-shot per JD score session**.

#### Generate updated resume (LaTeX)

```http
POST /resumeAnalysis/new_resume
Content-Type: application/json

{
  "id": "5205b6a0-eee0-4b8f-9f10-313437ba664d",
  "job_description": "Full job description text…",
  "userUpdates": {
    "selected_missing_skills": ["Java"],
    "additional_skills": ["System design"],
    "additional_information": "Emphasize AWS certification and production uptime."
  }
}
```

```json
{
  "Status": 200,
  "Message": "New resume generated successfully!",
  "ResumeLatexCode": "\\documentclass[10pt,a4paper]{article}\n\\usepackage[margin=0.65in]{geometry}\n…\n\\end{document}"
}
```

Frontend then:
1. Shows an **editable LaTeX** textarea
2. Compiles via `VITE_LATEX_COMPILE_URL` → PDF preview iframe
3. **Update PDF** recompiles after edits
4. **Download PDF** saves `resume.pdf`

Generation is **one-shot per JD score session** (re-score to unlock again).

---

## External: LaTeX → PDF

```http
POST https://latex.ytotech.com/builds/sync
Content-Type: application/json

{
  "compiler": "pdflatex",
  "resources": [
    {
      "main": true,
      "content": "\\documentclass{article}\\begin{document}Hello\\end{document}"
    }
  ]
}
```

Successful response: raw `application/pdf` body (used as a blob URL for preview / download).

---

## Related

- Backend: [`golang-doc-rag`](https://github.com/RohanPrasadGupta/golang-doc-rag)
