import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, RuleOperator } from "@medusajs/framework/utils";
import { updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows";
import {
  normalizeShippingOptionRules,
  ShippingOptionRuleSnapshot,
} from "../utils/shipping-option-rules";

type ShippingOptionSnapshot = {
  id: string;
  name: string;
  rules: ShippingOptionRuleSnapshot[];
};

/**
 * Corregge le regole delle opzioni di spedizione salvate con virgolette doppie
 * (bug del seed dello starter) che nascondono le opzioni nel checkout.
 * Idempotente: aggiorna solo le opzioni con regole da normalizzare.
 *
 * Uso:
 *   docker compose exec medusa yarn medusa exec ./src/scripts/fix-shipping-option-rules.ts
 */
export default async function fixShippingOptionRules({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "rules.attribute", "rules.operator", "rules.value"],
  });

  const updates = (data as unknown as ShippingOptionSnapshot[])
    .map((option) => ({ option, ...normalizeShippingOptionRules(option.rules) }))
    .filter(({ changed }) => changed);

  if (!updates.length) {
    logger.info("Regole delle opzioni di spedizione già corrette.");
    return;
  }

  await updateShippingOptionsWorkflow(container).run({
    input: updates.map(({ option, rules }) => ({
      id: option.id,
      rules: rules.map((rule) => ({
        attribute: rule.attribute,
        operator: rule.operator as RuleOperator,
        value: rule.value,
      })),
    })),
  });

  logger.info(
    `Regole corrette su ${updates.length} opzioni: ${updates
      .map(({ option }) => option.name)
      .join(", ")}`
  );
}
