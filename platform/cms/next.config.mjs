import { withPayload } from "@payloadcms/next/withPayload"

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Niente AGENTS.md generati da Next.js nella cartella del progetto.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // La radice porta al pannello.
  redirects: async () => [{ source: "/", destination: "/admin", permanent: false }],
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
