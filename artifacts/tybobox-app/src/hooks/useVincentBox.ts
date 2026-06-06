import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getStoredJwtStr } from "../lib/vincent";
import { config } from "../lib/config";
import {
  generateSecret,
  computeCommitment,
  buildClaimUrl,
} from "../lib/tybobox";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AgentCreateBoxParams {
  sender: string;
  token: string;
  amount: string;
  recipientAddress: string;
  expiresAt?: number;
  message?: string;
  network?: string;
}

export interface AgentCreateBoxResult {
  boxId: string;
  secret: string;
  commitment: string;
  claimUrl: string;
  box: unknown;
}

export interface AgentClaimBoxParams {
  boxId: string;
  secret: string;
  recipient: string;
}

export interface AgentClaimBoxResult {
  success: boolean;
  txHash: string;
  blockNumber: number;
}

// ── Auth helper ───────────────────────────────────────────────────────────────

function vincentHeaders(): Record<string, string> {
  const jwt = getStoredJwtStr();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (jwt) headers["Authorization"] = `Bearer ${jwt}`;
  return headers;
}

// ── API helpers ───────────────────────────────────────────────────────────────

async function agentRegisterBox(
  params: AgentCreateBoxParams
): Promise<AgentCreateBoxResult> {
  const secret = generateSecret();
  const commitment = computeCommitment(secret, params.recipientAddress);

  const boxId = `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;

  const res = await fetch(`${config.apiBase}/boxes`, {
    method: "POST",
    headers: vincentHeaders(),
    body: JSON.stringify({
      boxId,
      sender: params.sender,
      token: params.token,
      amount: params.amount,
      commitment,
      expiresAt: params.expiresAt ?? Math.floor(Date.now() / 1000) + 86400 * 7,
      message: params.message,
      network: params.network ?? "polygonZkEvmTestnet",
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error((err as { error: string }).error ?? "Failed to register box");
  }

  const data = (await res.json()) as { box: unknown };
  const claimUrl = buildClaimUrl(boxId, secret);

  return { boxId, secret, commitment, claimUrl, box: data.box };
}

async function agentClaimBox(
  params: AgentClaimBoxParams
): Promise<AgentClaimBoxResult> {
  const res = await fetch(`${config.apiBase}/relay/claim`, {
    method: "POST",
    headers: vincentHeaders(),
    body: JSON.stringify({
      boxId: params.boxId,
      secret: params.secret,
      recipient: params.recipient,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error((err as { error: string }).error ?? "Claim relay failed");
  }

  return res.json() as Promise<AgentClaimBoxResult>;
}

async function agentGetBox(boxId: string): Promise<unknown> {
  const res = await fetch(`${config.apiBase}/boxes/${boxId}`, {
    headers: vincentHeaders(),
  });
  if (!res.ok) throw new Error("Box not found");
  return res.json();
}

// ── Hook ──────────────────────────────────────────────────────────────────────

/**
 * useVincentBox — AI-agent-facing hook for programmatic gift box operations.
 *
 * All API calls attach the stored Vincent JWT as a Bearer token so the backend
 * can verify the agent's authorisation before executing on-chain operations.
 *
 * Usage:
 * ```ts
 * const { createBox, claimBox, getBox } = useVincentBox();
 * const result = await createBox.mutateAsync({ sender, token, amount, recipientAddress });
 * console.log(result.claimUrl); // share this with the recipient
 * ```
 */
export function useVincentBox() {
  const queryClient = useQueryClient();

  const createBox = useMutation<AgentCreateBoxResult, Error, AgentCreateBoxParams>({
    mutationFn: agentRegisterBox,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vincent", "boxes"] });
    },
  });

  const claimBox = useMutation<AgentClaimBoxResult, Error, AgentClaimBoxParams>({
    mutationFn: agentClaimBox,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["vincent", "box", variables.boxId] });
      queryClient.invalidateQueries({ queryKey: ["vincent", "boxes"] });
    },
  });

  function getBox(boxId: string) {
    return useQuery({
      queryKey: ["vincent", "box", boxId],
      queryFn: () => agentGetBox(boxId),
      enabled: !!boxId,
    });
  }

  return { createBox, claimBox, getBox };
}
