/**
 * Tipi delle risposte CJ API 2.0 usate dall'integrazione (solo i campi che servono).
 * Riferimento: https://developers.cjdropshipping.com/en/api/api2/
 */

export type CjEnvelope<T> = {
  code: number
  result?: boolean
  success?: boolean
  message?: string
  data: T
  requestId?: string
}

export type CjTokenData = {
  openId?: string | number
  accessToken: string
  accessTokenExpiryDate: string
  refreshToken: string
  refreshTokenExpiryDate: string
}

export type CjInventory = {
  countryCode: string
  totalInventory?: number
  cjInventory?: number
  factoryInventory?: number
}

export type CjVariantData = {
  vid: string
  pid: string
  variantNameEn?: string | null
  variantSku?: string | null
  variantImage?: string | null
  variantKey?: string | null
  variantSellPrice: number | string
  variantWeight?: number | null
  inventories?: CjInventory[] | null
}

export type CjProductData = {
  pid: string
  productNameEn: string
  productSku?: string | null
  bigImage?: string | null
  productImageSet?: string[] | null
  productWeight?: number | string | null
  /** Nomi delle opzioni separati da "-", es. "Color-Size". */
  productKeyEn?: string | null
  description?: string | null
  sellPrice?: number | string | null
  categoryName?: string | null
  variants: CjVariantData[]
}

export type CjListProduct = {
  id: string
  nameEn: string
  sku?: string | null
  bigImage?: string | null
  sellPrice?: string | number | null
  warehouseInventoryNum?: number | null
  categoryId?: string | null
}

export type CjProductSearchResult = {
  pageNumber: number
  pageSize: number
  totalRecords: number
  totalPages: number
  products: CjListProduct[]
}

export type CjStockData = {
  vid: string
  countryCode: string
  totalInventoryNum?: number | null
  cjInventoryNum?: number | null
  factoryInventoryNum?: number | null
}

export type CjOrderProductInput = { vid: string; quantity: number; storeLineItemId?: string }

export type CjCreateOrderInput = {
  orderNumber: string
  shippingCountryCode: string
  shippingCountry: string
  shippingProvince: string
  shippingCity: string
  shippingCustomerName: string
  shippingAddress: string
  shippingAddress2?: string
  shippingZip?: string
  shippingPhone?: string
  email?: string
  logisticName: string
  fromCountryCode: string
  /** 2 = paga dal saldo CJ, 3 = crea soltanto (pagamento manuale). */
  payType: 2 | 3
  isSandbox?: 0 | 1
  remark?: string
  products: CjOrderProductInput[]
}

export type CjCreateOrderResult = {
  orderId: string
  orderNumber: string
  orderStatus?: string
  productAmount?: number | string
  postageAmount?: number | string
  actualPayment?: number | string
}

export type CjOrderDetail = {
  orderId: string
  orderNum?: string
  orderStatus: string
  trackNumber?: string | null
  logisticName?: string | null
}

export type CjFreightOption = {
  logisticName: string
  logisticAging?: string
  logisticPrice: number | string
  totalPostageFee?: number | string
}

export type CjTrackInfo = {
  trackingNumber: string
  logisticName?: string
  trackingStatus?: string
  lastMileCarrier?: string
  lastTrackNumber?: string
}
