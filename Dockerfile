# Build context attendu : parent senlabvisa/ (voir docker-compose.yml)
# build:
#   context: ../..
#   dockerfile: sen-lab-auth-service/Dockerfile

# === Builder ===
FROM node:20-alpine AS builder
RUN corepack enable
WORKDIR /workspace

# Shared types — copie + build (créé le dist/ requis par le service)
COPY sen-lab-shared-types ./sen-lab-shared-types
WORKDIR /workspace/sen-lab-shared-types
RUN pnpm install --no-frozen-lockfile --prod=false
RUN pnpm build

# Service
COPY sen-lab-auth-service /workspace/sen-lab-auth-service
WORKDIR /workspace/sen-lab-auth-service
RUN pnpm install --no-frozen-lockfile --prod=false
RUN pnpm prisma:generate
RUN pnpm build

# === Runner ===
FROM node:20-alpine
RUN apk add --no-cache bash openssl
RUN corepack enable
WORKDIR /workspace/sen-lab-auth-service

# Préserver la structure parent pour que file:../sen-lab-shared-types reste valide au runtime
COPY --from=builder /workspace/sen-lab-shared-types /workspace/sen-lab-shared-types
COPY --from=builder /workspace/sen-lab-auth-service/dist ./dist
COPY --from=builder /workspace/sen-lab-auth-service/node_modules ./node_modules
COPY --from=builder /workspace/sen-lab-auth-service/prisma ./prisma
COPY --from=builder /workspace/sen-lab-auth-service/package.json ./

# Entrypoint : prisma db push puis start
COPY sen-lab-auth-service/docker-entrypoint.sh /docker-entrypoint.sh
# Retire d'éventuels CR (clone fait sous Windows avant l'ajout de .gitattributes) :
# un script en CRLF fait planter le conteneur au démarrage.
RUN sed -i 's/\r$//' /docker-entrypoint.sh && chmod +x /docker-entrypoint.sh

EXPOSE 3001
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]
