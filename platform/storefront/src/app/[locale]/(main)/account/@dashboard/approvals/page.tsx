import ApprovedApprovalRequestsAdminList from "@/modules/account/components/approval-requests-admin-list/approved-list"
import PendingApprovalRequestsAdminList from "@/modules/account/components/approval-requests-admin-list/pending-list"
import RejectedApprovalRequestsAdminList from "@/modules/account/components/approval-requests-admin-list/rejected-list"
import { Heading } from "@medusajs/ui"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account")
  return {
    title: t("meta.approvals.title"),
    description: t("meta.approvals.description"),
  }
}

export default async function Approvals({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const urlSearchParams = await searchParams
  const t = await getTranslations("account")
  const loading = <div>{t("common.loading")}</div>

  return (
    <div className="w-full flex flex-col gap-y-4">
      <Heading>{t("approvals.title")}</Heading>

      <Heading level="h2" className="text-neutral-700">
        {t("approvals.pending")}
      </Heading>
      <Suspense fallback={loading}>
        <PendingApprovalRequestsAdminList searchParams={urlSearchParams} />
      </Suspense>

      <Heading level="h2" className="text-neutral-700">
        {t("approvals.approved")}
      </Heading>
      <Suspense fallback={loading}>
        <ApprovedApprovalRequestsAdminList searchParams={urlSearchParams} />
      </Suspense>

      <Heading level="h2" className="text-neutral-700">
        {t("approvals.rejected")}
      </Heading>
      <Suspense fallback={loading}>
        <RejectedApprovalRequestsAdminList searchParams={urlSearchParams} />
      </Suspense>
    </div>
  )
}
