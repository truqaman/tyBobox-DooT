import { Router, Request, Response } from "express";
import crypto from "crypto";

const router = Router();

// ── Alchemy webhook signature verification ────────────────────────────────────
function verifyAlchemySignature(req: Request): boolean {
  const signingKey = process.env.ALCHEMY_WEBHOOK_SECRET ?? "";
  if (!signingKey) {
    // Dev mode: skip verification
    return process.env.NODE_ENV !== "production";
  }

  const signature = req.headers["x-alchemy-signature"] as string | undefined;
  if (!signature) return false;

  const rawBody = (req as any).rawBody as Buffer | undefined;
  if (!rawBody) return false;

  const hmac = crypto.createHmac("sha256", signingKey);
  hmac.update(rawBody);
  const expected = hmac.digest("hex");

  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

// ── Event parsers ─────────────────────────────────────────────────────────────

interface AlchemyActivity {
  fromAddress: string;
  toAddress:   string;
  value?:      number;
  asset?:      string;
  hash:        string;
  log?: {
    topics: string[];
    data:   string;
  };
}

interface AlchemyWebhookPayload {
  type:     string;
  event:    { activity: AlchemyActivity[] };
  webhookId: string;
  id:        string;
  createdAt: string;
}

/**
 * POST /api/tybobox/webhooks/alchemy
 * Receives Alchemy Notify events (ADDRESS_ACTIVITY, MINED_TRANSACTION, NFT_ACTIVITY).
 */
router.post("/alchemy", (req: Request, res: Response) => {
  if (!verifyAlchemySignature(req)) {
    req.log.warn("Invalid Alchemy webhook signature");
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  const payload = req.body as AlchemyWebhookPayload;
  req.log.info({ type: payload.type, webhookId: payload.webhookId }, "Alchemy webhook received");

  // Process each activity
  for (const activity of payload.event?.activity ?? []) {
    req.log.info(
      { hash: activity.hash, from: activity.fromAddress, to: activity.toAddress },
      "Processing activity"
    );

    // TODO: match activity to a boxId, update box state in DB
    // Example: parse BoxCreated / BoxClaimed events from logs
  }

  res.json({ received: true });
});

/**
 * POST /api/tybobox/webhooks/sequence
 * Receives Sequence relayer webhook callbacks.
 */
router.post("/sequence", (req: Request, res: Response) => {
  const { event, data } = req.body as { event: string; data: Record<string, unknown> };
  req.log.info({ event, data }, "Sequence webhook received");

  switch (event) {
    case "transaction.confirmed":
      req.log.info({ txHash: data.txHash }, "Relayer tx confirmed");
      // TODO: mark box as claimed
      break;
    case "transaction.failed":
      req.log.warn({ txHash: data.txHash }, "Relayer tx failed");
      break;
    default:
      req.log.info({ event }, "Unknown Sequence event");
  }

  res.json({ received: true });
});

/**
 * POST /api/tybobox/webhooks/gelato
 * Receives Gelato task execution webhooks.
 */
router.post("/gelato", (req: Request, res: Response) => {
  const { taskId, taskState, transactionHash } = req.body as {
    taskId: string;
    taskState: string;
    transactionHash?: string;
  };

  req.log.info({ taskId, taskState, transactionHash }, "Gelato webhook received");

  // TODO: handle auto-rebalance completion, update vault state
  res.json({ received: true });
});

export default router;
