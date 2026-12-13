import Stripe from "stripe"
import { checkStripeAccount, createStripeCheckClient, describeStripeError } from "../stripe/client"
import { fakeStripeKey } from "../../../integration-tests/utils/fake-stripe-keys"

const SK_TEST = fakeStripeKey("sk_test", "51FakeKeyForUnitTests000004242")
const RK_LIVE = fakeStripeKey("rk_live", "51FakeRestrictedKey0000001111")

type Reader = Parameters<typeof checkStripeAccount>[0]
const reader = (account: () => Promise<unknown>, balance: () => Promise<unknown> = async () => ({ livemode: false })) =>
  ({ accounts: { retrieveCurrent: jest.fn(account) }, balance: { retrieve: jest.fn(balance) } }) as unknown as Reader

describe("checkStripeAccount", () => {
  it("restituisce solo i dati dell'account che servono, mai la chiave", async () => {
    const result = await checkStripeAccount(
      reader(async () => ({
        id: "acct_123",
        country: "IT",
        charges_enabled: true,
        settings: { dashboard: { display_name: "Zampilo" } },
        email: "privato@example.com",
      })),
      SK_TEST
    )
    expect(result).toEqual({
      ok: true,
      mode: "test",
      livemode: false,
      account: { id: "acct_123", display_name: "Zampilo", country: "IT", charges_enabled: true },
    })
    expect(JSON.stringify(result)).not.toContain(SK_TEST)
  })

  it("chiave con restrizioni senza permesso sull'account: verifica con il saldo", async () => {
    const r = reader(
      async () => {
        throw new Stripe.errors.StripePermissionError({ message: "no", type: "invalid_request_error" })
      },
      async () => ({ livemode: true })
    )
    const result = await checkStripeAccount(r, RK_LIVE)
    expect(result).toMatchObject({ ok: true, mode: "live", livemode: true, account: { id: null } })
    expect(r.balance.retrieve).toHaveBeenCalled()
  })

  it("altri errori: rilanciati", async () => {
    const r = reader(async () => {
      throw new Stripe.errors.StripeAuthenticationError({ message: "Invalid API Key provided: sk_test_****4242" })
    })
    await expect(checkStripeAccount(r, SK_TEST)).rejects.toBeInstanceOf(Stripe.errors.StripeAuthenticationError)
    expect(r.balance.retrieve).not.toHaveBeenCalled()
  })
})

describe("describeStripeError", () => {
  it("messaggi nostri, mai quello di Stripe (può contenere parte della chiave)", () => {
    const auth = describeStripeError(new Stripe.errors.StripeAuthenticationError({ message: "Invalid API Key provided: sk_test_****4242" }))
    expect(auth).toMatchObject({ status: 502, type: "stripe_error" })
    expect(auth.message).toMatch(/rifiutato la chiave/)
    expect(auth.message).not.toContain("sk_test")
    expect(describeStripeError(new Stripe.errors.StripeConnectionError({ message: "x" })).message).toMatch(/raggiungibile/)
    expect(describeStripeError(new Stripe.errors.StripeRateLimitError({ message: "x" })).message).toMatch(/Troppe/)
    expect(describeStripeError(new Error("boom")).message).toMatch(/imprevisto/)
  })
})

describe("createStripeCheckClient", () => {
  it("client senza nuovi tentativi e con timeout breve (nessuna chiamata qui)", () => {
    const client = createStripeCheckClient(SK_TEST) as unknown as { getApiField: (k: string) => unknown }
    expect(client.getApiField("maxNetworkRetries")).toBe(0)
    expect(client.getApiField("timeout")).toBe(10_000)
  })
})
