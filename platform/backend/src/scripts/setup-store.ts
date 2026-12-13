import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createTaxRatesWorkflow,
  linkProductsToSalesChannelWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateApiKeysWorkflow,
  updatePricePreferencesWorkflow,
  updateRegionsWorkflow,
  updateSalesChannelsWorkflow,
} from "@medusajs/medusa/core-flows";
import { missingDefaultTaxRates, missingIds, unknownVatCountries } from "../utils/store-setup";
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../modules/app-config";
import { stripeSettingsFromEnv } from "../utils/stripe/settings";
import { loadStripeSettings } from "../utils/stripe/settings-source";

const B2C_NAME = "Zampilo B2C";
const B2B_NAME = "Zampilo B2B";
const STRIPE_PROVIDER_ID = "pp_stripe_stripe";

/**
 * Configura il negozio. Idempotente: si può rilanciare dopo ogni aggiornamento,
 * in locale e sul server, e non crea doppioni.
 *
 * 1. IVA: aliquota ordinaria per ogni paese delle regioni fiscali (IT 22%, DE 19%…).
 * 2. Prezzi IVA inclusa per l'euro (obbligatorio verso i privati); il negozio B2B
 *    mostra il prezzo senza IVA calcolato da Medusa.
 * 3. Canali di vendita: il canale predefinito diventa "Zampilo B2C" e nasce
 *    "Zampilo B2B" con la sua publishable key, lo stesso catalogo e lo stesso magazzino.
 * 4. Stripe: se c'è una chiave segreta (Admin → Impostazioni → Stripe o STRIPE_API_KEY),
 *    lo abilita nelle region. Il provider è sempre registrato (docs/adr/0007).
 *
 * Uso:
 *   docker compose exec medusa yarn medusa exec ./src/scripts/setup-store.ts      (locale)
 *   sudo docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/setup-store.js   (server)
 */
