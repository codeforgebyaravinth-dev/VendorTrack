FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_CENTRIFUGO_WS_URL=auto
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_CENTRIFUGO_WS_URL=$NEXT_PUBLIC_CENTRIFUGO_WS_URL

COPY package.json pnpm-workspace.yaml ./
RUN pnpm install

COPY tsconfig.json next.config.ts postcss.config.mjs ./
COPY src ./src
COPY public ./public
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
