import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { CJ_DROPSHIPPING_MODULE, CjDropshippingModuleService } from "../modules/cj-dropshipping";

/**
 * Diagnostica CJdropshipping: verifica chiave e token e fa una ricerca di prova
 * (costa 50 punti della quota giornaliera). Non crea ordini né prodotti.
 *
 *   locale:  docker compose exec medusa yarn medusa exec ./src/scripts/cj-check-connection.ts
 *   server:  sudo docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/cj-check-connection.js
 */
export default async function checkCjConnection({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE);

  if (!(await cj.isConfigured())) {
    logger.error("Chiave API CJ non impostata: Admin → CJdropshipping → Impostazioni CJ, oppure CJ_API_KEY nel .env del backend.");
    return;
  }

  const { sources } = await cj.getSettings();
  const options = await cj.getOptions();
  logger.info(
    `CJ: sandbox=${options.sandbox} autoPay=${options.autoPay} qps=${options.qps} magazzino=${options.defaultFromCountry} (chiave da: ${sources.api_key})`
  );

  const client = await cj.getClient();
  const check = await client.checkCredentials();
  logger.info(
    `CJ: token ${check.renewed ? "ottenuto e salvato" : "già valido (riusato)"} (account openId ${check.openId ? "presente" : "assente"}).`
  );

  const result = await client.searchProducts({ keyword: process.env.CJ_CHECK_KEYWORD || "dog bowl", size: 3 });
  logger.info(`CJ: ricerca di prova riuscita, ${result.totalRecords} prodotti trovati. Primi risultati:`);
  for (const p of result.products) {
    logger.info(`  - ${p.id} · ${p.nameEn} · ${p.sellPrice ?? "?"} USD · giacenza ${p.warehouseInventoryNum ?? "?"}`);
  }
}
