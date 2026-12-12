/** Opzioni del modulo (medusa-config.ts, da variabili d'ambiente CJ_*). */
export type CjModuleOptions = {
  apiKey: string
  /** Richieste/s consentite dal livello dell'account CJ (1 sul piano gratuito). */
  qps?: number
  /** Ordini di prova: CJ simula pagamento e spedizione (staging). */
  sandbox?: boolean
  /** true: CJ scala l'ordine dal saldo; false: lo crea soltanto, si paga a mano da CJ. */
  autoPay?: boolean
  /** Corriere CJ preferito (es. "CJPacket Ordinary"); se assente si sceglie il più economico. */
  logisticName?: string
  /** Paese del magazzino CJ predefinito (es. "CN", "DE"). */
  defaultFromCountry?: string
}
