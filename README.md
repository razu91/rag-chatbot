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

The production setup runs on **AWS EC2 (Ubuntu 24.04)** using Docker Compose. Nginx is the only public entry point; PostgreSQL and the application services communicate over a private Docker network.

### Architecture

```mermaid
flowchart TB
    U[Browser] --> N[Nginx :80]
    N --> F[Next.js frontend]
    N --> A[Laravel PHP-FPM]
    A --> P[(PostgreSQL + pgvector)]
    A --> Q[(Database queue)]
    W[Queue worker] --> Q
    W --> G[Google Gemini]
    A --> G
    S[Laravel scheduler] --> P
    B[Backup script] --> P
    B --> D[Private uploaded files]
    B -->|IAM role| O[(Private S3 bucket)]
```

### Deployment files

| File | Responsibility |
|---|---|
| `compose.production.yaml` | Defines PostgreSQL, Laravel, Next.js, Nginx, queue worker, scheduler, private network, and persistent volumes |
| `deployment/docker/php/Dockerfile` | Builds the PHP 8.4-FPM image with required extensions and production Composer dependencies |
| `deployment/docker/frontend/Dockerfile` | Builds and runs the production Next.js application |
| `deployment/docker/nginx/default.conf` | Routes frontend, Laravel API, Sanctum, and authentication requests |
| `deployment/aws/ec2-trust-policy.json` | Allows EC2 to assume the backup IAM role |
| `deployment/aws/backup-policy.json` | Defines scoped S3 backup permissions |
| `scripts/backup.sh` | Creates, validates, and uploads database and private-file backups |

The root `compose.yaml` is for local PostgreSQL development; use `compose.production.yaml` on the server.

### 1. Prepare AWS and the EC2 server

Create the following AWS resources:

- **EC2:** Ubuntu 24.04 instance (the deployed project used `ap-southeast-1`).
- **Elastic IP:** stable public address for the application.
- **Security Group:** allow SSH (22) from your trusted IP and HTTP (80)/HTTPS (443) as required. Do not expose PostgreSQL (5432), PHP-FPM (9000), or Next.js (3000).
- **S3 bucket:** private backup destination with Block Public Access and encryption enabled.
- **IAM role:** attach an instance profile to EC2 with permission limited to the required S3 backup bucket/prefix. Do not store AWS access keys on the server.

Connect to the instance, update Ubuntu, and install Docker Engine with the Compose plugin using the [official Docker Ubuntu guide](https://docs.docker.com/engine/install/ubuntu/).

For server hardening, use SSH keys (disable password/root login), configure UFW, enable security updates and Fail2ban, and configure Docker log rotation.

### 2. Configure the application

Clone the repository and create a private production environment file:

```bash
git clone https://github.com/razu91/rag-chatbot.git
cd rag-chatbot
cp .env.example .env.production
nano .env.production
chmod 600 .env.production
```

Configure at least:

- `APP_ENV=production` and `APP_DEBUG=false`
- `APP_URL` with the public application URL
- A unique `APP_KEY`
- PostgreSQL database name, username, and strong password
- `GEMINI_API_KEY` and the selected Gemini model settings
- `SANCTUM_STATEFUL_DOMAINS` and `CORS_ALLOWED_ORIGINS` for the public frontend origin
- Cookie settings appropriate for HTTP or HTTPS

Never commit `.env.production` or expose production credentials.

Validate the Compose configuration:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml config --quiet
```

### 3. Build and start production services

Build the application images and start PostgreSQL:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml build
sudo docker compose --env-file .env.production -f compose.production.yaml up -d postgres
```

Start Laravel and Next.js, then run migrations:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d app frontend
sudo docker compose --env-file .env.production -f compose.production.yaml exec app php artisan migrate --force
```

Start the complete stack and verify service status:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d
sudo docker compose --env-file .env.production -f compose.production.yaml ps
sudo docker compose --env-file .env.production -f compose.production.yaml logs --tail=100 app worker scheduler nginx
```

The **worker** is required for asynchronous document ingestion; the **scheduler** runs Laravel scheduled tasks. Both must remain running.

Test the public website, authentication, document upload and processing, and RAG responses after deployment.

### 4. Configure HTTPS

The initial deployment uses an Elastic IP over HTTP. For HTTPS:

1. Point a domain's DNS A record to the Elastic IP.
2. Configure Nginx and a TLS certificate (for example, Let's Encrypt).
3. Allow port 443 in the AWS Security Group and UFW.
4. Update `APP_URL`, Sanctum, CORS, and cookie settings for the HTTPS domain.
5. Set `SESSION_SECURE_COOKIE=true` and retest authentication.

TLS certificate provisioning and renewal are not included in the current Compose setup and must be configured separately.

### 5. Automated backups to S3

`scripts/backup.sh` backs up the PostgreSQL database and Laravel private uploads. It validates the generated files, creates SHA-256 checksums, uploads them to S3, verifies uploaded object sizes, and applies local retention.

Install AWS CLI v2 and confirm that the EC2 role is available:

```bash
aws sts get-caller-identity
```

Update the bucket and prefix in the backup configuration and matching IAM policy. Run the script manually:

```bash
chmod +x scripts/backup.sh
./scripts/backup.sh
```

The deployed server schedules this script daily at **02:00 Asia/Dhaka** using a systemd service and timer. The timer uses:

```ini
[Timer]
OnCalendar=*-*-* 02:00:00 Asia/Dhaka
Persistent=true
Unit=rag-chatbot-backup.service
```

Enable it with:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rag-chatbot-backup.timer
systemctl list-timers rag-chatbot-backup.timer
```

A successful S3 upload verifies that backup files were uploaded; it does not prove that restoration works. Test database and file restoration separately.

### 6. Deploy future updates

After testing and pushing changes to `main`:

```bash
cd /home/ubuntu/rag-chatbot
git pull origin main
sudo docker compose --env-file .env.production -f compose.production.yaml build
sudo docker compose --env-file .env.production -f compose.production.yaml up -d
sudo docker compose --env-file .env.production -f compose.production.yaml exec app php artisan migrate --force
sudo docker compose --env-file .env.production -f compose.production.yaml restart worker scheduler
sudo docker compose --env-file .env.production -f compose.production.yaml ps
```

Review logs and test the application after each update. If a bind-mounted Nginx configuration file changes, recreate its container to apply the new file:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d --force-recreate nginx
```

### Production checklist

- [ ] EC2 firewall exposes only required public ports; database and internal services remain private.
- [ ] Production secrets are stored only in `.env.production`.
- [ ] Database and uploaded files use persistent Docker volumes.
- [ ] Laravel app, worker, scheduler, and frontend are running.
- [ ] Authentication, uploads, document processing, and RAG responses work.
- [ ] EC2 IAM role can write backups to the private S3 bucket.
- [ ] Daily backup timer is enabled; restore procedure is tested separately.
- [ ] Domain, HTTPS, and secure cookies are configured for a public production deployment.

## License

MIT — see [LICENSE](LICENSE).
