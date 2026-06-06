export const config = {
  magicPublishableKey: import.meta.env.VITE_MAGIC_PUBLISHABLE_KEY ?? "",
  sequenceProjectKey:  import.meta.env.VITE_SEQUENCE_PROJECT_KEY ?? "",
  sequenceNetwork:     import.meta.env.VITE_SEQUENCE_NETWORK ?? "polygon-zkevm-testnet",
  chainId:     parseInt(import.meta.env.VITE_CHAIN_ID ?? "2442"),
  chainName:   import.meta.env.VITE_CHAIN_NAME ?? "Polygon zkEVM Cardona Testnet",
  rpcUrl:      import.meta.env.VITE_RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com",
  explorerUrl: import.meta.env.VITE_EXPLORER_URL ?? "https://cardona-zkevm.polygonscan.com",
  tyBoBoxAddress:    import.meta.env.VITE_TYBOBOX_ADDRESS ?? "",
  tyBoBoxOFTAddress: import.meta.env.VITE_TYBOBOX_OFT_ADDRESS ?? "",
  apiBase:     "/api/tybobox",
  duneDashboardUrl: import.meta.env.VITE_DUNE_DASHBOARD_URL ?? "https://dune.com/tybobox",
  vincentAppId: parseInt(import.meta.env.VITE_VINCENT_APP_ID ?? "0"),
} as const;

export type Config = typeof config;
