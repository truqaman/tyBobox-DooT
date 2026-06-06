import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { verifyVincentAppUserJWT } from "@lit-protocol/vincent-app-sdk/jwt";

const router = Router();

// ── JWT verification middleware ───────────────────────────────────────────────

async function requireVincentJWT(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";

  if (!jwt) {
    res.status(401).json({ error: "Missing Bearer JWT" });
    return;
  }

  const appId = parseInt(process.env.VINCENT_APP_ID ?? "0");
  if (!appId) {
    res.status(503).json({ error: "VINCENT_APP_ID not configured on server" });
    return;
  }

  try {
    const verified = await verifyVincentAppUserJWT({
      jwt,
      expectedAudience: process.env.VINCENT_EXPECTED_AUDIENCE ?? (req.headers.origin as string) ?? "",
      requiredAppId: appId,
    });
    (req as Request & { vincentPayload: unknown }).vincentPayload = verified;
    next();
  } catch (err: any) {
    req.log.warn({ err: err.message }, "Vincent JWT rejected");
    res.status(401).json({ error: "Invalid or expired JWT", detail: err.message });
  }
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const AgentCreateBoxSchema = z.object({
  boxId:          z.string().min(1),
  sender:         z.string().startsWith("0x"),
  token:          z.string().startsWith("0x"),
  amount:         z.string().min(1),
  commitment:     z.string().startsWith("0x"),
  expiresAt:      z.number().optional().default(0),
  message:        z.string().max(500).optional(),
  recipientEmail: z.string().email().optional(),
  network:        z.string().default("polygonZkEvmTestnet"),
});

const AgentClaimBoxSchema = z.object({
  boxId:     z.string().startsWith("0x"),
  secret:    z.string().startsWith("0x"),
  recipient: z.string().startsWith("0x"),
});

// ── Public routes ─────────────────────────────────────────────────────────────

/**
 * POST /api/vincent/verify
 * Verify a Vincent JWT and return its decoded payload.
 */
router.post("/verify", async (req, res) => {
  const auth = req.headers.authorization ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";

  if (!jwt) { res.status(401).json({ error: "Missing Bearer JWT" }); return; }

  const appId = parseInt(process.env.VINCENT_APP_ID ?? "0");
  if (!appId) { res.status(503).json({ error: "VINCENT_APP_ID not configured" }); return; }

  try {
    const verified = await verifyVincentAppUserJWT({
      jwt,
      expectedAudience: process.env.VINCENT_EXPECTED_AUDIENCE ?? (req.headers.origin as string) ?? "",
      requiredAppId: appId,
    });
    res.json({ valid: true, payload: verified });
  } catch (err: any) {
    req.log.warn({ err: err.message }, "Vincent JWT verification failed");
    res.status(401).json({ error: "Invalid or expired JWT", detail: err.message });
  }
});

/**
 * GET /api/vincent/config
 * Return Vincent app configuration (safe to expose publicly).
 */
router.get("/config", (_req, res) => {
  res.json({
    appId:             process.env.VINCENT_APP_ID ?? null,
    network:           process.env.VINCENT_NETWORK ?? "datil",
    delegateeAddress:  process.env.VINCENT_DELEGATEE_ADDRESS ?? null,
  });
});

// ── Agent routes (JWT-protected) ──────────────────────────────────────────────

/**
 * POST /api/vincent/agent/register-box
 * Agent-authenticated box registration. Verifies the Vincent JWT, then
 * registers the box in the metadata store. The on-chain createBox tx is
 * handled separately by the agent's delegatee signer.
 */
router.post("/agent/register-box", requireVincentJWT, async (req, res) => {
  const parsed = AgentCreateBoxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    return;
  }

  const data = parsed.data;
  const record = {
    boxId:          data.boxId,
    sender:         data.sender,
    token:          data.token,
    amount:         data.amount,
    commitment:     data.commitment,
    expiresAt:      data.expiresAt,
    claimed:        false,
    refunded:       false,
    txHash:         null as string | null,
    createdAt:      new Date().toISOString(),
    network:        data.network,
    message:        data.message,
    recipientEmail: data.recipientEmail,
    agentCreated:   true,
  };

  req.log.info({ boxId: data.boxId }, "Agent-authenticated box registered");
  res.status(201).json({ success: true, box: record });
});

/**
 * POST /api/vincent/agent/claim-box
 * Agent-authenticated gasless claim. Verifies the Vincent JWT, then
 * forwards to the relayer to submit the on-chain claimBox tx.
 */
router.post("/agent/claim-box", requireVincentJWT, async (req, res) => {
  const parsed = AgentClaimBoxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    return;
  }

  const { ethers } = await import("ethers");
  const CONTRACT_ADDRESS = process.env.TYBOBOX_CONTRACT_ADDRESS ?? "";
  const pk = process.env.RELAYER_PRIVATE_KEY;

  if (!pk || !CONTRACT_ADDRESS) {
    res.status(503).json({
      error: "Relayer not configured",
      hint:  "Set RELAYER_PRIVATE_KEY and TYBOBOX_CONTRACT_ADDRESS",
    });
    return;
  }

  const provider = new ethers.JsonRpcProvider(
    process.env.RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com"
  );
  const signer   = new ethers.Wallet(pk, provider);
  const contract = new ethers.Contract(
    CONTRACT_ADDRESS,
    ["function claimBox(bytes32 boxId, bytes32 secret, address recipient) external"],
    signer
  );

  try {
    const { boxId, secret, recipient } = parsed.data;
    const tx      = await contract.claimBox(boxId, secret, recipient);
    const receipt = await tx.wait();

    req.log.info({ txHash: receipt.hash, boxId }, "Agent relay claim confirmed");
    res.json({ success: true, txHash: receipt.hash, blockNumber: receipt.blockNumber });
  } catch (err: any) {
    req.log.error({ err: err.message }, "Agent relay claim failed");
    res.status(500).json({ error: "Relay failed", details: err.message });
  }
});

export default router;
