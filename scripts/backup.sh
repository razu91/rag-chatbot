
#!/usr/bin/env bash

set -Eeuo pipefail

# Project configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${PROJECT_ROOT}/backups"
TIMESTAMP="$(date +'%Y-%m-%d_%H-%M-%S')"
BACKUP_NAME="rag-chatbot-${TIMESTAMP}"

DB_CONTAINER="${DB_CONTAINER:-rag-chatbot-postgres}"
DB_NAME="${DB_DATABASE:-rag_chatbot}"
DB_USER="${DB_USERNAME:-rag_user}"

STORAGE_DIR="${PROJECT_ROOT}/storage/app/private"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

# AWS S3 configuration
S3_BUCKET="${S3_BUCKET:-rag-chatbot-backups-1798599767}"
S3_PREFIX="${S3_PREFIX:-rag-chatbot}"
S3_REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-ap-southeast-1}}"
S3_DESTINATION="s3://${S3_BUCKET}/${S3_PREFIX%/}/"

mkdir -p "${BACKUP_DIR}"

TEMP_DIR="$(mktemp -d "${BACKUP_DIR}/.tmp-${TIMESTAMP}-XXXXXX")"

cleanup() {
    rm -rf "${TEMP_DIR}"
}

trap cleanup EXIT

echo "Starting RAG Chatbot backup..."

# Check PostgreSQL
if ! docker exec "${DB_CONTAINER}" \
    pg_isready -U "${DB_USER}" -d "${DB_NAME}" >/dev/null 2>&1; then
    echo "ERROR: PostgreSQL is not available."
    exit 1
fi

# Check AWS CLI and authentication
if ! command -v aws >/dev/null 2>&1; then
    echo "ERROR: AWS CLI is not installed."
    exit 1
fi

if ! aws sts get-caller-identity --region "${S3_REGION}" >/dev/null 2>&1; then
    echo "ERROR: AWS authentication failed or expired."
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

# Move completed backups to local backup directory
mv "${TEMP_DIR}"/* "${BACKUP_DIR}/"

echo "Local backup completed."

# Upload all backup files to S3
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
