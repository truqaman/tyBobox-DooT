import { useState, useEffect } from "react";

// ── Mock data ──────────────────────────────────────────────────────────────────
const MOCK_STATS = {
  totalBoxes: 142,
  totalClaimed: 89,
  totalRefunded: 11,
  totalUnclaimed: 42,
  totalVolumeWei: "184200000000000000000", // 184.2 ETH
  totalFeesWei:    "1842000000000000000",   // 1.842 ETH
  lastBlock: 7_382_104,
  isRunning: true,
};

const MOCK_BOXES = [
  { boxId: "0xa1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2", sender: "0xf39F...2266", amount: "5000000000000000000", token: "0x0000000000000000000000000000000000000000", claimed: false, refunded: false, expiresAt: 0, createdAt: Date.now()/1000 - 3600, createdTx: "0xabc" },
  { boxId: "0xb2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3", sender: "0xf39F...2266", amount: "25000000000000000000", token: "0x0000000000000000000000000000000000000000", claimed: true, refunded: false, expiresAt: 0, createdAt: Date.now()/1000 - 86400, recipient: "0xaB5A...3f12", createdTx: "0xdef" },
  { boxId: "0xc3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4", sender: "0xf39F...2266", amount: "1000000000000000000", token: "0xA0b8...6EB48", claimed: false, refunded: true, expiresAt: Date.now()/1000 - 100, createdAt: Date.now()/1000 - 172800, createdTx: "0xghi" },
];

const MOCK_ACTIVITY = [
  { kind: "BoxClaimed",  summary: "Box claimed by 0xaB5A…3f12 · net 24.75 ETH/MATIC",   timestamp: Date.now()/1000 - 120,   txHash: "0x001", blockNumber: 7382104 },
  { kind: "BoxCreated",  summary: "Box created by 0xf39F…2266 · 5.0000 ETH/MATIC",       timestamp: Date.now()/1000 - 3600,  txHash: "0x002", blockNumber: 7382044 },
  { kind: "BoxCreated",  summary: "Box created by 0x70a0…8fC2 · 0.5000 ETH/MATIC",       timestamp: Date.now()/1000 - 7200,  txHash: "0x003", blockNumber: 7381944 },
  { kind: "BoxRefunded", summary: "Box refunded to 0xf39F…2266 · 1.0000 ETH/MATIC",      timestamp: Date.now()/1000 - 14400, txHash: "0x004", blockNumber: 7381750 },
  { kind: "BoxClaimed",  summary: "Box claimed by 0x90F7…d44E · net 9.9 ETH/MATIC",      timestamp: Date.now()/1000 - 21600, txHash: "0x005", blockNumber: 7381600 },
  { kind: "BoxCreated",  summary: "Box created by 0x23c8…A12F · 100.0000 ETH/MATIC",     timestamp: Date.now()/1000 - 28800, txHash: "0x006", blockNumber: 7381400 },
];

// ── Helpers ────────────────────────────────────────────────────────────────────
function timeAgo(ts: number): string {
  const d = Math.floor(Date.now() / 1000 - ts);
  if (d < 60) return `${d}s ago`;
  if (d < 3600) return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}
