import { cjWebhookSignature, parseCjWebhook, verifyCjWebhook } from "../cj/webhook";

describe("firma webhook CJ", () => {
  const body = JSON.stringify({ messageId: "m1", type: "ORDER", messageType: "UPDATE", params: { orderId: "1" } });

  it("accetta la firma corretta e rifiuta quelle alterate", () => {
    const sign = cjWebhookSignature(body, "open-123");
    expect(verifyCjWebhook(body, sign, "open-123")).toBe(true);
    expect(verifyCjWebhook(body + " ", sign, "open-123")).toBe(false);
    expect(verifyCjWebhook(body, sign, "altro")).toBe(false);
    expect(verifyCjWebhook(body, undefined, "open-123")).toBe(false);
    expect(verifyCjWebhook(body, sign, "")).toBe(false);
  });
});

describe("parseCjWebhook", () => {
  it("legge la busta e normalizza i tipi", () => {
    expect(parseCjWebhook({ messageId: "m1", type: "order", messageType: "update", params: { a: 1 } })).toEqual({
      messageId: "m1",
      type: "ORDER",
      messageType: "UPDATE",
      params: { a: 1 },
    });
    expect(parseCjWebhook({ type: "ORDER" })).toBeNull();
    expect(parseCjWebhook("x")).toBeNull();
  });
});
