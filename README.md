# sen-lab-auth-service

> 🔐 **Service d'authentification JWT** pour Sen Lab Visa (NestJS + Prisma).

**Port** : `3001` · **Schéma BDD** : `public` (table `users` partagée avec `users-service`)

---

## Endpoints

| Méthode | Route | Description |
|---|---|---|
| `POST` | `/auth/login` | Connexion identifiant + mot de passe → `accessToken` + `refreshToken` |
| `POST` | `/auth/refresh` | Échange un refresh token valide contre un nouveau access token |
| `GET`  | `/auth/health` | Healthcheck |

### Exemple — login

```bash
curl -X POST http://localhost:3010/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"lycee-limamou/moussa","password":"moussa123"}'
```

Réponse :

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 900
}
```

---

## Stack

- **NestJS 10**
- **Prisma 5** (PostgreSQL)
- **argon2id** (hash mot de passe — recommandation OWASP)
- **@nestjs/jwt** (signature HS256)

## Variables d'environnement

```env
PORT=3001
DATABASE_URL=postgresql://senlab:...@postgres:5432/senlab
JWT_SECRET=... # ≥ 32 caractères
JWT_REFRESH_SECRET=...
JWT_ACCESS_TTL=900           # 15 min
JWT_REFRESH_TTL=604800       # 7 jours
```

## Lancement local (dev)

```bash
pnpm install
pnpm prisma:generate
pnpm start:dev               # NestJS watch mode
```

## Lancement via Docker (recommandé)

Le service est orchestré par [`sen-lab-infra`](https://github.com/senlabvisa/sen-lab-infra). Depuis le dossier parent `senlabvisa/` :

```bash
./up.sh                      # tout lance (postgres + 7 services + gateway + web)
```

---

## Sécurité

- Mots de passe hashés avec **argon2id** (coût mémoire élevé).
- Tokens JWT signés HS256 avec deux secrets distincts (access ≠ refresh).
- Pas de stockage de session côté serveur (stateless).
- Validation stricte des DTOs via `class-validator`.

## Lien parent

🔗 [`sen-lab-infra`](https://github.com/senlabvisa/sen-lab-infra) · [`sen-lab-shared-types`](https://github.com/senlabvisa/sen-lab-shared-types)
