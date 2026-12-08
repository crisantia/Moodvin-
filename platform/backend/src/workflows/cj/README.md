# Workflow CJdropshipping

Vedi docs/adr/0003-cj-dropshipping.md. Ogni step che scrive ha la sua compensazione:
se uno step successivo fallisce, Medusa annulla i precedenti (pattern Saga).

- `steps/`: step singoli (lettura da CJ, scrittura nel modulo, link…)
- `workflows/`: import prodotto, sincronizzazione giacenze, invio ordine, sincronizzazione ordini/tracking, webhook
