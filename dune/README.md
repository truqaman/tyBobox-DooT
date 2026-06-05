# DUNE Dashboard Setup

## Steps

1. Go to [https://dune.com](https://dune.com) and create an account.
2. Create a new dashboard named **"tyBoBox Protocol"**.
3. For each query in `queries.sql`:
   - Click **New Query**
   - Paste the SQL, replacing `YOUR_CONTRACT_ADDRESS` with your deployed contract address
   - Select network: **Polygon zkEVM** (or **Polygon** for PoS)
   - Run and save
   - Add to the tyBoBox dashboard

## Recommended Chart Layout

| Query | Chart Type | Title |
|-------|-----------|-------|
| Query 1 | Line chart | Gift Flow (Created vs Claimed) |
| Query 2 | Stacked bar | Protocol Revenue by Token |
| Query 3 | Bar histogram | Time-to-Claim Distribution |
| Query 4 | Table | Top Senders Leaderboard |
| Query 5 | Donut | Outcome Breakdown |

## Event Topics

After deployment, get the actual topic hashes:

```bash
cd contracts
npx hardhat console --network polygonZkEvmTestnet
> const f = await ethers.getContractFactory("TyBoBox")
> f.interface.getEvent("BoxCreated").topicHash
> f.interface.getEvent("BoxClaimed").topicHash
> f.interface.getEvent("BoxRefunded").topicHash
```

Replace the `topic0 = 0x  --` placeholders in the queries with these values.

## Setting the dashboard URL

Once published, set `VITE_DUNE_DASHBOARD_URL` in `.env` to your dashboard URL.
