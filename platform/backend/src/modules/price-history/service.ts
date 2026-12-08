import { MedusaService } from "@medusajs/framework/utils"
import { PriceHistory } from "./models"

/** Storico dei prezzi effettivi delle varianti (Omnibus). La logica è nei workflow. */
class PriceHistoryModuleService extends MedusaService({ PriceHistory }) {}

export default PriceHistoryModuleService
