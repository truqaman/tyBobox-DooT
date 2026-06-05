import React from "react";
import { useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";
import { useSenderBoxes } from "../hooks/useBoxes";
import StatusBadge from "../components/StatusBadge";
import { config } from "../lib/config";
import { ethers } from "ethers";

function getBoxStatus(box: { claimed: boolean; refunded: boolean; expiresAt: number }) {
  if (box.claimed)  return "claimed" as const;
  if (box.refunded) return "refunded" as const;
  if (box.expiresAt && box.expiresAt < Date.now() / 1000) return "expired" as const;
  return "unclaimed" as const;
}

function shortenAddr(addr: string) {
  if (!addr) return "-";
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

function formatAmount(amount: string): string {
  try {
    return parseFloat(ethers.formatEther(BigInt(amount))).toFixed(4);
  } catch {
    return amount;
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { data: boxes, isLoading, error } = useSenderBoxes(user?.address ?? null);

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

  const claimed   = boxes?.filter(b => b.claimed).length ?? 0;
  const unclaimed = boxes?.filter(b => !b.claimed && !b.refunded).length ?? 0;
  const refunded  = boxes?.filter(b => b.refunded).length ?? 0;

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Your Dashboard</h1>
          <p className="text-gray-400 text-sm mt-0.5 font-mono">{user.address ?? user.email}</p>
        </div>
        <button onClick={() => setLocation("/create")} className="btn-glow px-5 py-2.5 rounded-xl text-white font-semibold text-sm">
          + New Gift Box
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Boxes",   value: boxes?.length ?? 0, color: "text-white" },
          { label: "Claimed",       value: claimed,             color: "text-green-400" },
          { label: "Unclaimed",     value: unclaimed,           color: "text-yellow-400" },
        ].map((s) => (
          <div key={s.label} className="glass-card p-4 text-center">
            <div className={`text-3xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-sm text-gray-400">{s.label}</div>
          </div>
        ))}
      </div>

      {/* DUNE link */}
      <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">Operator Analytics</div>
          <div className="text-xs text-gray-400">Track gift flows, claim rates, and protocol revenue on DUNE.</div>
        </div>
        <a
          href={config.duneDashboardUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-glow px-4 py-2 rounded-lg text-white text-sm font-medium whitespace-nowrap text-center"
        >
          Open DUNE Dashboard →
        </a>
      </div>

      {/* Gift history */}
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-white">Gift History</h2>

        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <div className="text-red-400 text-sm bg-red-900/20 border border-red-700/30 rounded-lg px-4 py-3">
            Failed to load boxes. Is the API server running?
          </div>
        )}

        {!isLoading && !error && (!boxes || boxes.length === 0) && (
          <div className="glass-card p-12 text-center text-gray-500">
            No gift boxes yet.{" "}
            <span
              className="text-purple-400 cursor-pointer hover:text-purple-300"
              onClick={() => setLocation("/create")}
            >
              Create your first one →
            </span>
          </div>
        )}

        {boxes && boxes.length > 0 && (
          <div className="flex flex-col gap-3">
            {boxes.map((box) => {
              const status = getBoxStatus(box);
              return (
                <div key={box.boxId} className="glass-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-gray-400">{shortenAddr(box.boxId)}</span>
                      <StatusBadge status={status} />
                    </div>
                    <div className="text-sm text-white font-medium">
                      {formatAmount(box.amount)}{" "}
                      <span className="text-gray-400 text-xs">
                        {box.token === "0x0000000000000000000000000000000000000000" ? "MATIC" : shortenAddr(box.token)}
                      </span>
                    </div>
                    {box.message && (
                      <div className="text-xs text-gray-500 italic">"{box.message}"</div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-xs text-gray-500">
                      {new Date(box.createdAt).toLocaleDateString()}
                    </div>
                    {box.txHash && (
                      <a
                        href={`${config.explorerUrl}/tx/${box.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-purple-400 hover:text-purple-300"
                      >
                        Explorer →
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* DUNE embed */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-white">Protocol Analytics</h2>
        <div className="glass-card p-4 text-center text-gray-400 text-sm">
          <p>DUNE dashboard will appear here once deployed.</p>
          <p className="text-xs mt-1">
            Set <code className="text-purple-300">VITE_DUNE_DASHBOARD_URL</code> to embed your dashboard.
          </p>
          <a
            href={config.duneDashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-3 text-purple-400 hover:text-purple-300 text-sm"
          >
            View on DUNE →
          </a>
        </div>
      </div>
    </div>
  );
}
