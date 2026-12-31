
#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${PROJECT_ROOT}/backups"
TIMESTAMP="$(date +'%Y-%m-%d_%H-%M-%S')"
BACKUP_NAME="rag-chatbot-${TIMESTAMP}"

COMPOSE_FILE="${COMPOSE_FILE:-compose.production.yaml}"
ENV_FILE="${ENV_FILE:-.env.production}"

RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

S3_BUCKET="${S3_BUCKET:-rag-chatbot-backups-1798599767}"
S3_PREFIX="${S3_PREFIX:-rag-chatbot}"
S3_REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-ap-southeast-1}}"
S3_DESTINATION="s3://${S3_BUCKET}/${S3_PREFIX%/}/"

cd "${PROJECT_ROOT}"

COMPOSE=(
    sudo docker compose
    --env-file "${ENV_FILE}"
    -f "${COMPOSE_FILE}"
)

mkdir -p "${BACKUP_DIR}"

TEMP_DIR="$(mktemp -d "${BACKUP_DIR}/.tmp-${TIMESTAMP}-XXXXXX")"

cleanup() {
    rm -rf "${TEMP_DIR}"
}

trap cleanup EXIT

echo "Starting RAG Chatbot production backup..."

# Validate Compose configuration
"${COMPOSE[@]}" config --quiet

# Check PostgreSQL
if ! "${COMPOSE[@]}" exec -T postgres \
    sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
    >/dev/null 2>&1; then
    echo "ERROR: PostgreSQL is not available."
    exit 1
fi

# Check AWS CLI and authentication
if ! command -v aws >/dev/null 2>&1; then
    echo "ERROR: AWS CLI is not installed."
    exit 1
fi

if ! aws sts get-caller-identity --region "${S3_REGION}" >/dev/null 2>&1; then
    echo "ERROR: AWS authentication failed."
    exit 1
fi

# Database backup
echo "Creating PostgreSQL backup..."

"${COMPOSE[@]}" exec -T postgres \
    sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
    > "${TEMP_DIR}/${BACKUP_NAME}.dump"

if [[ ! -s "${TEMP_DIR}/${BACKUP_NAME}.dump" ]]; then
    echo "ERROR: Database backup is empty."
    exit 1
fi

"${COMPOSE[@]}" exec -T postgres \
    pg_restore --list \
    < "${TEMP_DIR}/${BACKUP_NAME}.dump" \
    > /dev/null

echo "Database backup verified."

# Uploaded files backup
echo "Creating uploaded files backup..."

"${COMPOSE[@]}" exec -T app \
    tar -czf - \
    -C /var/www/html/storage/app private \
    > "${TEMP_DIR}/${BACKUP_NAME}-storage.tar.gz"

if [[ ! -s "${TEMP_DIR}/${BACKUP_NAME}-storage.tar.gz" ]]; then
    echo "ERROR: Storage backup is empty."
    exit 1
fi

tar -tzf "${TEMP_DIR}/${BACKUP_NAME}-storage.tar.gz" > /dev/null

echo "Uploaded files backup verified."

# Generate checksums
(
    cd "${TEMP_DIR}"
    sha256sum \
        "${BACKUP_NAME}.dump" \
        "${BACKUP_NAME}-storage.tar.gz" \
        > "${BACKUP_NAME}.sha256"
)

# Move completed backups to local backup directory
mv "${TEMP_DIR}"/* "${BACKUP_DIR}/"

echo "Local backup completed."

# Upload and verify S3 objects
echo "Uploading backups to AWS S3..."

for FILE in \
    "${BACKUP_DIR}/${BACKUP_NAME}.dump" \
    "${BACKUP_DIR}/${BACKUP_NAME}-storage.tar.gz" \
    "${BACKUP_DIR}/${BACKUP_NAME}.sha256"
do
    aws s3 cp "${FILE}" "${S3_DESTINATION}" \
        --region "${S3_REGION}" \
        --only-show-errors

    OBJECT_KEY="${S3_PREFIX%/}/$(basename "${FILE}")"

    REMOTE_SIZE="$(aws s3api head-object \
        --bucket "${S3_BUCKET}" \
        --key "${OBJECT_KEY}" \
        --region "${S3_REGION}" \
        --query ContentLength \
        --output text)"

    LOCAL_SIZE="$(stat -c '%s' "${FILE}")"

    if [[ "${REMOTE_SIZE}" != "${LOCAL_SIZE}" ]]; then
        echo "ERROR: S3 verification failed for $(basename "${FILE}")."
        exit 1
    fi

    echo "Verified on S3: $(basename "${FILE}")"
done

echo "S3 backup upload completed."

# Remove expired local backups
echo "Removing local backups older than ${RETENTION_DAYS} days..."

find "${BACKUP_DIR}" -maxdepth 1 -type f \
    -name 'rag-chatbot-*' \
    -mtime "+${RETENTION_DAYS}" \
    -delete

echo "Backup process finished successfully."
echo "S3 destination: ${S3_DESTINATION}"
