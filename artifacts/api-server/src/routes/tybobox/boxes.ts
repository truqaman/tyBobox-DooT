import { Router, Request, Response } from "express";
import { ethers } from "ethers";
import { z } from "zod";

const router = Router();

// ── In-memory store (replace with Drizzle/Postgres in production) ────────────
interface BoxRecord {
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

const boxes = new Map<string, BoxRecord>();

// ── Schemas ───────────────────────────────────────────────────────────────────

const CreateBoxSchema = z.object({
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

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/tybobox/boxes
 * Register a gift box after it has been created on-chain.
 */
router.post("/", async (req: Request, res: Response) => {
  const parsed = CreateBoxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    return;
  }

  const data = parsed.data;
  const record: BoxRecord = {
    boxId:          data.boxId,
    sender:         data.sender,
    token:          data.token,
    amount:         data.amount,
    commitment:     data.commitment,
    expiresAt:      data.expiresAt ?? 0,
    claimed:        false,
    refunded:       false,
    txHash:         null,
    createdAt:      new Date().toISOString(),
    network:        data.network,
    message:        data.message,
    recipientEmail: data.recipientEmail,
  };

  boxes.set(data.boxId, record);
  req.log.info({ boxId: data.boxId }, "Box registered");

  res.status(201).json({ success: true, box: record });
});

/**
 * GET /api/tybobox/boxes/:boxId
 */
router.get("/:boxId", (req: Request<{ boxId: string }>, res: Response) => {
  const box = boxes.get(req.params.boxId);
  if (!box) {
    res.status(404).json({ error: "Box not found" });
    return;
  }
  res.json(box);
});

/**
 * GET /api/tybobox/boxes?sender=0x…
 */
router.get("/", (req: Request, res: Response) => {
  const { sender, network } = req.query as Record<string, string>;
  let result = [...boxes.values()];

  if (sender) {
    result = result.filter(b => b.sender.toLowerCase() === sender.toLowerCase());
  }
  if (network) {
    result = result.filter(b => b.network === network);
  }

  res.json(result);
});

/**
 * POST /api/tybobox/boxes/:boxId/claim
 * Mark a box as claimed (called by webhook or relayer after on-chain success).
 */
router.post("/:boxId/claim", (req: Request<{ boxId: string }>, res: Response) => {
  const box = boxes.get(req.params.boxId);
  if (!box) {
    res.status(404).json({ error: "Box not found" });
    return;
  }

  box.claimed = true;
  box.txHash  = req.body.txHash ?? null;
  req.log.info({ boxId: box.boxId }, "Box marked claimed");

  res.json({ success: true, box });
});

/**
 * POST /api/tybobox/boxes/commitment
 * Compute a commitment off-chain (utility endpoint).
 */
router.post("/commitment", (req: Request, res: Response) => {
  const { secret, recipient } = req.body as { secret: string; recipient: string };
  if (!secret || !recipient) {
    res.status(400).json({ error: "secret and recipient are required" });
    return;
  }
  const commitment = ethers.keccak256(
    ethers.solidityPacked(["bytes32", "address"], [secret, recipient])
  );
  res.json({ commitment });
});

/**
 * POST /api/tybobox/boxes/boxid
 * Compute a boxId off-chain.
 */
router.post("/boxid", (req: Request, res: Response) => {
  const { sender, nonce } = req.body as { sender: string; nonce: number };
  if (!sender || nonce === undefined) {
    res.status(400).json({ error: "sender and nonce are required" });
    return;
  }
  const boxId = ethers.keccak256(
    ethers.solidityPacked(["address", "uint256"], [sender, nonce])
  );
  res.json({ boxId });
});

export default router;
