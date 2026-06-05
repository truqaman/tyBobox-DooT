import { ethers } from "ethers";
import { config } from "./config";

// ── ABI (minimal — only what the frontend needs) ───────────────────────────────
export const TYBOBOX_ABI = [
  // Create
  "function createBox(bytes32 boxId, address token, uint256 amount, bytes32 commitment, uint64 expiresAt) external",
  "function createNativeBox(bytes32 boxId, bytes32 commitment, uint64 expiresAt) external payable",
  // Claim
  "function claimBox(bytes32 boxId, bytes32 secret, address recipient) external",
  // Refund
  "function refundBox(bytes32 boxId) external",
  // View
  "function getBox(bytes32 boxId) external view returns (tuple(address sender, address token, uint256 amount, bytes32 commitment, uint64 expiresAt, bool claimed, bool refunded))",
  "function computeCommitment(bytes32 secret, address recipient) external pure returns (bytes32)",
  "function computeBoxId(address sender, uint256 nonce) external pure returns (bytes32)",
  // Events
  "event BoxCreated(bytes32 indexed boxId, address indexed sender, address token, uint256 amount, bytes32 commitment, uint64 expiresAt)",
  "event BoxClaimed(bytes32 indexed boxId, address indexed recipient, uint256 netAmount, uint256 fee)",
  "event BoxRefunded(bytes32 indexed boxId, address indexed sender, uint256 amount)",
];

export const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
];

// ── Helpers ───────────────────────────────────────────────────────────────────

export function getReadonlyProvider() {
  return new ethers.JsonRpcProvider(config.rpcUrl);
}

export function getTyBoBoxContract(signerOrProvider: ethers.Signer | ethers.Provider) {
  if (!config.tyBoBoxAddress) {
    throw new Error("VITE_TYBOBOX_ADDRESS is not configured");
  }
  return new ethers.Contract(config.tyBoBoxAddress, TYBOBOX_ABI, signerOrProvider);
}

export function getERC20Contract(address: string, signerOrProvider: ethers.Signer | ethers.Provider) {
  return new ethers.Contract(address, ERC20_ABI, signerOrProvider);
}

/**
 * Generate a random secret (bytes32).
 */
export function generateSecret(): string {
  return ethers.hexlify(ethers.randomBytes(32));
}

/**
 * Compute the commitment off-chain (matches on-chain computation).
 */
export function computeCommitment(secret: string, recipient: string): string {
  return ethers.keccak256(
    ethers.solidityPacked(["bytes32", "address"], [secret, recipient])
  );
}

/**
 * Compute a boxId from sender + nonce.
 */
export function computeBoxId(sender: string, nonce: number): string {
  return ethers.keccak256(
    ethers.solidityPacked(["address", "uint256"], [sender, nonce])
  );
}

/**
 * Build a claimable URL that encodes boxId and secret.
 */
export function buildClaimUrl(boxId: string, secret: string): string {
  const encoded = btoa(JSON.stringify({ boxId, secret }));
  return `${window.location.origin}/claim/${encoded}`;
}

/**
 * Parse a claim URL or encoded string back into boxId + secret.
 */
export function parseClaimUrl(encodedOrUrl: string): { boxId: string; secret: string } | null {
  try {
    // Strip URL prefix if present
    const parts = encodedOrUrl.split("/claim/");
    const encoded = parts[parts.length - 1];
    return JSON.parse(atob(encoded));
  } catch {
    return null;
  }
}

/**
 * Format a token amount with decimals.
 */
export function formatTokenAmount(amount: bigint, decimals: number, symbol: string): string {
  return `${parseFloat(ethers.formatUnits(amount, decimals)).toFixed(4)} ${symbol}`;
}

/**
 * POST to backend relay (gasless claim).
 */
export async function relayedClaim(boxId: string, secret: string, recipient: string) {
  const res = await fetch(`${config.apiBase}/relay/claim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ boxId, secret, recipient }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error ?? "Relay failed");
  }
  return res.json() as Promise<{ success: boolean; txHash: string; blockNumber: number }>;
}

/**
 * Register box metadata with the backend.
 */
export async function registerBox(data: {
  boxId: string;
  sender: string;
  token: string;
  amount: string;
  commitment: string;
  expiresAt?: number;
  message?: string;
  recipientEmail?: string;
  network?: string;
}) {
  const res = await fetch(`${config.apiBase}/boxes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to register box");
  return res.json();
}
