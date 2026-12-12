/**
 * Errori dell'API CJ (codici dalla documentazione "Error codes" di CJ API 2.0).
 * Classificati per decidere cosa fare: riprovare, rinnovare il token o fermarsi.
 */

/** Troppe richieste / sistema occupato / timeout: si può riprovare più tardi. */
const RETRYABLE_CODES = new Set([1600200, 1600000, 1600301, 429])
/** Token non valido o mancante: si rinnova il token e si riprova una volta. */
const AUTH_CODES = new Set([1600001, 1600002, 1600003])

export const CJ_ERROR = {
  ORDER_EXISTS: 1603003,
  BALANCE_INSUFFICIENT: 1604000,
  POINTS_EXHAUSTED: 16900500,
  QUOTA_USED_UP: 1600201,
  ACCOUNT_SUSPENDED: 1600014,
} as const

export class CjApiError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly httpStatus: number,
    readonly requestId?: string
  ) {
    super(message)
    this.name = "CjApiError"
  }

  get retryable(): boolean {
    return RETRYABLE_CODES.has(this.code) || this.httpStatus === 429 || this.httpStatus >= 500
  }

  get isAuth(): boolean {
    return AUTH_CODES.has(this.code) || this.httpStatus === 401
  }

  /** Quota giornaliera finita: inutile riprovare prima del giorno dopo. */
  get isQuotaExhausted(): boolean {
    return this.code === CJ_ERROR.POINTS_EXHAUSTED || this.code === CJ_ERROR.QUOTA_USED_UP
  }
}
