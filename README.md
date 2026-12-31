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

This repository includes a production-oriented Docker setup and AWS deployment assets. The deployment described here is the approach used to run this project on an **Ubuntu EC2 instance**, with Docker Compose managing the application and Amazon S3 storing backups.

### Production architecture

```mermaid
flowchart TB
    U[Browser] -->|HTTP :80 / HTTPS :443 when TLS is configured| N[Nginx reverse proxy]
    N -->|Web pages| F[Next.js frontend]
    N -->|API, auth and health routes| A[Laravel PHP-FPM]
    A --> P[(PostgreSQL + pgvector)]
    A --> Q[(Database queue)]
    W[Laravel queue worker] --> Q
    W --> P
    W --> G[Google Gemini API]
    A --> G
    S[Laravel scheduler] --> P
    B[Scheduled backup script] --> P
    B --> D[Private uploaded files]
    B -->|AWS IAM role| O[(Private S3 bucket)]
```

The production Compose stack contains six services:

| Service | Responsibility |
|---|---|
| `nginx` | Public entry point; routes frontend requests to Next.js and API/auth requests to Laravel |
| `frontend` | Runs the production Next.js application |
| `app` | Laravel PHP-FPM application |
| `postgres` | PostgreSQL with the pgvector extension |
| `worker` | Processes queued document-ingestion jobs |
| `scheduler` | Runs Laravel scheduled tasks |

Only Nginx publishes a host port. PostgreSQL, PHP-FPM, the frontend, worker, and scheduler stay on the private Docker network. Named volumes persist PostgreSQL data and Laravel storage across container recreation.

### What the deployment files do

| Path | Purpose |
|---|---|
| `compose.production.yaml` | Defines production services, internal networking, health checks, persistent volumes, restart policies, and service configuration |
| `deployment/docker/php/Dockerfile` | Builds the PHP 8.4-FPM image, installs required PHP extensions and production Composer dependencies |
| `deployment/docker/frontend/Dockerfile` | Builds the Next.js app in a separate build stage and creates a production runtime image |
| `deployment/docker/nginx/default.conf` | Routes browser traffic to Next.js and Laravel; handles API, Sanctum, authentication, and health endpoints |
| `deployment/aws/ec2-trust-policy.json` | Trust policy allowing the EC2 service to assume the backup IAM role |
| `deployment/aws/backup-policy.json` | Example least-privilege S3 permissions for the backup prefix (customize the bucket name before use) |
| `scripts/backup.sh` | Creates and validates PostgreSQL and private-upload backups, uploads them to S3, verifies uploaded object sizes, and removes old local backups |

The root `compose.yaml` is for local development (PostgreSQL only). Use `compose.production.yaml` on the production server.

### 1. Prepare AWS resources

The deployed environment uses these AWS resources:

1. **EC2** — Ubuntu Server 24.04 LTS instance in the Singapore (`ap-southeast-1`) region.
2. **Elastic IP** — a stable public IPv4 address associated with the instance. Use this address in the application URL and DNS later if a domain is added.
3. **Security Group** — allow SSH (TCP 22) only from your own trusted IP; allow HTTP (TCP 80) and HTTPS (TCP 443) from the internet. Do not expose PostgreSQL (5432), PHP-FPM (9000), or Next.js (3000).
4. **EBS volume** — persistent disk for the operating system, Docker images, database volume, and local backup staging. Size it according to expected database and document growth.
5. **S3 bucket** — private bucket for database and uploaded-file backups. Keep Block Public Access enabled, enable encryption, and configure a lifecycle rule to expire old backup objects (the deployed setup uses 30 days).

Attach an EC2 IAM role through an instance profile rather than placing long-lived AWS access keys on the server. The role used by this project is scoped to list the backup prefix and read/write backup objects. Update the bucket ARN and prefix in `deployment/aws/backup-policy.json` to match your own bucket before creating the policy.

