import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";

type SearchModule = {
  ingest(event: { name: string; data: { id: string } }): Promise<unknown>;
};

/**
 * Riallinea l'indice di ricerca (Meilisearch) dei prodotti con il database.
 * Serve quando l'indice non è allineato: modifiche fatte da script (in locale
 * gli eventi di uno script non arrivano al server), ripristini, listini prezzi.
 * Passa ogni prodotto al modulo Search come evento "product.updated" e attende
 * la scrittura (sincrono, non dipende dal bus degli eventi). Idempotente.
 *
 *   locale:  docker compose exec medusa yarn medusa exec ./src/scripts/search-reindex.ts
 *   server:  sudo docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/search-reindex.js
 */
export default async function searchReindex({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const search = container.resolve<SearchModule>(Modules.SEARCH, { allowUnregistered: true });
  if (!search) {
    logger.warn("Modulo Search non attivo: niente da reindicizzare.");
    return;
  }

  const pageSize = 100;
  let done = 0;
  for (let skip = 0; ; skip += pageSize) {
    const { data } = await query.graph({ entity: "product", fields: ["id"], pagination: { skip, take: pageSize } });
    for (const product of data) {
      await search.ingest({ name: "product.updated", data: { id: product.id } });
    }
    done += data.length;
    if (data.length < pageSize) break;
  }
  logger.info(`Indice di ricerca prodotti riallineato: ${done} prodotti.`);
}
