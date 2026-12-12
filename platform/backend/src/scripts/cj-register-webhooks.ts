import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { CJ_DROPSHIPPING_MODULE, CjDropshippingModuleService } from "../modules/cj-dropshipping";

/**
 * Registra su CJ l'URL dei webhook (ordini, logistica, giacenze, prodotti) che
 * punta a questo backend: https://<api>/hooks/cj. Idempotente: rilanciarlo
 * aggiorna solo l'URL. CJ accetta solo URL HTTPS pubblici (non localhost) e
 * li verifica subito: il sito deve essere online.
 *
 * Uso sul server (cartella infrastructure/production):
 *   sudo docker compose -f docker-compose.prod.yml exec -e CJ_WEBHOOK_BASE_URL=https://api.staging.zampilo.com \
 *     medusa medusa exec ./src/scripts/cj-register-webhooks.js
 */
export default async function registerCjWebhooks({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE);

  if (!(await cj.isConfigured())) {
    throw new Error("Chiave API CJ non impostata (Admin → Impostazioni CJ o CJ_API_KEY): niente da registrare.");
  }

  const base = (process.env.CJ_WEBHOOK_BASE_URL ?? "").replace(/\/+$/, "");
  if (!/^https:\/\/[^/]+/.test(base) || /localhost|127\.0\.0\.1/.test(base)) {
    throw new Error("Imposta CJ_WEBHOOK_BASE_URL con l'indirizzo HTTPS pubblico dell'API, es. https://api.staging.zampilo.com");
  }

  const url = `${base}/hooks/cj`;
  await (await cj.getClient()).setWebhooks({ order: url, logistics: url, stock: url, product: url });
  logger.info(`Webhook CJ registrati su ${url} (ordini, logistica, giacenze, prodotti).`);
}
