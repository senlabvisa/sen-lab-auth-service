# @senlabvisa/auth-service

Service d'authentification. Endpoints : `POST /auth/login`, `POST /auth/refresh`, `GET /auth/health`.

## Dev local

```bash
cp .env.example .env
pnpm install
pnpm prisma:generate
pnpm prisma:push           # applique le schéma Prisma à Postgres
pnpm start:dev
```

Postgres doit tourner (`cd ../sen-lab-infra/docker && docker compose up -d postgres`).

## Tests

```bash
pnpm test
```
