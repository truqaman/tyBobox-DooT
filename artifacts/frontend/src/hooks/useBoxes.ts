import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { config } from "../lib/config";

export interface BoxRecord {
  boxId: string;
  sender: string;
  token: string;
  amount: string;
  commitment: string;
  expiresAt: number;
  claimed: boolean;
  refunded: boolean;
  txHash: string | null;
  createdAt: string;
  network: string;
  message?: string;
  recipientEmail?: string;
}

export function useBox(boxId: string | undefined) {
  return useQuery<BoxRecord>({
    queryKey: ["box", boxId],
    queryFn: async () => {
      if (!boxId) throw new Error("No boxId");
      const res = await fetch(`${config.apiBase}/boxes/${boxId}`);
      if (!res.ok) throw new Error("Box not found");
      return res.json();
    },
    enabled: !!boxId,
  });
}

export function useSenderBoxes(sender: string | null) {
  return useQuery<BoxRecord[]>({
    queryKey: ["boxes", sender],
    queryFn: async () => {
      if (!sender) return [];
      const res = await fetch(`${config.apiBase}/boxes?sender=${encodeURIComponent(sender)}`);
      if (!res.ok) throw new Error("Failed to fetch boxes");
      return res.json();
    },
    enabled: !!sender,
  });
}

export function useCreateBox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<BoxRecord, "claimed" | "refunded" | "txHash" | "createdAt">) => {
      const res = await fetch(`${config.apiBase}/boxes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to register box");
      return res.json() as Promise<{ success: boolean; box: BoxRecord }>;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["boxes"] });
    },
  });
}

export function useRelayedClaim() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { boxId: string; secret: string; recipient: string }) => {
      const res = await fetch(`${config.apiBase}/relay/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error ?? "Relay claim failed");
      }
      return res.json() as Promise<{ success: boolean; txHash: string; blockNumber: number }>;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["box", vars.boxId] });
      qc.invalidateQueries({ queryKey: ["boxes"] });
    },
  });
}
