import { Router, Request, Response } from "express";
import { z } from "zod";

const router = Router();

const GELATO_API_KEY = process.env.GELATO_API_KEY ?? "";
const GELATO_BASE    = "https://api.gelato.digital";

async function gelatoFetch(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${GELATO_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Gelato-Api-Key": GELATO_API_KEY,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const CreateTaskSchema = z.object({
  name:            z.string(),
  chainId:         z.string(),
  targetContract:  z.string().startsWith("0x"),
  functionSelector: z.string(),
  dedicatedMsgSender: z.boolean().optional().default(false),
  interval:        z.number().optional(), // seconds
});

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/tybobox/gelato/tasks
 * Create a Gelato automation task (e.g., auto-rebalance yield vault).
 */
router.post("/tasks", async (req: Request, res: Response) => {
  if (!GELATO_API_KEY) {
    res.status(503).json({ error: "GELATO_API_KEY not configured" });
    return;
  }

  const parsed = CreateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    return;
  }

  try {
    const data = await gelatoFetch("/tasks/create", "POST", {
      name:            parsed.data.name,
      chainId:         parsed.data.chainId,
      targetContract:  parsed.data.targetContract,
      timeInterval:    parsed.data.interval ? { every: parsed.data.interval } : undefined,
    });
    req.log.info({ taskId: (data as any).taskId }, "Gelato task created");
    res.json(data);
  } catch (err: any) {
    req.log.error({ err: err.message }, "Gelato task creation failed");
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/tybobox/gelato/tasks/:taskId
 */
router.get("/tasks/:taskId", async (req: Request, res: Response) => {
  if (!GELATO_API_KEY) {
    res.status(503).json({ error: "GELATO_API_KEY not configured" });
    return;
  }

  try {
    const data = await gelatoFetch(`/tasks/${req.params.taskId}`);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/tybobox/gelato/tasks/:taskId
 */
router.delete("/tasks/:taskId", async (req: Request, res: Response) => {
  if (!GELATO_API_KEY) {
    res.status(503).json({ error: "GELATO_API_KEY not configured" });
    return;
  }

  try {
    const data = await gelatoFetch(`/tasks/${req.params.taskId}`, "DELETE");
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/tybobox/gelato/tasks
 * List all automation tasks for the operator.
 */
router.get("/tasks", async (req: Request, res: Response) => {
  if (!GELATO_API_KEY) {
    res.status(503).json({ error: "GELATO_API_KEY not configured" });
    return;
  }

  try {
    const data = await gelatoFetch("/tasks");
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
