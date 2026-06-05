import { Router, Request, Response } from "express";
import {
  getIndexedBoxes,
  getIndexedBox,
  getIndexedEvents,
  getStats,
  type EventKind,
} from "../../lib/indexer";

const router = Router();

/**
 * GET /api/tybobox/indexed/boxes
 * Returns all on-chain indexed boxes (live from blockchain events).
 * Query params:
 *   sender   — filter by sender address
 *   status   — "claimed" | "refunded" | "unclaimed"
 *   limit    — max results (default 50)
 */
router.get("/boxes", (req: Request, res: Response) => {
  const { sender, status, limit: limitStr } = req.query as Record<string, string>;
  const limit = parseInt(limitStr ?? "50") || 50;

  let result = getIndexedBoxes();

  if (sender) {
    result = result.filter(b => b.sender.toLowerCase() === sender.toLowerCase());
  }
  if (status === "claimed")   result = result.filter(b => b.claimed);
  if (status === "refunded")  result = result.filter(b => b.refunded);
  if (status === "unclaimed") result = result.filter(b => !b.claimed && !b.refunded);

  res.json(result.slice(0, limit));
});

/**
 * GET /api/tybobox/indexed/boxes/:boxId
 * Single box by boxId (from on-chain events).
 */
router.get("/boxes/:boxId", (req: Request<{ boxId: string }>, res: Response) => {
  const box = getIndexedBox(req.params.boxId);
  if (!box) {
    res.status(404).json({ error: "Box not found in index" });
    return;
  }
  res.json(box);
});

/**
 * GET /api/tybobox/indexed/events
 * Raw indexed events.
 * Query params:
 *   kind  — "BoxCreated" | "BoxClaimed" | "BoxRefunded"
 *   boxId — filter by specific box
 *   limit — default 100
 */
router.get("/events", (req: Request, res: Response) => {
  const { kind, boxId, limit: limitStr } = req.query as Record<string, string>;
  const limit = parseInt(limitStr ?? "100") || 100;

  const result = getIndexedEvents({
    kind:  kind as EventKind | undefined,
    boxId: boxId || undefined,
    limit,
  });

  res.json(result);
});

/**
 * GET /api/tybobox/indexed/stats
 * Aggregate protocol statistics from indexed events.
 */
router.get("/stats", (_req: Request, res: Response) => {
  res.json(getStats());
});

/**
 * GET /api/tybobox/indexed/activity
 * Recent activity feed (last N events of any kind), formatted for the dashboard.
 */
router.get("/activity", (req: Request, res: Response) => {
  const limit = parseInt((req.query as Record<string,string>).limit ?? "20") || 20;
  const recent = getIndexedEvents({ limit });

  const feed = recent.map(e => ({
    kind:       e.kind,
    boxId:      e.boxId,
    txHash:     e.txHash,
    blockNumber: e.blockNumber,
    timestamp:  e.timestamp,
    summary:    buildSummary(e),
  }));

  res.json(feed);
});

function buildSummary(e: ReturnType<typeof getIndexedEvents>[0]): string {
  switch (e.kind) {
    case "BoxCreated":
      return `Box created by ${shortenAddr(e.data.sender)} · ${formatWei(e.data.amount)}`;
    case "BoxClaimed":
      return `Box claimed by ${shortenAddr(e.data.recipient)} · net ${formatWei(e.data.netAmount)}`;
    case "BoxRefunded":
      return `Box refunded to ${shortenAddr(e.data.sender)} · ${formatWei(e.data.amount)}`;
    default:
      return e.kind;
  }
}

function shortenAddr(addr: string): string {
  if (!addr) return "?";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function formatWei(wei: string | undefined): string {
  if (!wei) return "?";
  try {
    const n = parseFloat((BigInt(wei) * 10000n / 10n**18n).toString()) / 10000;
    return `${n.toFixed(4)} ETH/MATIC`;
  } catch {
    return wei;
  }
}

export default router;
