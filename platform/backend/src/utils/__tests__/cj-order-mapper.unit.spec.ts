import { chooseLogistic, cjLines, CjOrderMappingError, mapCjOrderStatus, mapOrderToCj } from "../cj/order-mapper";

const order = {
  id: "order_01ABC",
  email: "mario@example.com",
  shipping_address: {
    first_name: "Mario",
    last_name: "Rossi",
    address_1: "Via Roma 1",
    city: "Milano",
    province: "",
    postal_code: "20121",
    country_code: "it",
    phone: "3331234567",
  },
  items: [
    { id: "li_1", variant_id: "variant_cj", quantity: 2 },
    { id: "li_2", variant_id: "variant_own", quantity: 1 },
    { id: "li_3", variant_id: "variant_cj", quantity: 1 },
  ],
};

const options = {
  vidByVariantId: { variant_cj: "vid_1" },
  logisticName: "CJPacket Ordinary",
  fromCountryCode: "cn",
  autoPay: false,
  sandbox: true,
};

describe("mapOrderToCj", () => {
  it("manda a CJ solo le righe CJ, con quantità sommate e indirizzo completo", () => {
    const cj = mapOrderToCj(order, options)!;
    expect(cj.products).toEqual([{ vid: "vid_1", quantity: 3, storeLineItemId: "li_1" }]);
    expect(cj).toMatchObject({
      orderNumber: "order_01ABC",
      shippingCountryCode: "IT",
      shippingCountry: "Italy",
      shippingProvince: "Milano",
      shippingCustomerName: "Mario Rossi",
      fromCountryCode: "CN",
      payType: 3,
      isSandbox: 1,
    });
  });

  it("restituisce null se l'ordine non ha prodotti CJ", () => {
    expect(mapOrderToCj({ ...order, items: [{ id: "x", variant_id: "variant_own", quantity: 1 }] }, options)).toBeNull();
  });

  it("segnala indirizzi incompleti", () => {
    expect(() => mapOrderToCj({ ...order, shipping_address: { ...order.shipping_address, city: "" } }, options)).toThrow(
      CjOrderMappingError
    );
  });

  it("con il pagamento automatico usa il saldo CJ", () => {
    expect(mapOrderToCj(order, { ...options, autoPay: true })!.payType).toBe(2);
  });
});

describe("cjLines", () => {
  it("ignora quantità non valide", () => {
    expect(cjLines({ items: [{ id: "a", variant_id: "variant_cj", quantity: 0 }] }, { variant_cj: "v" })).toEqual([]);
  });
});

describe("chooseLogistic", () => {
  const freight = [
    { logisticName: "DHL", logisticPrice: 20 },
    { logisticName: "CJPacket Ordinary", logisticPrice: "6.5", totalPostageFee: "6.9" },
    { logisticName: "YunExpress", logisticPrice: 5 },
  ];
  it("preferisce il corriere scelto, altrimenti il più economico", () => {
    expect(chooseLogistic(freight, "cjpacket ordinary")?.logisticName).toBe("CJPacket Ordinary");
    expect(chooseLogistic(freight)?.logisticName).toBe("YunExpress");
    expect(chooseLogistic([], "DHL")).toBeNull();
  });
});

describe("mapCjOrderStatus", () => {
  it("traduce gli stati di CJ", () => {
    expect(mapCjOrderStatus("UNPAID")).toBe("created");
    expect(mapCjOrderStatus("processing")).toBe("paid");
    expect(mapCjOrderStatus("SHIPPED")).toBe("shipped");
    expect(mapCjOrderStatus("DELIVERED")).toBe("delivered");
    expect(mapCjOrderStatus("CANCELLED")).toBe("cancelled");
    expect(mapCjOrderStatus("OTHER")).toBeNull();
  });
});
