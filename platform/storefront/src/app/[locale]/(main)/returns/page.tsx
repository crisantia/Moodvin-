import { getCountryCode } from "@/lib/i18n/server"
import { Metadata } from "next"

import { getStorePolicies } from "@/lib/data/store-policies"
import { PoliciesUnavailable, PolicyPage } from "@/modules/policies/templates"

// Dinamica: dipende da negozio (host), lingua e paese della richiesta.

export const metadata: Metadata = {
  title: "Return policy",
  description: "How to return items and get a refund.",
}

export default async function ReturnsPage(props: {
  params: Promise<{ locale: string }>
}) {
  const countryCode = await getCountryCode()
  const { current } = await getStorePolicies(countryCode)

  return (
    <PolicyPage title="Return policy">
      {current ? (
        <>
          <p>
            You can return items within {current.returnWindowDays} days of
            delivery. Items are returned by mail.
          </p>
          <p>
            {current.freeReturns
              ? "Return shipping is free."
              : "Return shipping costs are paid by the customer."}
          </p>
        </>
      ) : (
        <PoliciesUnavailable />
      )}
    </PolicyPage>
  )
}
