// ── Environment configuration ──────────────────────────────────────────────────
// All keys are public (client-side safe). Secret keys live in the backend .env.

export const config = {
  // Magic.link publishable key
  magicPublishableKey: import.meta.env.VITE_MAGIC_PUBLISHABLE_KEY ?? "",

  // Sequence embedded wallet
  sequenceProjectKey: import.meta.env.VITE_SEQUENCE_PROJECT_KEY ?? "",
  sequenceNetwork:    import.meta.env.VITE_SEQUENCE_NETWORK ?? "polygon-zkevm-testnet",

  // Chain config
  chainId:   parseInt(import.meta.env.VITE_CHAIN_ID ?? "2442"),   // Cardona testnet
  chainName: import.meta.env.VITE_CHAIN_NAME ?? "Polygon zkEVM Cardona Testnet",
  rpcUrl:    import.meta.env.VITE_RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com",
  explorerUrl: import.meta.env.VITE_EXPLORER_URL ?? "https://cardona-zkevm.polygonscan.com",

  // Contract addresses (set after deployment)
  tyBoBoxAddress: import.meta.env.VITE_TYBOBOX_ADDRESS ?? "",
  tyBoBoxOFTAddress: import.meta.env.VITE_TYBOBOX_OFT_ADDRESS ?? "",

  // API base
  apiBase: "/api/tybobox",

  // Dune dashboard
  duneDashboardUrl: import.meta.env.VITE_DUNE_DASHBOARD_URL ?? "https://dune.com/tybobox",
} as const;

export type Config = typeof config;
