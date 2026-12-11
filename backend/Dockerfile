# Backend container. Build from backend/:
#   docker build --secret id=node_auth_token,env=NODE_AUTH_TOKEN -t pulse-backend .
# Run (configuration through environment variables, see .env.example):
#   docker run -p 3000:3000 --env-file .env pulse-backend
# bookworm-slim, not alpine: argon2 is a native module with glibc prebuilds.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# @neurologyca/* comes from GitHub Packages: the token is a BuildKit secret, so
# it never stays in a layer.
RUN --mount=type=secret,id=node_auth_token \
    printf '@neurologyca:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=%s\n' "$(cat /run/secrets/node_auth_token)" > .npmrc \
 && npm ci \
 && rm .npmrc
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json ./
USER node
CMD ["node", "dist/main.js"]
