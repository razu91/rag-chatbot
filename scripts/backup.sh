
#!/usr/bin/env bash

set -Eeuo pipefail

# Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${PROJECT_ROOT}/backups"
TIMESTAMP="$(date +'%Y-%m-%d_%H-%M-%S')"
BACKUP_NAME="rag-chatbot-${TIMESTAMP}"

DB_CONTAINER="${DB_CONTAINER:-rag-chatbot-postgres}"
DB_NAME="${DB_DATABASE:-rag_chatbot}"
DB_USER="${DB_USERNAME:-rag_user}"

STORAGE_DIR="${PROJECT_ROOT}/storage/app/private"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

mkdir -p "${BACKUP_DIR}"

TEMP_DIR="$(mktemp -d "${BACKUP_DIR}/.tmp-${TIMESTAMP}-XXXXXX")"

cleanup() {
    rm -rf "${TEMP_DIR}"
}

trap cleanup EXIT

echo "Starting RAG Chatbot backup..."

# Check PostgreSQL container
if ! docker exec "${DB_CONTAINER}" \
    pg_isready -U "${DB_USER}" -d "${DB_NAME}" >/dev/null 2>&1; then
    echo "ERROR: PostgreSQL is not available."
    exit 1
fi

# Database backup
echo "Creating database backup..."

docker exec "${DB_CONTAINER}" \
    pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc \
    > "${TEMP_DIR}/${BACKUP_NAME}.dump"

if [[ ! -s "${TEMP_DIR}/${BACKUP_NAME}.dump" ]]; then
    echo "ERROR: Database backup is empty."
    exit 1
fi

# Verify database archive
docker exec -i "${DB_CONTAINER}" \
    pg_restore --list \
    < "${TEMP_DIR}/${BACKUP_NAME}.dump" \
    > /dev/null

echo "Database backup verified."

# Uploaded files backup
echo "Creating uploaded files backup..."

if [[ -d "${STORAGE_DIR}" ]]; then
    tar -czf "${TEMP_DIR}/${BACKUP_NAME}-storage.tar.gz" \
        -C "${PROJECT_ROOT}/storage/app" private

    tar -tzf "${TEMP_DIR}/${BACKUP_NAME}-storage.tar.gz" \
        > /dev/null
else
    echo "ERROR: Private storage directory not found."
    exit 1
fi

echo "Uploaded files backup verified."

# Generate checksums
(
    cd "${TEMP_DIR}"
    sha256sum "${BACKUP_NAME}.dump" \
        "${BACKUP_NAME}-storage.tar.gz" \
        > "${BACKUP_NAME}.sha256"
)

# Move completed backup files into destination
mv "${TEMP_DIR}"/* "${BACKUP_DIR}/"

echo "Backup completed:"
ls -lh "${BACKUP_DIR}/${BACKUP_NAME}"*

# Remove expired completed backups
echo "Removing backups older than ${RETENTION_DAYS} days..."

find "${BACKUP_DIR}" -maxdepth 1 -type f \
    -name 'rag-chatbot-*' \
    -mtime "+${RETENTION_DAYS}" \
    -delete

echo "Backup process finished successfully."
