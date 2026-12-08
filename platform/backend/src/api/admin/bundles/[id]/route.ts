import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { BUNDLE_MODULE } from "../../../../modules/bundle"
import type BundleModuleService from "../../../../modules/bundle/service"
import { deleteBundlesWorkflow, updateBundleWorkflow } from "../../../../workflows/bundle"
import { retrieveAdminBundle } from "../helpers"
import type { AdminUpdateBundleType } from "../validators"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const bundle = await retrieveAdminBundle(req.scope, req.params.id)
  if (!bundle) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Bundle ${req.params.id} non trovato`)
  res.json({ bundle })
}

/** POST /admin/bundles/:id — dati completi (modifica) oppure solo { active } (interruttore). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminUpdateBundleType>, res: MedusaResponse) => {
  const body = req.validatedBody
  if ("items" in body) {
    await updateBundleWorkflow(req.scope).run({ input: { id: req.params.id, data: body } })
  } else {
    // Solo l'interruttore: nessun controllo sugli articoli, aggiornamento diretto di un campo.
    const service = req.scope.resolve<BundleModuleService>(BUNDLE_MODULE)
    await service.retrieveBundle(req.params.id)
    await service.updateBundles({ id: req.params.id, active: body.active })
  }
  res.json({ bundle: await retrieveAdminBundle(req.scope, req.params.id) })
}

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await deleteBundlesWorkflow(req.scope).run({ input: { ids: [req.params.id] } })
  res.json({ id: req.params.id, object: "bundle", deleted: true })
}
