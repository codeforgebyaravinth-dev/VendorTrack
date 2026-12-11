# VendorTrack Deployment & Server Migration Guide

## 1. Prerequisites on Cloud Server (Ubuntu/Debian Linux)
- Docker Engine & Docker Compose plugin (`docker compose version`)
- Ports: `3000` (Web Dashboard), `3001` (API), `8000` (Centrifugo WebSocket), `9000` (MinIO presigned URLs if accessed externally, or proxy via Nginx)

## 2. First-Time Setup
```bash
cd vendortrack/deploy
cp .env.example .env
# Edit .env and replace all passwords and JWT/Centrifugo secrets
docker compose up -d --build
```

## 3. Easy Backup (Before Switching Servers or Scheduled Cron)
```bash
cd vendortrack/deploy
./backup.sh
```
This creates a single `.tar.gz` file containing both the PostgreSQL database dump and all uploaded photos/files from MinIO.

## 4. Easy Restore on a New Server
1. Copy the `vendortrack/` folder and your `vendortrack_backup_*.tar.gz` file to the new server.
2. Start the stack (`docker compose up -d`).
3. Run:
   ```bash
   ./restore.sh /path/to/vendortrack_backup_YYYYMMDD_HHMMSS.tar.gz
   ```
