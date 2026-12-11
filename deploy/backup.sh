#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/.env" 2>/dev/null || true

BACKUP_ROOT="${1:-${SCRIPT_DIR}/backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_DIR="${BACKUP_ROOT}/vendortrack_backup_${TIMESTAMP}"
mkdir -p "${OUT_DIR}"

echo "[1/3] Dumping PostgreSQL database..."
docker exec vendortrack-postgres pg_dump \
  -U "${POSTGRES_USER:-vendortrack}" \
  -d "${POSTGRES_DB:-vendortrack}" \
  --clean --if-exists --format=custom \
  > "${OUT_DIR}/database.dump"

echo "[2/3] Exporting MinIO attachments volume..."
docker run --rm \
  -v vendortrack_minio_data:/source:ro \
  -v "${OUT_DIR}:/backup" \
  alpine:3.20 \
  tar -czf /backup/minio_data.tar.gz -C /source .

echo "[3/3] Creating single portable archive..."
ARCHIVE_PATH="${BACKUP_ROOT}/vendortrack_backup_${TIMESTAMP}.tar.gz"
tar -czf "${ARCHIVE_PATH}" -C "${BACKUP_ROOT}" "vendortrack_backup_${TIMESTAMP}"
rm -rf "${OUT_DIR}"

echo "Backup complete: ${ARCHIVE_PATH}"