Useful AWS references: [EC2 security groups](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security-groups.html), [IAM roles for EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/iam-roles-for-amazon-ec2.html), and [S3 lifecycle management](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html).

### 2. Prepare the Ubuntu EC2 instance

Connect using your EC2 key pair:

```bash
ssh -i /path/to/your-key.pem ubuntu@YOUR_ELASTIC_IP
```

Update the operating system and install basic utilities:

```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y ca-certificates curl git gnupg unzip
```

Install Docker Engine and the Docker Compose plugin by following the [official Docker instructions for Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Verify the installation:

```bash
sudo docker --version
sudo docker compose version
sudo docker run --rm hello-world
```

For a public server, also:
- Configure UFW with default-deny incoming rules and allow only SSH, HTTP, and HTTPS as needed.
- Disable SSH password authentication and root login; use SSH keys.
- Install and enable Fail2ban for SSH protection.
- Enable unattended security updates.
- Configure Docker log rotation so container logs cannot grow without bounds.
- Keep database and application ports private; publish only the reverse proxy.

### 3. Clone the application and configure production environment

```bash
git clone https://github.com/razu91/rag-chatbot.git
cd rag-chatbot
```

Create the production environment file on the server. Do not commit it:

```bash
cp .env.example .env.production
nano .env.production
chmod 600 .env.production
```

Set the production values in `.env.production`. At minimum, review:

- `APP_ENV=production`
- `APP_DEBUG=false`
- `APP_URL=http://YOUR_ELASTIC_IP` (use your HTTPS URL after configuring a domain and TLS)
- A unique Laravel `APP_KEY`
- PostgreSQL database name, username, and a strong password
- `GEMINI_API_KEY` and the configured Gemini model settings
- `DB_CONNECTION=pgsql`
- `SESSION_DOMAIN=null` while using an IP address
- `SESSION_SECURE_COOKIE=false` for the temporary HTTP-only setup; set it to `true` after HTTPS is configured
- `SANCTUM_STATEFUL_DOMAINS` and `CORS_ALLOWED_ORIGINS` to the exact public frontend origin

Do not paste production secrets into source control, README files, screenshots, or issue trackers. Keep `.env.production` readable only by the deployment administrator.

Validate the Compose configuration before starting services:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml config --quiet
```

### 4. Build and start the production containers

Build the PHP and frontend images on the EC2 host:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml build
```

Start PostgreSQL first and wait for its health check:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d postgres
sudo docker compose --env-file .env.production -f compose.production.yaml ps
```

Start the application and frontend, then run database migrations:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d app frontend
sudo docker compose --env-file .env.production -f compose.production.yaml exec app php artisan migrate --force
```

Start the remaining services:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d
```

The queue worker is essential: document uploads are processed asynchronously, so a file can remain pending if the worker is stopped. The scheduler runs Laravel scheduled tasks independently of web requests.

Check service state and application health:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml ps
sudo docker compose --env-file .env.production -f compose.production.yaml logs --tail=100 app worker scheduler nginx
curl -I http://localhost
curl -i http://localhost/up
```

If you use a public demo account, seed only the records intended for public demonstration. Review `DatabaseSeeder.php` before running a production seeder:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml exec app php artisan db:seed --force
```

### 5. Configure the domain and HTTPS

The current Compose Nginx service publishes port 80. The deployed demo was initially accessed through an Elastic IP over HTTP. For a long-lived public deployment, use a domain:

1. Point the domain's DNS A record to the EC2 Elastic IP.
2. Configure the Nginx server name and HTTPS termination (for example, with Let's Encrypt).
3. Open TCP 443 in the Security Group and UFW.
4. Update `APP_URL`, Sanctum stateful domains, CORS origins, and cookie settings to the HTTPS domain.
5. Set `SESSION_SECURE_COOKIE=true` and verify login, logout, CSRF, and document upload again.

HTTPS certificate provisioning and renewal are not automated by the current `compose.production.yaml`; configure and test that separately before treating the deployment as HTTPS-enabled.

### 6. Configure automated backups to Amazon S3

The backup script at `scripts/backup.sh` performs the following operations:

1. Validates the production Compose configuration and PostgreSQL availability.
2. Creates a PostgreSQL custom-format dump using `pg_dump`.
3. Archives private uploaded documents from Laravel storage.
4. Validates the dump and archive, then creates SHA-256 checksums.
5. Uploads the three files to the configured S3 prefix and verifies their remote object sizes.
6. Deletes local backup files older than the configured retention period.

Install AWS CLI v2 on the EC2 host and verify that the attached IAM role is available:

```bash
aws sts get-caller-identity
```

Configure the backup bucket and region in `scripts/backup.sh` (or its environment) and make sure the IAM policy refers to the same bucket and prefix. The EC2 role should have only the S3 permissions needed by this backup workflow; do not create permanent access keys for the instance.

Run a backup manually once:

```bash
chmod +x scripts/backup.sh
./scripts/backup.sh
```

The script uses `sudo docker compose` and expects `.env.production` and `compose.production.yaml` in the project root. Backups are staged under the local `backups/` directory before upload. Keep that directory private and ensure the EBS volume has enough free space.

For daily execution, the deployed server uses a systemd service and timer. Create `/etc/systemd/system/rag-chatbot-backup.service`:

```ini
[Unit]
Description=RAG Chatbot Production Backup to S3
Wants=network-online.target
After=network-online.target docker.service
Requires=docker.service

[Service]
Type=oneshot
User=root
WorkingDirectory=/home/ubuntu/rag-chatbot
ExecStart=/home/ubuntu/rag-chatbot/scripts/backup.sh
```

Create `/etc/systemd/system/rag-chatbot-backup.timer`:

```ini
[Unit]
Description=Daily RAG Chatbot Production Backup

[Timer]
OnCalendar=*-*-* 02:00:00 Asia/Dhaka
Persistent=true
Unit=rag-chatbot-backup.service

[Install]
WantedBy=timers.target
```

Enable the timer:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rag-chatbot-backup.timer
systemctl list-timers rag-chatbot-backup.timer
```

The timer schedules a daily backup at 02:00 Bangladesh time. A successful upload and checksum/size verification confirms that backup files reached S3; it does **not** prove that a full restore works. Periodically test restoring both the database and uploaded files in a separate environment.

### 7. Deploy application updates

After a change has been tested and pushed to the production branch:

```bash
cd /home/ubuntu/rag-chatbot
git pull origin main

sudo docker compose --env-file .env.production -f compose.production.yaml build
sudo docker compose --env-file .env.production -f compose.production.yaml up -d
sudo docker compose --env-file .env.production -f compose.production.yaml exec app php artisan migrate --force
sudo docker compose --env-file .env.production -f compose.production.yaml restart worker scheduler
sudo docker compose --env-file .env.production -f compose.production.yaml ps
```

Review logs and test the public application after each deployment. If a bind-mounted configuration file such as `deployment/docker/nginx/default.conf` changes during `git pull`, recreate Nginx so the container receives the updated mount:

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml up -d --force-recreate nginx
```

### Production deployment checklist

- [ ] EC2 security group and host firewall expose only required ports.
- [ ] SSH key access and OS security updates are configured.
- [ ] `.env.production` is private and contains production-only secrets.
- [ ] PostgreSQL data and Laravel storage use persistent Docker volumes.
- [ ] Only Nginx is publicly published; database and internal services are not exposed.
- [ ] Laravel migrations have completed and the queue worker and scheduler are running.
- [ ] Public application, authentication, document upload, processing, and RAG answers have been tested.
- [ ] EC2 IAM role can upload only to the intended private S3 backup prefix.
- [ ] Daily backup timer is enabled and S3 uploads have been verified.
- [ ] Database and file restore has been tested separately.
- [ ] Domain, HTTPS, secure cookies, and renewal are configured before relying on HTTPS.

## License

MIT — see [LICENSE](LICENSE).
