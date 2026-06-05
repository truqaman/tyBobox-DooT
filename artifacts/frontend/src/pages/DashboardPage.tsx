import React from "react";
import { useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";
import { useIndexedStats, useIndexedBoxes, useRecentActivity, type IndexedBox } from "../hooks/useIndexed";
import StatusBadge from "../components/StatusBadge";
import { config } from "../lib/config";
import { ethers } from "ethers";

function getBoxStatus(box: IndexedBox) {
  if (box.claimed)  return "claimed"  as const;
  if (box.refunded) return "refunded" as const;
  if (box.expiresAt && box.expiresAt < Date.now() / 1000) return "expired" as const;
  return "unclaimed" as const;
}

function shortenAddr(addr: string) {
  if (!addr) return "-";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function formatWei(wei: string | undefined): string {
  if (!wei) return "?";
  try {
    return parseFloat(ethers.formatEther(BigInt(wei))).toFixed(4);
  } catch {
    return wei;
  }
}

function timeAgo(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const eventIcon: Record<string, string> = {
  BoxCreated:  "📦",
  BoxClaimed:  "✅",
  BoxRefunded: "↩️",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // On-chain indexed data
  const { data: stats, isLoading: statsLoading } = useIndexedStats();
  const { data: myBoxes, isLoading: boxesLoading } = useIndexedBoxes({
    sender: user?.address ?? undefined,
  });
  const { data: activity, isLoading: activityLoading } = useRecentActivity(15);

  const contractConfigured = !!config.tyBoBoxAddress;
  const indexerActive      = stats?.isRunning ?? false;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-gray-400">Login to view your gift history.</p>
        <button onClick={() => setLocation("/login")} className="btn-glow px-6 py-2 rounded-xl text-white font-semibold">
          Login
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-0.5 font-mono">{user.address ?? user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Indexer status pill */}
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
            indexerActive
              ? "bg-green-900/30 border-green-700/40 text-green-300"
              : contractConfigured
                ? "bg-yellow-900/30 border-yellow-700/40 text-yellow-300"
                : "bg-gray-900/30 border-gray-700/40 text-gray-400"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${indexerActive ? "bg-green-400 animate-pulse" : "bg-gray-500"}`} />
            {indexerActive ? `Live · block ${stats?.lastBlock?.toLocaleString()}` : contractConfigured ? "Indexer starting…" : "No contract set"}
          </div>
          <button onClick={() => setLocation("/create")} className="btn-glow px-5 py-2.5 rounded-xl text-white font-semibold text-sm">
            + New Gift
          </button>
        </div>
      </div>

      {/* Protocol stats (from on-chain indexer) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card p-4 animate-pulse h-20" />
          ))
        ) : (
          <>
            <StatCard label="Total Boxes"   value={stats?.totalBoxes ?? 0}    color="text-white" />
            <StatCard label="Claimed"        value={stats?.totalClaimed ?? 0}   color="text-green-400" />
            <StatCard label="Unclaimed"      value={stats?.totalUnclaimed ?? 0} color="text-yellow-400" />
            <StatCard
              label="Protocol Fees"
              value={`${formatWei(stats?.totalFeesWei)} ETH`}
              color="text-purple-400"
              isStr
            />
          </>
        )}
      </div>

      {/* Volume bar */}
      {stats && stats.totalBoxes > 0 && (
        <div className="glass-card p-4 flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Total Volume Locked</span>
            <span className="text-white font-semibold">{formatWei(stats.totalVolumeWei)} ETH/MATIC</span>
          </div>
          <div className="w-full h-2 rounded-full bg-gray-800 overflow-hidden">
            {stats.totalBoxes > 0 && (
              <div
                className="h-full rounded-full"
                style={{
                  background: "linear-gradient(90deg, #8b5cf6, #ec4899)",
                  width: `${Math.min(100, (stats.totalClaimed / stats.totalBoxes) * 100)}%`,
                  transition: "width 0.5s ease",
                }}
              />
            )}
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>{stats.totalClaimed} claimed ({stats.totalBoxes > 0 ? Math.round((stats.totalClaimed / stats.totalBoxes) * 100) : 0}%)</span>
            <span>{stats.totalUnclaimed} unclaimed</span>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* My gift boxes (on-chain) */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">My Gift Boxes</h2>
            <span className="text-xs text-gray-500">from on-chain events</span>
          </div>

          {!contractConfigured && (
            <div className="glass-card p-4 text-center">
              <p className="text-gray-400 text-sm">
                Set <code className="text-purple-300">VITE_TYBOBOX_ADDRESS</code> to enable on-chain tracking.
              </p>
            </div>
          )}

          {boxesLoading && contractConfigured && (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="glass-card p-4 h-16 animate-pulse" />
              ))}
            </div>
          )}

          {!boxesLoading && contractConfigured && (!myBoxes || myBoxes.length === 0) && (
            <div className="glass-card p-10 text-center text-gray-500">
              No on-chain boxes from your address yet.{" "}
              <span className="text-purple-400 cursor-pointer hover:text-purple-300" onClick={() => setLocation("/create")}>
                Create one →
              </span>
            </div>
          )}

          {myBoxes && myBoxes.length > 0 && (
            <div className="flex flex-col gap-3">
              {myBoxes.map((box) => (
                <BoxRow key={box.boxId} box={box} />
              ))}
            </div>
          )}
        </div>

        {/* Activity feed */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Live Activity</h2>
            {indexerActive && (
              <span className="text-xs text-green-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                auto-updating
              </span>
            )}
          </div>

          <div className="glass-card flex flex-col divide-y divide-purple-900/30 max-h-[520px] overflow-y-auto">
            {activityLoading && (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="p-3 h-14 animate-pulse" />
              ))
            )}

            {!activityLoading && (!activity || activity.length === 0) && (
              <div className="p-6 text-center text-gray-500 text-sm">
                {contractConfigured ? "No on-chain events yet." : "Contract not configured."}
              </div>
            )}

            {activity?.map((item) => (
              <div key={`${item.txHash}-${item.kind}`} className="p-3 flex items-start gap-3 hover:bg-purple-900/10 transition-colors">
                <span className="text-lg flex-shrink-0 mt-0.5">{eventIcon[item.kind] ?? "📋"}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-300 truncate">{item.summary}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-600">{timeAgo(item.timestamp)}</span>
                    <a
                      href={`${config.explorerUrl}/tx/${item.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-purple-500 hover:text-purple-300"
                    >
                      #{item.blockNumber}
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DUNE + analytics links */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">Full Protocol Analytics</div>
          <div className="text-xs text-gray-400 mt-0.5">DUNE dashboard with 5 charts: gift flow, revenue, claim times, leaderboard, outcome breakdown.</div>
        </div>
        <a href={config.duneDashboardUrl} target="_blank" rel="noopener noreferrer"
           className="btn-glow px-5 py-2.5 rounded-xl text-white text-sm font-semibold whitespace-nowrap">
          Open DUNE →
        </a>
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function StatCard({ label, value, color, isStr }: { label: string; value: number | string; color: string; isStr?: boolean }) {
  return (
    <div className="glass-card p-4 text-center">
      <div className={`font-bold ${isStr ? "text-xl" : "text-3xl"} ${color}`}>{value}</div>
      <div className="text-sm text-gray-400 mt-0.5">{label}</div>
    </div>
  );
}

function BoxRow({ box }: { box: IndexedBox }) {
  const status = getBoxStatus(box);
  return (
    <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono text-xs text-gray-500 truncate">{shortenAddr(box.boxId)}</span>
          <StatusBadge status={status} />
        </div>
        <div className="text-sm text-white font-medium">
          {formatWei(box.amount)}{" "}
          <span className="text-xs text-gray-500">
            {box.token === "0x0000000000000000000000000000000000000000" ? "MATIC" : shortenAddr(box.token)}
          </span>
        </div>
        {box.recipient && (
          <div className="text-xs text-gray-500">→ {shortenAddr(box.recipient)}</div>
        )}
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="text-xs text-gray-500">{timeAgo(box.createdAt)}</span>
        <a href={`${config.explorerUrl}/tx/${box.createdTx}`} target="_blank" rel="noopener noreferrer"
           className="text-xs text-purple-400 hover:text-purple-300">
          Explorer →
        </a>
      </div>
    </div>
  );
}
