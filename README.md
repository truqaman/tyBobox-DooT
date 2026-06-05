# tyBoBox — Crypto Gift Boxes

> Send ERC-20 tokens or MATIC as surprise gifts on Polygon. Recipients claim gaslessly — no wallet required.

**Live at:** [fill after deployment]  
**DUNE Dashboard:** [fill after deployment]  
**Testnet contract:** [fill after deployment]

---

## What is tyBoBox?

tyBoBox is a gasless crypto gift box protocol on Polygon zkEVM. Senders lock tokens behind a ZK commitment (keccak256 secret + recipient). The recipient gets a QR code or URL containing the encrypted secret. Claiming is free — a backend relayer (Alchemy Paymaster / Sequence relayer) sponsors the gas.

```
Sender → locks tokens on-chain → gets QR code
         ↓
Recipient scans QR → backend relayer claims → tokens arrive (gas-free)
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Smart contracts | Solidity 0.8.24, Hardhat |
| L2 network | Polygon zkEVM (Cardona testnet + mainnet) |
| Account abstraction | Alchemy Light Account + Paymaster |
| Email wallet | Magic.link (embedded wallet) |
| Gasless relay | Sequence SDK relayer |
| Mainnet RPC | GetBlock dedicated endpoint |
| Automation | Gelato (yield vault rebalancing) |
| Cross-chain | LayerZero V2 OFT |
| Analytics | DUNE (5 queries, operator dashboard) |
| Backend | Express 5, TypeScript |
| Frontend | React + Vite + TailwindCSS |
| Database | PostgreSQL + Drizzle ORM |
| Infrastructure | Docker Compose |

---

## Quick Start

### Option A: Docker (recommended)

```bash
cp .env.example .env
# Edit .env — add your Alchemy key and Magic publishable key at minimum
docker compose up
```

- Frontend: http://localhost:3000
- API: http://localhost:5000
- Hardhat node: http://localhost:8545

### Option B: Manual

**Prerequisites:** Node.js 20+, pnpm 9+, PostgreSQL

```bash
# 1. Install
pnpm install

# 2. Configure
cp .env.example .env   # fill in your keys

# 3. Start Hardhat node
cd contracts && pnpm run node

# 4. Deploy contracts (new terminal)
cd contracts && pnpm run deploy:local

# 5. Copy TyBoBox address to .env
# TYBOBOX_CONTRACT_ADDRESS=0x...
# VITE_TYBOBOX_ADDRESS=0x...

# 6. Start API
pnpm --filter @workspace/api-server run dev

# 7. Start frontend
pnpm --filter @workspace/frontend run dev
```

---

## Project Structure

```
tyBoBox/
├── contracts/                  # Solidity contracts + Hardhat
│   ├── src/
│   │   ├── TyBoBox.sol         # Core gift box logic
│   │   ├── TyBoBoxYieldVault.sol  # Yield strategy wrapper
│   │   ├── TyBoBoxOFT.sol      # LayerZero cross-chain OFT
│   │   └── MockERC20.sol       # Test token
│   ├── test/
│   │   └── TyBoBox.test.ts     # >90% coverage test suite
│   ├── scripts/
│   │   └── deploy.ts           # Multi-network deployment script
│   └── hardhat.config.ts       # Network config (local, testnet, mainnet)
│
├── artifacts/
│   ├── api-server/             # Express backend
│   │   └── src/routes/tybobox/
│   │       ├── boxes.ts        # Box CRUD + commitment utils
│   │       ├── relay.ts        # Gasless claim relayer
│   │       ├── webhooks.ts     # Alchemy / Sequence / Gelato webhooks
│   │       └── gelato.ts       # Gelato task management
│   └── frontend/               # React + Vite frontend
│       └── src/
│           ├── pages/          # Home, Login, Create, Claim, Dashboard
│           ├── components/     # Layout, QRCode, StatusBadge
│           ├── hooks/          # useAuth, useBoxes
│           └── lib/            # config, magic, tybobox utils
│
├── dune/
│   ├── queries.sql             # 5 DUNE analytics queries
│   └── README.md               # How to set up the dashboard
│
├── docker-compose.yml          # One-click local stack
├── .env.example                # Environment template
├── DEPLOYMENT_REPORT.md        # Post-deployment checklist + addresses
└── AGENT_SKILL.md              # Agent skill descriptor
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
  └─ verifies: commitment matches
  └─ verifies: not expired, not already claimed
  └─ records nullifier (replay protection)
  └─ transfers tokens minus protocol fee
  └─ emits BoxClaimed

refundBox(boxId)
  └─ only after expiry
  └─ only by original sender
  └─ emits BoxRefunded
```

### TyBoBoxYieldVault.sol

Wraps any yield strategy (Aave, Compound) to earn yield on unclaimed tokens. Gelato automation triggers rebalancing.

### TyBoBoxOFT.sol

LayerZero V2 OFT wrapper. Mints a claim ticket when a box is created, burns it and bridges when recipient wants to receive on another chain.

---

## Gasless Claim Flow

```
Recipient clicks claim link
        ↓
Frontend sends POST /api/tybobox/relay/claim
        ↓
Backend relayer wallet signs & submits tx
        ↓
claimBox() executes on-chain (relayer pays gas)
        ↓
Tokens arrive in recipient's wallet
        ↓
Alchemy webhook fires → backend marks box claimed
```

---

## Deployment

See **DEPLOYMENT_REPORT.md** for the full checklist and post-deployment addresses.

| Command | Description |
|---------|-------------|
| `cd contracts && pnpm run deploy:local` | Deploy to Hardhat node |
| `cd contracts && pnpm run deploy:testnet` | Deploy to Polygon zkEVM Cardona |
| `cd contracts && pnpm run deploy:mainnet` | Deploy to Polygon zkEVM Mainnet (GetBlock) |
| `cd contracts && pnpm run test` | Run test suite |
| `cd contracts && pnpm run coverage` | Coverage report (target >90%) |

---

## Required API Keys

See `.env.example` for all variables. Minimum for local development:

- `VITE_MAGIC_PUBLISHABLE_KEY` — from [Magic Dashboard](https://dashboard.magic.link)
- `ALCHEMY_API_KEY` — from [Alchemy Dashboard](https://dashboard.alchemy.com)
- `RELAYER_PRIVATE_KEY` — wallet funded with MATIC for gas

---

## Security

- All state-changing functions use `ReentrancyGuard`
- Contract is `Pausable` (owner can halt in emergency)
- Nullifiers prevent double-claim replay attacks
- Protocol fee is hard-capped at 10% in contract
- Alchemy webhook signature HMAC-SHA256 verified in production
- Relayer wallet should hold minimal MATIC (just enough for gas)

---

## DUNE Analytics

5 queries covering:
1. Daily gift flow (creates vs claims)
2. Protocol revenue by token
3. Time-to-claim histogram
4. Top senders leaderboard
5. Claim/refund/active breakdown

See `dune/README.md` for setup instructions.

---

## License

MIT
