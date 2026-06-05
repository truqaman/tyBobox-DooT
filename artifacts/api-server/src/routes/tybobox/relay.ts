import { Router, Request, Response } from "express";
import { ethers } from "ethers";
import { z } from "zod";

const router = Router();

// ── Sequence relayer helpers ───────────────────────────────────────────────────

const SEQUENCE_RELAYER_URL = process.env.SEQUENCE_RELAYER_URL ?? "https://polygon.sequence.app/rpc/Relayer";
const SEQUENCE_PROJECT_KEY = process.env.SEQUENCE_PROJECT_KEY ?? "";
const CONTRACT_ADDRESS     = process.env.TYBOBOX_CONTRACT_ADDRESS ?? "";

const TYBOBOX_ABI = [
  "function claimBox(bytes32 boxId, bytes32 secret, address recipient) external",
];

function getRelayerSigner(): ethers.Wallet | null {
  const pk = process.env.RELAYER_PRIVATE_KEY;
  if (!pk) return null;

  const provider = new ethers.JsonRpcProvider(
    process.env.RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com"
  );
  return new ethers.Wallet(pk, provider);
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const ClaimRelaySchema = z.object({
  boxId:     z.string().startsWith("0x"),
  secret:    z.string().startsWith("0x"),
  recipient: z.string().startsWith("0x"),
});

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/tybobox/relay/claim
 * Gas-sponsored claim via the backend relayer wallet.
 * The backend pays gas on behalf of the recipient (gasless UX).
 */
router.post("/claim", async (req: Request, res: Response) => {
  const parsed = ClaimRelaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    return;
  }

  const signer = getRelayerSigner();
  if (!signer) {
    res.status(503).json({
      error: "Relayer not configured",
      hint:  "Set RELAYER_PRIVATE_KEY in environment",
    });
    return;
  }

  if (!CONTRACT_ADDRESS) {
    res.status(503).json({
      error: "Contract address not configured",
      hint:  "Set TYBOBOX_CONTRACT_ADDRESS in environment",
    });
    return;
  }

  const { boxId, secret, recipient } = parsed.data;

  try {
    const contract = new ethers.Contract(CONTRACT_ADDRESS, TYBOBOX_ABI, signer);
    const tx = await contract.claimBox(boxId, secret, recipient);
    req.log.info({ txHash: tx.hash, boxId, recipient }, "Relay claim submitted");

    const receipt = await tx.wait();
    req.log.info({ txHash: receipt.hash, blockNumber: receipt.blockNumber }, "Relay claim confirmed");

    res.json({
      success:     true,
      txHash:      receipt.hash,
      blockNumber: receipt.blockNumber,
    });
  } catch (err: any) {
    req.log.error({ err: err.message }, "Relay claim failed");
    res.status(500).json({ error: "Relay failed", details: err.message });
  }
});

/**
 * GET /api/tybobox/relay/status/:txHash
 * Check the status of a submitted relay transaction.
 */
router.get("/status/:txHash", async (req: Request<{ txHash: string }>, res: Response) => {
  const { txHash } = req.params;
  const provider = new ethers.JsonRpcProvider(
    process.env.RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com"
  );

  try {
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt) {
      res.json({ status: "pending" });
      return;
    }
    res.json({
      status:      receipt.status === 1 ? "confirmed" : "failed",
      blockNumber: receipt.blockNumber,
      txHash:      receipt.hash,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/tybobox/relay/estimate
 * Estimate gas for a claim (Alchemy Paymaster simulation).
 */
router.post("/estimate", async (req: Request, res: Response) => {
  const { boxId, secret, recipient } = req.body as {
    boxId: string; secret: string; recipient: string;
  };

  const alchemyKey = process.env.ALCHEMY_API_KEY;
  if (!alchemyKey || !CONTRACT_ADDRESS) {
    res.json({ estimatedGas: "100000", estimatedCostUsd: "~$0.001" });
    return;
  }

  try {
    const provider = new ethers.JsonRpcProvider(
      `https://polygonzkevm-cardona.g.alchemy.com/v2/${alchemyKey}`
    );
    const iface = new ethers.Interface(TYBOBOX_ABI);
    const data  = iface.encodeFunctionData("claimBox", [boxId, secret, recipient]);

    const gas = await provider.estimateGas({ to: CONTRACT_ADDRESS, data });
    res.json({ estimatedGas: gas.toString() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
