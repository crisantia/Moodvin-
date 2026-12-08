import { MedusaService } from "@medusajs/framework/utils"
import { Bundle, BundleItem } from "./models"

/** Bundle e loro articoli. Le scritture passano dai workflow in src/workflows/bundle. */
class BundleModuleService extends MedusaService({ Bundle, BundleItem }) {}

export default BundleModuleService
