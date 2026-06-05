import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config({ path: "../.env" });

const ALCHEMY_API_KEY    = process.env.ALCHEMY_API_KEY    ?? "";
const GETBLOCK_RPC_URL   = process.env.GETBLOCK_RPC_URL   ?? "";
const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY ?? "0x" + "0".repeat(64);

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true,
    },
  },
  paths: {
    sources:  "./src",
    tests:    "./test",
    cache:    "./cache",
    artifacts: "./artifacts-hardhat",
  },
  networks: {
    // ── Local ──────────────────────────────────────────────────────────────
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    // ── Polygon zkEVM testnet (Cardona) via Alchemy ─────────────────────
    polygonZkEvmTestnet: {
      url: ALCHEMY_API_KEY
        ? `https://polygonzkevm-cardona.g.alchemy.com/v2/${ALCHEMY_API_KEY}`
        : "https://rpc.cardona.zkevm-rpc.com",
      chainId: 2442,
      accounts: [DEPLOYER_PRIVATE_KEY],
    },
    // ── Polygon zkEVM mainnet via GetBlock ───────────────────────────────
    polygonZkEvmMainnet: {
      url: GETBLOCK_RPC_URL || "https://rpc.ankr.com/polygon_zkevm",
      chainId: 1101,
      accounts: [DEPLOYER_PRIVATE_KEY],
    },
    // ── Polygon PoS testnet (Amoy) ───────────────────────────────────────
    polygonAmoy: {
      url: ALCHEMY_API_KEY
        ? `https://polygon-amoy.g.alchemy.com/v2/${ALCHEMY_API_KEY}`
        : "https://rpc-amoy.polygon.technology",
      chainId: 80002,
      accounts: [DEPLOYER_PRIVATE_KEY],
    },
    // ── Polygon PoS mainnet ─────────────────────────────────────────────
    polygon: {
      url: ALCHEMY_API_KEY
        ? `https://polygon-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`
        : "https://polygon-rpc.com",
      chainId: 137,
      accounts: [DEPLOYER_PRIVATE_KEY],
    },
  },
  etherscan: {
    apiKey: {
      polygon:              process.env.POLYGONSCAN_API_KEY ?? "",
      polygonAmoy:          process.env.POLYGONSCAN_API_KEY ?? "",
      polygonZkEvm:         process.env.POLYGONSCAN_API_KEY ?? "",
      polygonZkEvmTestnet:  process.env.POLYGONSCAN_API_KEY ?? "",
    },
    customChains: [
      {
        network: "polygonZkEvmTestnet",
        chainId: 2442,
        urls: {
          apiURL:  "https://api-cardona-zkevm.polygonscan.com/api",
          browserURL: "https://cardona-zkevm.polygonscan.com",
        },
      },
      {
        network: "polygonZkEvmMainnet",
        chainId: 1101,
        urls: {
          apiURL:  "https://api-zkevm.polygonscan.com/api",
          browserURL: "https://zkevm.polygonscan.com",
        },
      },
    ],
  },
  gasReporter: {
    enabled:  process.env.REPORT_GAS === "true",
    currency: "USD",
  },
};

export default config;
