import type { CollectionConfig } from "payload"
import { adminOnly, authenticated } from "../access"

export const Users: CollectionConfig = {
  slug: "users",
  labels: { singular: "Utente", plural: "Utenti" },
  auth: { tokenExpiration: 60 * 60 * 8, maxLoginAttempts: 5, lockTime: 15 * 60 * 1000 },
  admin: { useAsTitle: "email", group: "Amministrazione" },
  access: {
    read: authenticated,
    create: adminOnly,
    update: ({ req: { user }, id }) => (user as { role?: string } | null)?.role === "admin" || user?.id === id,
    delete: adminOnly,
  },
  hooks: {
    // Il primo utente (creato dal modulo "crea il primo utente") è sempre amministratore:
    // altrimenti nessuno potrebbe gestire gli utenti.
    beforeChange: [
      async ({ operation, data, req }) => {
        if (operation !== "create") return data
        const { totalDocs } = await req.payload.count({ collection: "users", req, overrideAccess: true })
        return totalDocs === 0 ? { ...data, role: "admin" } : data
      },
    ],
  },
  fields: [
    { name: "name", label: "Nome", type: "text" },
    {
      name: "role",
      label: "Ruolo",
      type: "select",
      required: true,
      defaultValue: "editor",
      saveToJWT: true,
      options: [
        { value: "admin", label: "Amministratore (anche utenti)" },
        { value: "editor", label: "Redattore (solo contenuti)" },
      ],
      access: {
        create: ({ req: { user } }) => (user as { role?: string } | null)?.role === "admin",
        update: ({ req: { user } }) => (user as { role?: string } | null)?.role === "admin",
      },
      admin: { description: "Il primo utente creato è sempre amministratore." },
    },
  ],
}
