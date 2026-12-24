#!/usr/bin/env bash
# Dump the database to a file you can download before pausing/terminating the server.
set -euo pipefail
OUT="atomica-$(date +%F).sql.gz"
docker compose -f deploy/docker-compose.prod.yml --env-file .env.prod exec -T db pg_dump -U atomica atomica | gzip > "$OUT"
echo "Saved $OUT"
