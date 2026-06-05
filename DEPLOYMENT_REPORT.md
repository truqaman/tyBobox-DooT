# tyBoBox Deployment Report

_Fill in this file after completing each deployment step._

## Contract Addresses

| Network | Contract | Address | Explorer |
|---------|---------|---------|---------|
| Hardhat (local) | TyBoBox | — | — |
| Polygon zkEVM Cardona (testnet) | TyBoBox | `FILL_AFTER_DEPLOY` | [Cardona Explorer](https://cardona-zkevm.polygonscan.com/address/FILL) |
| Polygon zkEVM Cardona (testnet) | TyBoBoxOFT | `FILL_AFTER_DEPLOY` | — |
| Polygon zkEVM Mainnet | TyBoBox | `FILL_AFTER_DEPLOY` | [zkEVM Explorer](https://zkevm.polygonscan.com/address/FILL) |
| Polygon zkEVM Mainnet | TyBoBoxOFT | `FILL_AFTER_DEPLOY` | — |

## Frontend

| Environment | URL |
|-------------|-----|
| Development | http://localhost:3000 |
| Production  | `FILL_AFTER_DEPLOY` |

## DUNE Dashboard

| Dashboard | URL |
|-----------|-----|
| tyBoBox Protocol Analytics | `FILL_AFTER_DEPLOY` |

## Deployment Checklist

### 1. Environment setup
- [ ] Copy `.env.example` → `.env`
- [ ] Fill in `ALCHEMY_API_KEY`
- [ ] Fill in `MAGIC_PUBLISHABLE_KEY`
- [ ] Fill in `SEQUENCE_PROJECT_KEY`
- [ ] Fill in `GELATO_API_KEY`
- [ ] Fill in `GETBLOCK_RPC_URL`
- [ ] Fill in `DEPLOYER_PRIVATE_KEY` (funded wallet)
- [ ] Fill in `RELAYER_PRIVATE_KEY` (funded with testnet MATIC for gas)
- [ ] Fill in `FEE_RECIPIENT`

### 2. Contracts — local
```bash
cd contracts
pnpm install
pnpm run node          # terminal 1 (keeps running)
pnpm run deploy:local  # terminal 2
```

### 3. Contracts — testnet (Polygon zkEVM Cardona)
```bash
# Fund deployer with Cardona MATIC from https://faucet.polygon.technology
cd contracts
pnpm run deploy:testnet
# Copy TyBoBox address to VITE_TYBOBOX_ADDRESS and TYBOBOX_CONTRACT_ADDRESS in .env
```

### 4. Contracts — mainnet (Polygon zkEVM via GetBlock)
```bash
# Set GETBLOCK_RPC_URL in .env
cd contracts
pnpm run deploy:mainnet
```

### 5. Backend API
```bash
# From workspace root:
pnpm --filter @workspace/api-server run dev
# Server starts on http://localhost:5000
```

### 6. Frontend
```bash
pnpm --filter @workspace/frontend run dev
# App starts on http://localhost:3000
```

### 7. Docker (all-in-one)
```bash
cp .env.example .env   # fill in your keys
docker compose up      # starts postgres + hardhat + api + frontend
```

### 8. Alchemy Webhooks
1. Go to Alchemy Dashboard → Notify → Create Webhook
2. Set URL: `https://your-domain.com/api/tybobox/webhooks/alchemy`
3. Choose **ADDRESS_ACTIVITY**, add your TyBoBox contract address
4. Copy signing key → `ALCHEMY_WEBHOOK_SECRET` in `.env`

### 9. Gelato auto-rebalance
```bash
# After vault deployment:
curl -X POST http://localhost:5000/api/tybobox/gelato/tasks \
  -H "Content-Type: application/json" \
  -d '{"name":"tyBoBox Rebalance","chainId":"2442","targetContract":"YOUR_VAULT_ADDRESS","interval":3600}'
```

### 10. DUNE Dashboard
- Follow `dune/README.md` to create the dashboard
- Set `VITE_DUNE_DASHBOARD_URL` in `.env`

### 11. LayerZero OFT (cross-chain)
- Deploy TyBoBoxOFT on each destination chain
- Call `setPeer()` to link source and destination OFT contracts
- Fund source OFT with LayerZero endpoint fees

## API Endpoints Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/healthz` | Health check |
| POST | `/api/tybobox/boxes` | Register a created box |
| GET | `/api/tybobox/boxes` | List boxes (filter by sender) |
| GET | `/api/tybobox/boxes/:boxId` | Get a single box |
| POST | `/api/tybobox/boxes/:boxId/claim` | Mark box claimed |
| POST | `/api/tybobox/boxes/commitment` | Compute commitment |
| POST | `/api/tybobox/boxes/boxid` | Compute boxId |
| POST | `/api/tybobox/relay/claim` | **Gasless claim via relayer** |
| GET | `/api/tybobox/relay/status/:txHash` | Check relay tx status |
| POST | `/api/tybobox/relay/estimate` | Estimate claim gas |
| POST | `/api/tybobox/webhooks/alchemy` | Alchemy Notify handler |
| POST | `/api/tybobox/webhooks/sequence` | Sequence relayer callback |
| POST | `/api/tybobox/webhooks/gelato` | Gelato task callback |
| POST | `/api/tybobox/gelato/tasks` | Create Gelato task |
| GET | `/api/tybobox/gelato/tasks` | List Gelato tasks |
| GET | `/api/tybobox/gelato/tasks/:taskId` | Get task details |
| DELETE | `/api/tybobox/gelato/tasks/:taskId` | Cancel Gelato task |

## Contract Interface Summary

```solidity
// Create a gift (ERC-20)
function createBox(bytes32 boxId, address token, uint256 amount, bytes32 commitment, uint64 expiresAt) external

// Create a gift (native MATIC/ETH)
function createNativeBox(bytes32 boxId, bytes32 commitment, uint64 expiresAt) external payable

// Claim a gift (gasless — call via relayer)
function claimBox(bytes32 boxId, bytes32 secret, address recipient) external

// Reclaim expired gift
function refundBox(bytes32 boxId) external

// Utilities
function computeCommitment(bytes32 secret, address recipient) external pure returns (bytes32)
function computeBoxId(address sender, uint256 nonce) external pure returns (bytes32)
function getBox(bytes32 boxId) external view returns (GiftBox memory)
```

## Security Notes

- `DEPLOYER_PRIVATE_KEY` and `RELAYER_PRIVATE_KEY` must NEVER be committed to version control
- The relayer wallet should hold minimal MATIC (just enough for gas)
- Alchemy webhook signature verification is enforced in production (`NODE_ENV=production`)
- Protocol fee is capped at 10% in the contract (`InvalidFee` revert if exceeded)
- ReentrancyGuard and Pausable are active on all state-changing functions
- Nullifiers prevent double-claim replay attacks

## Test Coverage

```bash
cd contracts
pnpm run coverage
# Target: > 90% line coverage
```

Tested scenarios:
- ✅ createBox (ERC-20): happy path, duplicate boxId, zero amount, empty commitment
- ✅ createNativeBox: happy path, zero value
- ✅ claimBox (ERC-20): correct secret, wrong secret, double claim, expired, fee split
- ✅ claimBox (native): full native transfer
- ✅ refundBox: after expiry, before expiry, wrong caller
- ✅ Admin: fee update, fee cap, access control, pause/unpause
- ✅ computeCommitment: on-chain vs off-chain parity
