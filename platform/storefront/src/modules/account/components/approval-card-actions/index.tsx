"use client"

import { updateApproval } from "@/lib/data/approvals"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { ApprovalStatusType, ApprovalType } from "@/types/approval"
import { B2BCart } from "@/types/global"
import {
  ArrowRightMini,
  CheckMini,
  LockClosedSolidMini,
  XMarkMini,
} from "@medusajs/icons"
import { usePrompt } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useState } from "react"

const ApprovalCardActions = ({
  cartWithApprovals,
}: {
  cartWithApprovals: B2BCart
}) => {
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const locale = useLocale()
  const t = useTranslations("account")
  const router = useRouter()

  const dialog = usePrompt()
  if (!cartWithApprovals?.approvals) return null

  const pendingAdminApproval =
    cartWithApprovals.approval_status?.status === ApprovalStatusType.PENDING
      ? cartWithApprovals.approvals?.find(
          (a) =>
            a?.type === ApprovalType.ADMIN &&
            a?.status === ApprovalStatusType.PENDING
        )
      : null

  const handleApprove = async () => {
    if (!pendingAdminApproval) return

    const confirmed = await dialog({
      title: t("approvals.confirmApproveTitle"),
      description: t("approvals.irreversible"),
    })

    if (!confirmed) return

    setApproving(true)
    await updateApproval(pendingAdminApproval.id, ApprovalStatusType.APPROVED)
    setApproving(false)
  }

  const handleReject = async () => {
    if (!pendingAdminApproval) return

    const confirmed = await dialog({
      title: t("approvals.confirmRejectTitle"),
      description: t("approvals.irreversible"),
    })

    if (!confirmed) return

    setRejecting(true)
    await updateApproval(pendingAdminApproval.id, ApprovalStatusType.REJECTED)
    setRejecting(false)
  }

  const handlePlaceOrder = () => {
    setIsRedirecting(true)
    router.push(
      `/${locale}/checkout?cart_id=${cartWithApprovals.id}&step=payment`
    )
  }

  return (
    <div className="flex gap-x-2">
      {pendingAdminApproval ? (
        <>
          {"·"}
          <Button
            size="small"
            className="px-3"
            variant="secondary"
            onClick={handleReject}
            disabled={approving}
            isLoading={rejecting}
          >
            <XMarkMini className="inline-block" />
            {t("approvals.reject")}
          </Button>
          <Button
            size="small"
            className="px-3"
            variant="primary"
            onClick={handleApprove}
            disabled={rejecting}
            isLoading={approving}
          >
            <CheckMini className="inline-block" />
            {t("approvals.approve")}
          </Button>
        </>
      ) : cartWithApprovals.approval_status?.status ===
        ApprovalStatusType.PENDING ? (
        <>
          {"·"}
          <Button variant="primary" disabled>
            <LockClosedSolidMini className="inline-block" />
            {t("approvals.awaitingExternal")}
          </Button>
        </>
      ) : cartWithApprovals.approval_status?.status ===
        ApprovalStatusType.APPROVED ? (
        !cartWithApprovals.completed_at ? (
          <>
            {"·"}
            <Button
              variant="primary"
              size="small"
              className="px-3"
              isLoading={isRedirecting}
              onClick={handlePlaceOrder}
            >
              <LocalizedClientLink
                href={`/checkout?cart_id=${cartWithApprovals.id}&step=payment`}
              >
                {t("approvals.placeOrder")}
                <ArrowRightMini className="inline-block" />
              </LocalizedClientLink>
            </Button>
          </>
        ) : null
      ) : null}
    </div>
  )
}

export default ApprovalCardActions