export default async function setupStore({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  // 1. IVA -------------------------------------------------------------------
  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code", "province_code", "tax_rates.is_default"],
  });
  const rates = missingDefaultTaxRates(taxRegions);
  if (rates.length) {
    await createTaxRatesWorkflow(container).run({ input: rates });
  }
  logger.info(`IVA: ${rates.length} aliquote create (${rates.map((r) => r.code).join(", ") || "già configurate"}).`);
  const unknown = unknownVatCountries(taxRegions);
  if (unknown.length) {
    logger.warn(`IVA: aliquota non nota per ${unknown.join(", ")}: configurala dall'Admin.`);
  }

  // 2. Prezzi IVA inclusa per l'euro ------------------------------------------
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "payment_providers.id"],
  });
  const euroRegionIds = regions.filter((r) => r.currency_code === "eur").map((r) => r.id);
  const { data: preferences } = await query.graph({
    entity: "price_preference",
    fields: ["id", "attribute", "value", "is_tax_inclusive"],
  });
  const toInclusive = preferences
    .filter(
      (p) =>
        !p.is_tax_inclusive &&
        ((p.attribute === "currency_code" && p.value === "eur") ||
          (p.attribute === "region_id" && euroRegionIds.includes(p.value ?? "")))
    )
    .map((p) => p.id);
  if (toInclusive.length) {
    await updatePricePreferencesWorkflow(container).run({
      input: { selector: { id: toInclusive }, update: { is_tax_inclusive: true } },
    });
  }
  logger.info(`Prezzi IVA inclusa (EUR): ${toInclusive.length ? `${toInclusive.length} preferenze aggiornate` : "già attivi"}.`);

  // 3. Canali di vendita B2C / B2B --------------------------------------------
  const { data: stores } = await query.graph({ entity: "store", fields: ["id", "default_sales_channel_id"] });
  const b2cId = stores[0]?.default_sales_channel_id;
  if (!b2cId) {
    throw new Error("Nessun canale di vendita predefinito nello store: esegui prima db:migrate.");
  }

  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name", "stock_locations.id"],
  });
  const b2c = channels.find((c) => c.id === b2cId)!;
  if (b2c.name !== B2C_NAME) {
    await updateSalesChannelsWorkflow(container).run({
      input: { selector: { id: b2cId }, update: { name: B2C_NAME, description: "Negozio privati" } },
    });
  }

  let b2bId = channels.find((c) => c.name === B2B_NAME)?.id;
  if (!b2bId) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: B2B_NAME, description: "Negozio aziende" }] },
    });
    b2bId = result[0].id;
  }

  // Stesso catalogo del B2C (si potrà differenziare dall'Admin).
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "sales_channels.id"] });
  const productsToAdd = products
    .filter((p) => !(p.sales_channels ?? []).some((sc) => sc?.id === b2bId))
    .map((p) => p.id);
  if (productsToAdd.length) {
    await linkProductsToSalesChannelWorkflow(container).run({ input: { id: b2bId, add: productsToAdd } });
  }

  // Stesso magazzino: senza collegamento le giacenze risultano a zero nel B2B.
  const b2bChannel = channels.find((c) => c.id === b2bId);
  const locationsToAdd = missingIds(
    (b2c.stock_locations ?? []).map((l) => l!.id),
    (b2bChannel?.stock_locations ?? []).map((l) => l!.id)
  );
  for (const locationId of locationsToAdd) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: locationId, add: [b2bId] } });
  }

  // Publishable key per negozio.
  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "token", "type", "revoked_at", "sales_channels.id"],
    filters: { type: "publishable" },
  });
  const active = keys.filter((k) => !k.revoked_at);
  const b2cKey = active.find((k) => (k.sales_channels ?? []).some((sc) => sc?.id === b2cId));
  if (b2cKey && b2cKey.title !== B2C_NAME) {
    await updateApiKeysWorkflow(container).run({ input: { selector: { id: b2cKey.id }, update: { title: B2C_NAME } } });
  }

  let b2bKey = active.find((k) => k.title === B2B_NAME);
  if (!b2bKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: { api_keys: [{ title: B2B_NAME, type: "publishable", created_by: "" }] },
    });
    b2bKey = { ...result[0], sales_channels: [] } as unknown as (typeof active)[number];
  }
  if (!(b2bKey.sales_channels ?? []).some((sc) => sc?.id === b2bId)) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: b2bKey.id, add: [b2bId] } });
  }

  logger.info(
    `Canali: "${B2C_NAME}" e "${B2B_NAME}" pronti (${productsToAdd.length} prodotti e ${locationsToAdd.length} magazzini collegati al B2B).`
  );
  logger.info(`STORE_B2C_PUBLISHABLE_KEY=${b2cKey?.token ?? "(nessuna chiave collegata al canale B2C)"}`);
  logger.info(`STORE_B2B_PUBLISHABLE_KEY=${b2bKey.token}`);

  // 4. Stripe -----------------------------------------------------------------
  const { data: providers } = await query.graph({ entity: "payment_provider", fields: ["id", "is_enabled"] });
  const stripe = await loadStripeSettings(
    container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE),
    stripeSettingsFromEnv(process.env)
  );
  if (stripe.values.secret_key && providers.some((p) => p.id === STRIPE_PROVIDER_ID && p.is_enabled)) {
    for (const region of regions) {
      const current = (region.payment_providers ?? []).map((p) => p!.id);
      if (!current.includes(STRIPE_PROVIDER_ID)) {
        await updateRegionsWorkflow(container).run({
          input: { selector: { id: region.id }, update: { payment_providers: [...current, STRIPE_PROVIDER_ID] } },
        });
      }
    }
    logger.info("Stripe: abilitato in tutte le region.");
  } else {
    logger.info("Stripe: non configurato (Admin → Impostazioni → Stripe o STRIPE_API_KEY per attivarlo).");
  }
}
