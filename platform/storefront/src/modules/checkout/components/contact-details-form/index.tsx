import { usePublicStore } from "@/lib/stores/public-store"
import Input from "@/modules/common/components/input"
import { B2BCart, B2BCustomer } from "@/types"
import { useTranslations } from "next-intl"
import React, { useEffect, useMemo, useState } from "react"

const ContactDetailsForm = ({
  customer,
  cart,
}: {
  customer: B2BCustomer | null
  cart: B2BCart | null
}) => {
  const t = useTranslations("checkout.contact")
  // Destinatario fattura, centro di costo e numero d'ordine servono solo alle aziende.
  const isB2B = usePublicStore().id === "b2b"
  const [formData, setFormData] = useState<Record<string, string>>({
    email: "",
    invoice_recipient: "",
    cost_center: "",
    requisition_number: "",
    door_code: "",
    notes: "",
  })

  const countriesInRegion = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  useEffect(() => {
    if (cart && cart.email) {
      setFormData((prevState) => ({
        ...prevState,
        email: cart.email || "",
        invoice_recipient: cart.metadata?.invoice_recipient?.toString() || "",
        cost_center: cart.metadata?.cost_center?.toString() || "",
        requisition_number: cart.metadata?.requisition_number?.toString() || "",
        door_code: cart.metadata?.door_code?.toString() || "",
        notes: cart.metadata?.notes?.toString() || "",
      }))
    }
  }, [cart])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  return (
    <div className="flex flex-col small:grid small:grid-cols-2 gap-4">
      <Input
        label={t("email")}
        name="email"
        type="email"
        autoComplete="email"
        value={formData["email"]}
        onChange={handleChange}
        required
        data-testid="email-input"
        className="small:col-span-2"
      />
      {isB2B && (
        <>
        <Input
          label={t("invoiceRecipient")}
          name="invoice_recipient"
          autoComplete="family-name"
          value={formData["invoice_recipient"]}
          onChange={handleChange}
          data-testid="invoice-recipient-input"
        />
        <Input
          label={t("costCenter")}
          name="cost_center"
          value={formData["cost_center"]}
          onChange={handleChange}
          data-testid="cost-center-input"
        />
        <Input
          label={t("requisitionNumber")}
          name="requisition_number"
          value={formData["requisition_number"]}
          onChange={handleChange}
          data-testid="requisition-number-input"
        />
        </>
      )}
      <Input
        label={t("doorCode")}
        name="door_code"
        value={formData["door_code"]}
        onChange={handleChange}
        data-testid="door-code-input"
      />
      <div className="col-span-2">
        <Input
          label={t("notes")}
          name="notes"
          value={formData["notes"]}
          onChange={handleChange}
          data-testid="notes-input"
          className="small:col-span-2"
        />
        <label className="text-xs italic text-neutral-500">
          {t("notesHint")}
        </label>
      </div>
    </div>
  )
}

export default ContactDetailsForm
