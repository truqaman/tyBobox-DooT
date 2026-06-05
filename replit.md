# tyBoBox — Crypto Gift Boxes

A gasless crypto gift box protocol on Polygon zkEVM. Senders lock ERC-20 tokens or MATIC behind a ZK commitment. Recipients claim gifts without paying gas (Sequence relayer / Alchemy Paymaster).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/frontend run dev` — run the frontend (port from env)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `cd contracts && pnpm run node` — start local Hardhat node
- `cd contracts && pnpm run test` — run smart contract test suite
- `cd contracts && pnpm run coverage` — contract test coverage (target >90%)
- `cd contracts && pnpm run deploy:local` — deploy to Hardhat node
- `cd contracts && pnpm run deploy:testnet` — deploy to Polygon zkEVM Cardona
- `cd contracts && pnpm run deploy:mainnet` — deploy via GetBlock to Polygon zkEVM mainnet
- Required env: `DATABASE_URL` — Postgres connection string (see .env.example)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod, drizzle-zod
- Contracts: Solidity 0.8.24, Hardhat, OpenZeppelin v5
- Frontend: React + Vite + TailwindCSS v4, React Query, ethers v6
- Build: esbuild (CJS bundle)

## Where things live

- `contracts/src/TyBoBox.sol` — core gift box contract (ZK commitment, claim, refund)
- `contracts/src/TyBoBoxYieldVault.sol` — yield strategy wrapper (Gelato-managed)
- `contracts/src/TyBoBoxOFT.sol` — LayerZero cross-chain OFT
- `contracts/test/TyBoBox.test.ts` — Hardhat/Chai test suite
- `contracts/scripts/deploy.ts` — multi-network deploy script
- `contracts/hardhat.config.ts` — network config (local, Cardona, mainnet via GetBlock)
- `artifacts/api-server/src/routes/tybobox/` — all tyBoBox API routes
- `artifacts/frontend/src/` — React frontend (pages, hooks, lib)
- `artifacts/frontend/src/lib/tybobox.ts` — contract interaction utilities
- `artifacts/frontend/src/lib/magic.ts` — Magic.link auth stub (install magic-sdk for prod)
- `lib/api-spec/openapi.yaml` — OpenAPI spec
- `dune/queries.sql` — 5 DUNE analytics queries
- `dune/README.md` — DUNE dashboard setup instructions
- `.env.example` — all environment variable documentation
- `DEPLOYMENT_REPORT.md` — deployment checklist + address table

## Architecture decisions

- ZK commitment = keccak256(secret || recipient): secret is stored only in the claim URL, never on-chain. Anyone with the URL can claim to any address they specify.
- Nullifiers (keccak256(boxId || secret)) prevent replay attacks even if the same secret is reused across different boxes.
- Relayer pattern: backend wallet pays gas → truly gasless UX. Replace with Alchemy Paymaster for full AA.
- Magic.link SDK removed from frontend install (transitive dep blocked in Replit env). The lib/magic.ts is a complete stub — install magic-sdk separately in production.
- Frontend runs independently of contracts — works in demo mode without a deployed contract.

## Product

- Create: lock ERC-20 or native MATIC in a gift box with a ZK commitment. Get QR code + URL.
- Claim: recipient scans QR or opens URL, provides their address, claims gaslessly via backend relayer.
- Refund: sender reclaims after expiry if unclaimed.
- Dashboard: sender sees all their gift boxes with status and links to explorer.
- Cross-chain: LayerZero OFT wrapper lets gifts be received on any supported chain.
- Yield: TyBoBoxYieldVault earns yield on unclaimed gifts (Gelato-automated rebalancing).

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Magic.link SDK (`magic-sdk`) must be installed separately in prod: `pnpm --filter @workspace/frontend add magic-sdk`. The current stub in `src/lib/magic.ts` handles the demo mode gracefully.
- Contract address must be set in `.env` (`VITE_TYBOBOX_ADDRESS`) before the create/claim flows work end-to-end.
- Relayer wallet (`RELAYER_PRIVATE_KEY`) must be funded with MATIC for the gasless claim relay to work.
- Alchemy webhook signature is only enforced when `NODE_ENV=production`.
- Run `cd contracts && pnpm install` separately — contracts are not in the pnpm workspace.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `DEPLOYMENT_REPORT.md` for the full deployment checklist
- See `dune/README.md` for DUNE dashboard setup
