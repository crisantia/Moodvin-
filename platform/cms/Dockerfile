# CMS Payload per la produzione (docs/adr/0006-cms-payload-home-e-banner.md).
# Le migration dello schema "payload" si applicano da sole all'avvio (prodMigrations).
FROM node:22-alpine

WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable

COPY . .
# La build carica la configurazione di Payload: valori segnaposto solo per questo
# comando (non restano nell'immagine). Quelli veri arrivano a runtime.
RUN PAYLOAD_SECRET=build-placeholder DATABASE_URL=postgres://build:build@localhost:5432/build yarn build

ENV NODE_ENV=production
# Next.js scrive la sua cache in .next a runtime.
RUN chown -R node:node .next
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD wget -qO- http://127.0.0.1:3001/health || exit 1
CMD ["yarn", "start"]
