FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json ./
COPY ../sen-lab-shared-types /shared-types
RUN pnpm install --prod

FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install
RUN pnpm prisma:generate
RUN pnpm build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY package.json ./
EXPOSE 3001
CMD ["node", "dist/main.js"]
