#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-vendortrack_backup_*.tar.gz>"
  exit 1
fi

ARCHIVE_PATH="$(realpath "$1")"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/.env" 2>/dev/null || true

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

echo "[1/4] Extracting archive..."
tar -xzf "${ARCHIVE_PATH}" -C "${TMP_DIR}"
EXTRACTED_DIR="$(find "${TMP_DIR}" -mindepth 1 -maxdepth 1 -type d | head -n 1)"

echo "[2/4] Restoring MinIO attachments volume..."
docker run --rm \
  -v vendortrack_minio_data:/target \
  -v "${EXTRACTED_DIR}:/backup:ro" \
  alpine:3.20 \
  sh -c "rm -rf /target/* && tar -xzf /backup/minio_data.tar.gz -C /target"

echo "[3/4] Restoring PostgreSQL database..."
docker exec -i vendortrack-postgres pg_restore \
  -U "${POSTGRES_USER:-vendortrack}" \
  -d "${POSTGRES_DB:-vendortrack}" \
  --clean --if-exists --no-owner \
  < "${EXTRACTED_DIR}/database.dump"

echo "[4/4] Done. Restart API if schema changed: docker compose restart api"
