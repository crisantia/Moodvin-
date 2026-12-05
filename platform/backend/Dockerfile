# Medusa (API + Admin) per la produzione.
# Build: compila backend e Admin in .medusa/server. All'avvio applica le
# migration (con i dati iniziali di src/migration-scripts) e parte con
# `medusa start`. I node_modules restano in /server: Node li trova risalendo
# le cartelle da /server/.medusa/server.
FROM node:22-alpine

WORKDIR /server
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable

COPY . .
RUN yarn medusa build

ENV NODE_ENV=production
ENV PATH=/server/node_modules/.bin:$PATH
WORKDIR /server/.medusa/server
EXPOSE 9000

CMD ["sh", "-c", "medusa db:migrate && exec medusa start"]