function formatWei(wei: string): string {
  try { return (Number(BigInt(wei)) / 1e18).toFixed(4); } catch { return "?"; }
}
function shortenAddr(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0,6)}…${addr.slice(-4)}` : addr;
}

const eventIcon: Record<string, string> = {
  BoxCreated: "📦", BoxClaimed: "✅", BoxRefunded: "↩️",
};

type BoxStatus = "claimed" | "refunded" | "expired" | "unclaimed";

function getStatus(b: typeof MOCK_BOXES[0]): BoxStatus {
  if (b.claimed) return "claimed";
  if (b.refunded) return "refunded";
  if (b.expiresAt && b.expiresAt < Date.now()/1000) return "expired";
  return "unclaimed";
}

const statusBadge: Record<BoxStatus, string> = {
  claimed:   "bg-green-500/20 text-green-300 border-green-500/30",
  refunded:  "bg-gray-500/20  text-gray-300  border-gray-500/30",
  expired:   "bg-red-500/20   text-red-300   border-red-500/30",
  unclaimed: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
};

// ── Component ──────────────────────────────────────────────────────────────────
export function Dashboard() {
  const [block, setBlock] = useState(MOCK_STATS.lastBlock);
  const [tick, setTick] = useState(0);

  // Simulate live block updates
  useEffect(() => {
    const id = setInterval(() => {
      setBlock(b => b + 1);
      setTick(t => t + 1);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const claimPct = Math.round((MOCK_STATS.totalClaimed / MOCK_STATS.totalBoxes) * 100);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0a0a0f", color: "#f0f0f8", fontFamily: "Inter, system-ui, sans-serif" }}>

      {/* Nav */}
      <nav style={{ background: "rgba(10,10,15,0.9)", borderBottom: "1px solid rgba(139,92,246,0.25)" }}
           className="sticky top-0 z-10 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🎁</span>
          <span className="font-bold text-lg" style={{ background: "linear-gradient(135deg,#8b5cf6,#ec4899)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>tyBoBox</span>
        </div>
        <div className="hidden sm:flex items-center gap-6 text-sm text-gray-400">
          <span className="text-purple-300 font-medium">Dashboard</span>
          <span className="hover:text-gray-200 cursor-pointer">Create</span>
          <span className="hover:text-gray-200 cursor-pointer">Claim</span>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: 99, padding: "4px 12px", color: "#34d399" }}>
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
          Live · block {block.toLocaleString()}
        </div>
      </nav>

      <div className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 flex flex-col gap-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-sm text-gray-500 font-mono mt-0.5">0xf39F…2266</p>
          </div>
          <button className="text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
                  style={{ background: "linear-gradient(135deg,#8b5cf6,#ec4899)", boxShadow: "0 0 20px rgba(139,92,246,0.4)" }}>
            + New Gift
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Boxes",   value: MOCK_STATS.totalBoxes,    color: "#fff" },
            { label: "Claimed",       value: MOCK_STATS.totalClaimed,   color: "#4ade80" },
            { label: "Unclaimed",     value: MOCK_STATS.totalUnclaimed, color: "#facc15" },
            { label: "Protocol Fees", value: `${formatWei(MOCK_STATS.totalFeesWei)} ETH`, color: "#a78bfa", sm: true },
          ].map(s => (
            <div key={s.label} className="rounded-2xl p-4 text-center" style={{ background: "rgba(26,26,40,0.7)", border: "1px solid rgba(139,92,246,0.15)" }}>
              <div className={`font-bold ${s.sm ? "text-xl" : "text-3xl"}`} style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs text-gray-400 mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Volume bar */}
        <div className="rounded-2xl p-4" style={{ background: "rgba(26,26,40,0.7)", border: "1px solid rgba(139,92,246,0.15)" }}>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-400">Total Volume Locked</span>
            <span className="text-white font-semibold">{formatWei(MOCK_STATS.totalVolumeWei)} ETH/MATIC</span>
          </div>
          <div className="w-full h-2 rounded-full" style={{ background: "#1a1a28" }}>
            <div className="h-full rounded-full transition-all duration-1000"
                 style={{ background: "linear-gradient(90deg,#8b5cf6,#ec4899)", width: `${claimPct}%` }} />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-1.5">
            <span>{MOCK_STATS.totalClaimed} claimed ({claimPct}%)</span>
            <span>{MOCK_STATS.totalUnclaimed} unclaimed</span>
          </div>
        </div>

        {/* Main grid */}
        <div className="grid lg:grid-cols-5 gap-5">

          {/* My boxes */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">My Gift Boxes</h2>
              <span className="text-xs text-gray-500">from on-chain events</span>
            </div>
            {MOCK_BOXES.map(box => {
              const status = getStatus(box);
              return (
                <div key={box.boxId} className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "rgba(26,26,40,0.7)", border: "1px solid rgba(139,92,246,0.15)" }}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-gray-500">{shortenAddr(box.boxId)}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusBadge[status]}`}>{status}</span>
                    </div>
                    <div className="text-sm font-medium text-white mt-1">
                      {formatWei(box.amount)} <span className="text-xs text-gray-500">{box.token === "0x0000000000000000000000000000000000000000" ? "MATIC" : shortenAddr(box.token)}</span>
                    </div>
                    {box.recipient && <div className="text-xs text-gray-500 mt-0.5">→ {box.recipient}</div>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-xs text-gray-500">{timeAgo(box.createdAt)}</div>
                    <div className="text-xs text-purple-400 mt-1 cursor-pointer">Explorer →</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Activity feed */}
          <div className="lg:col-span-2 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Live Activity</h2>
              <span className="text-xs text-green-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
                auto-updating
              </span>
            </div>
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(26,26,40,0.7)", border: "1px solid rgba(139,92,246,0.15)" }}>
              {MOCK_ACTIVITY.map((item, i) => (
                <div key={item.txHash}
                     className="p-3 flex items-start gap-2.5"
                     style={{ borderBottom: i < MOCK_ACTIVITY.length - 1 ? "1px solid rgba(139,92,246,0.1)" : "none" }}>
                  <span className="text-base flex-shrink-0 mt-0.5">{eventIcon[item.kind]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-300 leading-relaxed">{item.summary}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-600">{timeAgo(item.timestamp)}</span>
                      <span className="text-xs text-purple-500">#{(item.blockNumber + tick).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DUNE / Analytics */}
        <div className="rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
             style={{ background: "rgba(26,26,40,0.7)", border: "1px solid rgba(139,92,246,0.15)" }}>
          <div>
            <div className="text-sm font-semibold text-white">Full Protocol Analytics</div>
            <div className="text-xs text-gray-400 mt-0.5">5 DUNE charts: gift flow, revenue, claim times, leaderboard, outcome breakdown.</div>
          </div>
          <button className="text-white text-sm font-semibold px-5 py-2.5 rounded-xl whitespace-nowrap"
                  style={{ background: "linear-gradient(135deg,#8b5cf6,#ec4899)", boxShadow: "0 0 20px rgba(139,92,246,0.4)" }}>
            Open DUNE →
          </button>
        </div>

      </div>
    </div>
  );
}
