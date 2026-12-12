/** Controllo di salute per Docker/Caddy: risponde senza toccare il database. */
export const GET = () => Response.json({ ok: true })
