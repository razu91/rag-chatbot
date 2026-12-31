# RAG Chatbot

<p align="center">
  <strong>Ask questions. Get answers grounded in your documents.</strong><br />
  A full-stack Retrieval-Augmented Generation (RAG) application powered by Laravel, Next.js, PostgreSQL, pgvector, and Google Gemini.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PHP-8.4-777BB4?logo=php&logoColor=white" alt="PHP 8.4" />
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL and pgvector" />
  <img src="https://img.shields.io/badge/Google-Gemini-4285F4?logo=google&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" alt="Docker" />
</p>

## Overview

RAG Chatbot lets users upload PDF or TXT documents, then ask natural-language questions about their content. It retrieves relevant passages from the user's knowledge base and supplies that context to Gemini to generate grounded answers with source references.

The project focuses on the engineering behind a practical RAG system: document ingestion, asynchronous processing, tenant isolation, hybrid retrieval, and production deployment.

## Application preview

The interface is built around a simple workflow: introduce the product, manage a document knowledge base, then ask questions and inspect the retrieved sources.

<p align="center">
  <img src="docs/readme/landing-page.svg" alt="RAG Chatbot landing page preview" width="100%" />
</p>
<p align="center"><em>Landing page — product overview and core capabilities.</em></p>

<p align="center">
  <img src="docs/readme/document-management.svg" alt="Document upload and management preview" width="100%" />
</p>
<p align="center"><em>Document management — upload PDF/TXT files and track processing status.</em></p>

<p align="center">
  <img src="docs/readme/chat-interface.svg" alt="Chat interface with conversation history and source references" width="100%" />
</p>
<p align="center"><em>Chat workspace — conversation history, grounded answers, and source references.</em></p>

## How the RAG pipeline works

### Document ingestion
```mermaid
flowchart LR
    A[PDF / TXT Upload] --> B[Text Extraction]
    B --> C[Chunking]
    C --> D[Gemini Embeddings]
    D --> E[(PostgreSQL + pgvector)]
```

### Question answering
```mermaid
flowchart TD
    A[User Question] --> B[Hybrid Retrieval]
    B --> C[Vector Search]
    B --> D[PostgreSQL Full-Text Search]
    C --> E[Reciprocal Rank Fusion]
    D --> E
    E --> F[Ranked Relevant Chunks]
    F --> G[Gemini]
    G --> H[Answer + Sources]
```

## The retrieval engine: Hybrid Search + RRF

A single retrieval method can miss useful content. RAG Chatbot combines two complementary ranked retrieval systems, then merges their results before sending context to Gemini:

| Vector search | Full-text search |
|---|---|
| Finds semantically similar passages | Finds keyword and text matches |
| Uses Gemini embeddings and pgvector | Uses PostgreSQL `tsvector` and a GIN index |
| Useful when wording differs but meaning is similar | Useful for names, terms, and exact phrases |

Each method returns an independently ranked candidate list. **Reciprocal Rank Fusion (RRF)** combines those lists into one ranking without requiring their raw scores to be directly comparable:

```mermaid
flowchart LR
    Q[User question] --> V[Vector search]
    Q --> F[PostgreSQL full-text search]
    V --> VR[Vector-ranked chunks]
    F --> FR[Keyword-ranked chunks]
    VR --> R[RRF rank fusion]
    FR --> R
    R --> C[Combined top results]
    C --> G[Gemini answer + sources]
```

The fusion score for each document chunk is calculated as:

```
RRF(d) = Σ 1 / (k + rank(d))
```

Here, `d` is a chunk, `rank(d)` is its position in a result list, and `k` is a constant (60 in this implementation). A chunk appearing near the top of both lists receives a stronger combined score. This makes retrieval more robust: semantic matches can recover relevant passages with different wording, while full-text matches preserve exact terms and names. The fused ranking supplies the context used to generate the answer and its source references.

## Features

- PDF and TXT document upload with background ingestion jobs.
- Text extraction, chunking, and Gemini embedding generation.
- Hybrid retrieval: pgvector similarity search + PostgreSQL full-text search.
- Reciprocal Rank Fusion to merge retrieval rankings.
- Gemini-powered answers with source references.
- Tenant-scoped documents, conversations, and retrieval.
- Authentication, conversation history, and document management.
- Docker-based production stack with Nginx, queue worker, and scheduler.
- Automated PostgreSQL and private-file backups to AWS S3.

## Technology

| Area | Stack |
|---|---|
| Backend | PHP 8.4, Laravel 13 |
| Frontend | Next.js 16, React, TypeScript, Tailwind CSS |
| Database & retrieval | PostgreSQL, pgvector, PostgreSQL Full-Text Search |
| AI | Google Gemini (embeddings and generation) |
| Async processing | Laravel database queue |
| Authentication | Laravel Sanctum, Fortify |
| Deployment | Docker Compose, Nginx, AWS EC2, AWS S3 |

## Getting started

### Requirements

- PHP 8.4+
- Composer
- Node.js 24+ and npm
- Docker Engine and Docker Compose
- Google Gemini API key

### 1. Clone and install backend dependencies

```bash
git clone https://github.com/razu91/rag-chatbot.git
cd rag-chatbot
composer install
cp .env.example .env
php artisan key:generate
```

Add your Gemini API key and check the database and model settings in `.env`. Never commit real credentials.

### 2. Start PostgreSQL with pgvector

```bash
docker compose up -d postgres
```

The local Compose service provides the PostgreSQL database. Make sure the database settings in `.env` match `compose.yaml`.

### 3. Migrate and run Laravel

```bash
php artisan migrate
php artisan serve
```

In a separate terminal, start the document-processing worker:

```bash
php artisan queue:work
```

### 4. Run the frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Keep the Laravel server, PostgreSQL container, and queue worker running while using the application. Uploaded documents are processed asynchronously.

## Project structure

```text
rag-chatbot/
├── app/
│   ├── Jobs/             # Background document processing
│   ├── Models/           # Eloquent models
│   └── Services/Rag/     # Retrieval and RAG pipeline
├── database/             # Migrations and seeders
├── deployment/           # Docker, Nginx, and AWS deployment
├── docker/               # PostgreSQL initialization
├── frontend/             # Next.js application
├── routes/               # Laravel API and console routes
├── scripts/              # Operational and backup scripts
├── tests/                # Automated tests
├── compose.yaml          # Local PostgreSQL
└── compose.production.yaml
```

## Tests and quality checks

Backend:

```bash
php artisan test
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
```

## Production deployment

A production Docker Compose configuration is included in `compose.production.yaml`. It runs the application services, PostgreSQL, frontend, queue worker, scheduler, and Nginx. Deployment and AWS backup assets are maintained under `deployment/` and `scripts/`.

## License

MIT — see [LICENSE](LICENSE).
