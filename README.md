# tyBoBox — Crypto Gift Boxes 🎁

> Send ERC-20 tokens or MATIC as surprise gifts on Polygon zkEVM. Recipients claim gaslessly — no wallet required. AI agents can operate under policy-enforced spending limits via **Vincent (Lit Protocol)**.

**Live at:** [fill after deployment]  
**DUNE Dashboard:** [fill after deployment]  
**Testnet contract:** [fill after deployment]

---

## What is tyBoBox?

tyBoBox is a gasless crypto gift-box protocol on **Polygon zkEVM**. Senders lock tokens behind a ZK commitment (`keccak256(secret ‖ recipient)`). The recipient gets a QR code or URL containing the secret. Claiming is free — a backend relayer sponsors the gas.

```
Sender → locks tokens on-chain → gets QR code / URL
         ↓
Recipient scans QR → backend relayer claims → tokens arrive (gas-free)
```

As a **Vincent app**, tyBoBox also supports AI-agent wallets: agents can create and claim gift boxes under user-defined spending policies enforced by the Lit Protocol network.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | pnpm workspaces, Node.js 24, TypeScript 5.9 |
| Smart contracts | Solidity 0.8.24, Hardhat, OpenZeppelin v5 |
| L2 network | Polygon zkEVM (Cardona testnet + mainnet) |
| Account abstraction | Alchemy Light Account + Paymaster |
| Email wallet | Magic.link (embedded wallet) |
| AI agent wallet | **Vincent / Lit Protocol** (`@lit-protocol/vincent-app-sdk`) |
| Gasless relay | Sequence SDK relayer |
| Mainnet RPC | GetBlock dedicated endpoint |
| Automation | Gelato (yield vault rebalancing) |
| Cross-chain | LayerZero V2 OFT |
| Analytics | DUNE (5 queries, operator dashboard) |
| Backend | Express 5, TypeScript, Zod |
| Frontend | React 19 + Vite + TailwindCSS v4 |
| Database | PostgreSQL + Drizzle ORM |

---

## Project Structure

```
tyBobox-DooT/
├── contracts/                    # Solidity contracts + Hardhat
│   ├── src/
│   │   ├── TyBoBox.sol           # Core gift box (ZK commitment, claim, refund)
│   │   ├── TyBoBoxYieldVault.sol # Yield strategy wrapper (Gelato-managed)
│   │   └── TyBoBoxOFT.sol        # LayerZero cross-chain OFT
│   ├── test/TyBoBox.test.ts      # >90% coverage test suite
│   └── scripts/deploy.ts         # Multi-network deploy script
│
├── artifacts/
│   ├── tybobox-app/              # React + Vite frontend
│   │   └── src/
│   │       ├── pages/            # Home, Login, Create, Claim, Dashboard, Vincent
│   │       ├── hooks/            # useAuth, useBoxes, useIndexed, useVincent ✨
│   │       └── lib/              # tybobox.ts, magic.ts, vincent.ts ✨, config.ts
│   └── api-server/               # Express 5 API
│       └── src/
│           ├── routes/
│           │   ├── tybobox/      # Boxes, relay, webhooks, gelato
│           │   └── vincent.ts    # Vincent JWT verify + config ✨
│           └── lib/              # indexer, logger, db
│
├── lib/
│   ├── db/                       # Drizzle schema + migrations
│   └── api-spec/                 # OpenAPI YAML + codegen
├── dune/                         # 5 Dune analytics queries
├── .env.example                  # All environment variables documented
└── DEPLOYMENT_REPORT.md          # Deployment checklist + address table
```

---

## Quick Start

### Prerequisites
Node.js 24+, pnpm 10+, PostgreSQL

### Install
```bash
pnpm install
cd contracts && pnpm install
```

### Configure
```bash
cp .env.example .env
# Required minimum:
#   DATABASE_URL, RELAYER_PRIVATE_KEY, VITE_TYBOBOX_ADDRESS
#   VITE_MAGIC_PUBLISHABLE_KEY, ALCHEMY_API_KEY
```

### Develop
```bash
# API server (port 5000)
pnpm --filter @workspace/api-server run dev

# Frontend (port from env)
pnpm --filter @workspace/frontend run dev
```

### Contracts
```bash
cd contracts
pnpm run node            # local Hardhat node
pnpm run test            # test suite (target >90% coverage)
pnpm run deploy:local    # deploy to Hardhat
pnpm run deploy:testnet  # deploy to Polygon zkEVM Cardona
pnpm run deploy:mainnet  # deploy via GetBlock to mainnet
```

