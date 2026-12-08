import {
  errorMessage,
  needsShipment,
  placementDecision,
  planCjOrderUpdate,
  shouldRetryPlacement,
  trackingUrl,
  webhookOrderRefs,
} from "../cj/order-sync";

describe("placementDecision", () => {
  it("invia solo ordini con righe CJ non ancora inviati", () => {
    expect(placementDecision(false, null)).toBe("skip-no-cj-lines");
    expect(placementDecision(true, null)).toBe("place");
    expect(placementDecision(true, { status: "created" })).toBe("skip-already-placed");
    expect(placementDecision(true, { status: "pending" })).toBe("skip-already-placed");
    expect(placementDecision(true, { status: "failed" })).toBe("place");
  });
});

describe("shouldRetryPlacement", () => {
  it("ritenta i falliti fino al massimo dei tentativi", () => {
    expect(shouldRetryPlacement({ status: "failed", attempts: 1 })).toBe(true);
    expect(shouldRetryPlacement({ status: "failed", attempts: 5 })).toBe(false);
    expect(shouldRetryPlacement({ status: "created", attempts: 0 })).toBe(false);
  });
});

describe("planCjOrderUpdate", () => {
  const base = { id: "cjord_1", status: "created" as const, cj_status: "UNPAID", tracking_number: null, logistic_name: "CJPacket" };

  it("aggiorna stato, tracking e corriere", () => {
    expect(planCjOrderUpdate(base, { orderStatus: "SHIPPED", trackNumber: "LX123", logisticName: "YunExpress" })).toEqual({
      cj_status: "SHIPPED",
      tracking_number: "LX123",
      logistic_name: "YunExpress",
      status: "shipped",
    });
  });

  it("con il tracking l'ordine è almeno spedito", () => {
    expect(planCjOrderUpdate(base, { orderStatus: "PROCESSING", trackNumber: "LX1" })?.status).toBe("shipped");
  });

  it("non torna indietro e non tocca gli stati finali", () => {
    expect(planCjOrderUpdate({ ...base, status: "shipped", cj_status: "SHIPPED" }, { orderStatus: "UNPAID" })).toEqual({
      cj_status: "UNPAID",
    });
    expect(planCjOrderUpdate({ ...base, status: "delivered" }, { orderStatus: "CANCELLED" })).toEqual({ cj_status: "CANCELLED" });
  });

  it("registra l'annullamento e restituisce null se nulla cambia", () => {
    expect(planCjOrderUpdate(base, { orderStatus: "CANCELLED" })?.status).toBe("cancelled");
    expect(planCjOrderUpdate(base, { orderStatus: "UNPAID", logisticName: "CJPacket" })).toBeNull();
  });
});

describe("needsShipment", () => {
  it("crea la spedizione una volta sola", () => {
    expect(needsShipment({ tracking_number: "LX1", fulfillment_id: null, status: "shipped" })).toBe(true);
    expect(needsShipment({ tracking_number: "LX1", fulfillment_id: "ful_1", status: "shipped" })).toBe(false);
    expect(needsShipment({ tracking_number: null, fulfillment_id: null, status: "paid" })).toBe(false);
    expect(needsShipment({ tracking_number: "LX1", fulfillment_id: null, status: "cancelled" })).toBe(false);
  });
});

describe("helper", () => {
  it("costruisce il link di tracking", () => {
    expect(trackingUrl(" LX 1 ")).toBe("https://t.17track.net/en#nums=LX%201");
  });
  it("legge i riferimenti dell'ordine dal webhook", () => {
    expect(webhookOrderRefs({ orderId: "123", orderNum: "order_1", trackingNumber: " LX1 " })).toEqual({
      cjOrderId: "123",
      orderNumber: "order_1",
      trackingNumber: "LX1",
    });
    expect(webhookOrderRefs({ orderId: "" })).toEqual({});
  });
  it("riassume gli errori con il codice", () => {
    expect(errorMessage({ message: "Balance is insufficient", code: 1604000 })).toBe("Balance is insufficient (codice 1604000)");
    expect(errorMessage("boom")).toBe("boom");
  });
});
