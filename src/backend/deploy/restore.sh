#!/usr/bin/env bash
# Usage: deploy/restore.sh atomica-2026-12-20.sql.gz
set -euo pipefail
gunzip -c "$1" | docker compose -f deploy/docker-compose.prod.yml --env-file .env.prod exec -T db psql -U atomica atomica