---

## Smart Contract Architecture

### TyBoBox.sol (core)

```
createBox / createNativeBox
  └─ locks tokens
  └─ stores commitment = keccak256(secret || recipient)
  └─ emits BoxCreated

claimBox(boxId, secret, recipient)
  └─ verifies commitment matches
  └─ verifies: not expired, not already claimed
  └─ records nullifier (replay protection)
  └─ transfers tokens minus protocol fee
  └─ emits BoxClaimed

refundBox(boxId)
  └─ only after expiry, only by sender
  └─ emits BoxRefunded
```

### TyBoBoxYieldVault.sol
Wraps any yield strategy (Aave, Compound) to earn yield on unclaimed tokens. Gelato automation triggers periodic rebalancing.

### TyBoBoxOFT.sol
LayerZero V2 OFT wrapper. Mints a claim ticket on box creation; burns and bridges it when the recipient wants to receive on another chain.

---

## Gasless Claim Flow

```
Recipient clicks claim link
        ↓
Frontend → POST /api/tybobox/relay/claim
        ↓
Backend relayer wallet signs & submits tx
        ↓
claimBox() executes on-chain (relayer pays gas)
        ↓
Tokens arrive in recipient's wallet
        ↓
Alchemy webhook → backend marks box as claimed
```

---

## Vincent AI Agent Integration ✨

tyBoBox is a registered **Vincent app** — AI agents can create and claim gift boxes under user-defined spending policies enforced by the Lit Protocol network.

### How it works

1. **User authorizes** — visits `/vincent`, clicks "Authorize via Vincent", sets policies on the Vincent connect page.
2. **JWT issued** — Vincent redirects back with a signed JWT scoped to this app.
3. **Agent acts** — AI agent uses the JWT + a delegatee signer to call `POST /api/vincent/verify` and execute Vincent Abilities.
4. **Policy enforced** — Lit Protocol network enforces all policies before any tx is signed.

### Vincent endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/vincent/verify` | Verify a Vincent JWT → return decoded payload |
| `GET` | `/api/vincent/config` | Return Vincent app config (appId, network, delegatee) |

### Setup

```bash
# .env
VITE_VINCENT_APP_ID=<your-vincent-app-id>      # frontend: enables Vincent UI
VINCENT_APP_ID=<your-vincent-app-id>           # backend: config endpoint
VINCENT_DELEGATEE_ADDRESS=<delegatee-address>  # agent's delegatee wallet
VINCENT_NETWORK=datil                          # datil-dev for testing
```

Get your App ID from the [Vincent Dashboard](https://dashboard.heyvincent.ai).

---

## All Environment Variables

See [`.env.example`](.env.example) for full documentation. Key vars:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `RELAYER_PRIVATE_KEY` | Funded MATIC wallet for gasless claims |
| `VITE_TYBOBOX_ADDRESS` | Deployed TyBoBox contract address |
| `TYBOBOX_CONTRACT_ADDRESS` | Same, server-side |
| `VITE_MAGIC_PUBLISHABLE_KEY` | Magic.link for email-based auth |
| `ALCHEMY_API_KEY` | Webhooks + gas estimation |
| `VITE_VINCENT_APP_ID` | Vincent App ID (enables AI agent auth) |
| `VINCENT_APP_ID` | Server-side Vincent App ID |
| `VINCENT_DELEGATEE_ADDRESS` | Agent delegatee wallet |
| `VINCENT_NETWORK` | `datil` (mainnet) or `datil-dev` (testnet) |

---

## Security

- All state-changing contract functions use `ReentrancyGuard`
- Contract is `Pausable` (owner can halt in emergency)
- Nullifiers prevent double-claim replay attacks
- Protocol fee hard-capped at 10% in contract
- Alchemy webhook HMAC-SHA256 verified in production
- Vincent JWTs are cryptographically verified against Lit Protocol network
- Relayer wallet should hold minimal MATIC (just enough for gas)

---

## Analytics

5 Dune queries pre-built in [`dune/queries.sql`](dune/queries.sql):

1. Daily gift flow (creates vs claims)
2. Protocol revenue by token
3. Time-to-claim histogram
4. Top senders leaderboard
5. Claim / refund / active box breakdown

See [`dune/README.md`](dune/README.md) for dashboard setup instructions.

---

## Deployment

See [`DEPLOYMENT_REPORT.md`](DEPLOYMENT_REPORT.md) for the full checklist and contract addresses.

---

## License

MIT
