#!/bin/sh
set -e

echo "[entrypoint] auth-service: prisma generate…"
npx --no-install prisma generate

echo "[entrypoint] auth-service: prisma db push…"
npx --no-install prisma db push --skip-generate --accept-data-loss || {
  echo "[entrypoint] db push failed — service will exit"
  exit 1
}

echo "[entrypoint] starting: $@"
exec "$@"
