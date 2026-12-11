# VendorTrack

Private Vendor Price Tracker, Purchase & Order Management System built for **Telestack Technologies**.

## Repository Structure

```text
vendortrack/
├── backend/     # NestJS + TypeScript + Prisma + PostgreSQL + Redis/BullMQ + MinIO + Centrifugo
├── web/         # Next.js Desktop Web Dashboard (bulk Excel upload, reports, admin controls)
├── android/     # Kotlin + Jetpack Compose + Room (offline-first Android app)
└── deploy/      # Docker Compose production & local infra, Centrifugo config, backup/restore scripts
```

## Quick Start (Infrastructure)

```bash
cd deploy
cp .env.example .env
docker compose -f docker-compose.infra.yml up -d
```

See [deploy/README.md](./deploy/README.md) for full server deployment, backup, and server migration instructions.
