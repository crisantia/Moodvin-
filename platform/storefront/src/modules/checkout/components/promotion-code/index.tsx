"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { applyPromotions } from "@/lib/data/cart"
import { getCartApprovalStatus } from "@/lib/util/get-cart-approval-status"
import { convertToLocale } from "@/lib/util/money"
import Trash from "@/modules/common/icons/trash"
import { B2BCart } from "@/types"
import { ChevronDownMini, ChevronUpMini } from "@medusajs/icons"
import { Badge, Heading, Input, Text } from "@medusajs/ui"
import { useTranslations, useLocale } from "next-intl"
import React from "react"
import ErrorMessage from "../error-message"
import { SubmitButton } from "../submit-button"

type PromotionCodeProps = {
  cart: B2BCart
  /** Dopo aver aggiunto o tolto un codice (es. il carrello a scomparsa ricarica la sessione). */
  onChange?: () => void | Promise<void>
}

const PromotionCode: React.FC<PromotionCodeProps> = ({ cart, onChange }) => {
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const t = useTranslations("checkout.promotion")
  const [isOpen, setIsOpen] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const { promotions = [] } = cart

  const { isPendingAdminApproval, isPendingSalesManagerApproval } =
    getCartApprovalStatus(cart)

  const isPendingApproval =
    isPendingAdminApproval || isPendingSalesManagerApproval

  // Codici inseriti dal cliente già sul carrello (le promozioni automatiche le applica Medusa da sé).
  const enteredCodes = promotions
    .filter((p) => !p.is_automatic && p.code)
    .map((p) => p.code!)

  const removePromotionCode = async (code: string) => {
    setError(null)
    try {
      await applyPromotions(enteredCodes.filter((c) => c !== code))
      await onChange?.()
    } catch {
      setError(t("error"))
    }
  }

  const addPromotionCode = async (formData: FormData) => {
    const code = formData.get("code")?.toString().trim()
    if (!code) {
      return
    }
    setError(null)
    const input = document.getElementById("promotion-input") as HTMLInputElement
    try {
      await applyPromotions([...new Set([...enteredCodes, code])])
      await onChange?.()
      if (input) {
        input.value = ""
      }
    } catch {
      // Medusa risponde "The promotion code X is invalid": messaggio tradotto.
      setError(t("invalid", { code }))
    }
  }

  return (
    <div className="w-full bg-white flex flex-col">
      <div className="txt-medium">
        {!isPendingApproval && (
          <form action={(a) => addPromotionCode(a)} className="w-full mb-5">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              className="flex gap-x-1 my-2 items-center txt-medium text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="add-discount-button"
            >
              {t("enter")}{" "}
              {isOpen ? <ChevronUpMini /> : <ChevronDownMini />}
            </button>

            {isOpen && (
              <>
                <div className="grid grid-cols-[1fr_auto] w-full gap-x-2">
                  <Input
                    className="w-full"
                    id="promotion-input"
                    name="code"
                    type="text"
                    autoFocus={false}
                    data-testid="discount-input"
                    aria-label={t("inputLabel")}
                  />
                  <SubmitButton
                    className="w-fit h-8"
                    variant="secondary"
                    data-testid="discount-apply-button"
                  >
                    {t("apply")}
                  </SubmitButton>
                </div>

                <ErrorMessage
                  error={error}
                  data-testid="discount-error-message"
                />
              </>
            )}
          </form>
        )}

        {promotions.length > 0 && (
          <div className="w-full flex items-center">
            <div className="flex flex-col w-full">
              <Heading className="txt-medium mb-2">
                {t("applied", { count: promotions.length })}
              </Heading>

              {promotions.map((promotion) => {
                return (
                  <div
                    key={promotion.id}
                    className="flex items-center justify-between w-full max-w-full mb-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                      <span className="truncate" data-testid="discount-code">
                        <Badge
                          color={promotion.is_automatic ? "green" : "blue"}
                          size="small"
                        >
                          {promotion.code}
                        </Badge>{" "}
                        {promotion.application_method?.value != null &&
                          (promotion.application_method.type === "percentage" ||
                            promotion.application_method.currency_code) && (
                            <>
                              (
                              {promotion.application_method.type ===
                              "percentage"
                                ? `${promotion.application_method.value}%`
                                : convertToLocale({ locale: moneyLocale,
                                    amount: promotion.application_method.value,
                                    currency_code:
                                      promotion.application_method
                                        .currency_code!,
                                  })}
                              )
                            </>
                          )}
                      </span>
                    </Text>
                    {!promotion.is_automatic && !isPendingApproval && (
                      <button
                        className="flex items-center"
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        <Trash size={14} />
                        <span className="sr-only">
                          {t("remove")}
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PromotionCode
