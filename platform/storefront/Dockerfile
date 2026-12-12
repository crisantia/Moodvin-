# Storefront Next.js per la produzione.
# Le variabili NEXT_PUBLIC_* finiscono nel codice del browser durante la build,
# quindi arrivano come build arg. Le chiavi dei negozi (STORE_*) e il resto si
# leggono all'avvio dalle variabili d'ambiente del container.
FROM node:22-alpine

WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable

COPY . .

ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_DEFAULT_REGION=it
ARG NEXT_PUBLIC_STRIPE_KEY=
ARG NEXT_PUBLIC_PAYMENT_BADGES=
# Solo per il controllo di next.config: la chiave vera è STORE_*_PUBLISHABLE_KEY a runtime.
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_set_at_runtime
ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=$NEXT_PUBLIC_MEDUSA_BACKEND_URL \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_DEFAULT_REGION=$NEXT_PUBLIC_DEFAULT_REGION \
    NEXT_PUBLIC_STRIPE_KEY=$NEXT_PUBLIC_STRIPE_KEY \
    NEXT_PUBLIC_PAYMENT_BADGES=$NEXT_PUBLIC_PAYMENT_BADGES \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY \
    NEXT_TELEMETRY_DISABLED=1

# Il registro dei negozi si carica anche in build: chiave segnaposto solo per
# questo comando (non resta nell'immagine). Le chiavi vere arrivano a runtime.
RUN STORE_B2C_PUBLISHABLE_KEY=pk_build_placeholder STORE_B2B_PUBLISHABLE_KEY=pk_build_placeholder_b2b yarn build

ENV NODE_ENV=production
EXPOSE 8000
CMD ["yarn", "start"]
