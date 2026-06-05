import { useQuery } from "@tanstack/react-query";
import { config } from "../lib/config";

export interface IndexedBox {
  boxId:        string;
  sender:       string;
  token:        string;
  amount:       string;
  commitment:   string;
  expiresAt:    number;
  claimed:      boolean;
  refunded:     boolean;
  recipient?:   string;
  netAmount?:   string;
  fee?:         string;
  createdBlock: number;
  createdTx:    string;
  createdAt:    number;
  claimedAt?:   number;
  refundedAt?:  number;
}

export interface IndexerStats {
  lastBlock:        number;
  totalBoxes:       number;
  totalClaimed:     number;
  totalRefunded:    number;
  totalUnclaimed:   number;
  totalVolumeWei:   string;
  totalFeesWei:     string;
  isRunning:        boolean;
  contractAddress:  string;
}

export interface ActivityItem {
  kind:        "BoxCreated" | "BoxClaimed" | "BoxRefunded";
  boxId:       string;
  txHash:      string;
  blockNumber: number;
  timestamp:   number;
  summary:     string;
}

const BASE = `${config.apiBase}/indexed`;

export function useIndexedStats() {
  return useQuery<IndexerStats>({
    queryKey: ["indexed", "stats"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/stats`);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    refetchInterval: 15_000,
  });
}

export function useIndexedBoxes(opts?: { sender?: string; status?: string }) {
  const params = new URLSearchParams();
  if (opts?.sender) params.set("sender", opts.sender);
  if (opts?.status) params.set("status", opts.status);

  return useQuery<IndexedBox[]>({
    queryKey: ["indexed", "boxes", opts],
    queryFn: async () => {
      const res = await fetch(`${BASE}/boxes?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch indexed boxes");
      return res.json();
    },
    refetchInterval: 15_000,
  });
}

export function useIndexedBox(boxId: string | undefined) {
  return useQuery<IndexedBox>({
    queryKey: ["indexed", "box", boxId],
    queryFn: async () => {
      if (!boxId) throw new Error("No boxId");
      const res = await fetch(`${BASE}/boxes/${boxId}`);
      if (!res.ok) throw new Error("Box not found");
      return res.json();
    },
    enabled: !!boxId,
    refetchInterval: 10_000,
  });
}

export function useRecentActivity(limit = 20) {
  return useQuery<ActivityItem[]>({
    queryKey: ["indexed", "activity", limit],
    queryFn: async () => {
      const res = await fetch(`${BASE}/activity?limit=${limit}`);
      if (!res.ok) throw new Error("Failed to fetch activity");
      return res.json();
    },
    refetchInterval: 10_000,
  });
}
