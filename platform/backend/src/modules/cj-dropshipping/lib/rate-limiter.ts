/**
 * Limitatore a intervallo minimo (CJ: 1 richiesta/s sul piano gratuito, fino a
 * 6/s sui livelli alti). Serializza le chiamate di questo processo.
 * Con più istanze del server ognuna ha il suo limitatore: impostare qps
 * dividendo il limite dell'account per il numero di istanze (CJ_QPS).
 */
export class RateLimiter {
  private next = 0
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly qps: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
  ) {
    if (!(qps > 0)) throw new Error("RateLimiter: qps deve essere > 0")
  }

  /** Attende il proprio turno: due chiamate distano almeno 1000/qps ms. */
  acquire(): Promise<void> {
    const turn = this.queue.then(async () => {
      const wait = this.next - this.now()
      if (wait > 0) await this.sleep(wait)
      this.next = Math.max(this.now(), this.next) + 1000 / this.qps
    })
    this.queue = turn.catch(() => undefined)
    return turn
  }
}
