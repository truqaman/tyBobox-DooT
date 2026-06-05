/**
 * On-chain event indexer for TyBoBox.
 *
 * Polls the blockchain for BoxCreated, BoxClaimed, and BoxRefunded events
 * using ethers.js getLogs. Stores indexed events in-memory (swap with
 * Drizzle/Postgres for production persistence).
 *
 * The indexer runs as a background loop started at server boot.
 */

import { ethers } from "ethers";
import { logger } from "./logger";

// ── ABI fragments (events only) ────────────────────────────────────────────────
const TYBOBOX_ABI = [
  "event BoxCreated(bytes32 indexed boxId, address indexed sender, address token, uint256 amount, bytes32 commitment, uint64 expiresAt)",
  "event BoxClaimed(bytes32 indexed boxId, address indexed recipient, uint256 netAmount, uint256 fee)",
  "event BoxRefunded(bytes32 indexed boxId, address indexed sender, uint256 amount)",
];

// ── Types ──────────────────────────────────────────────────────────────────────

export type EventKind = "BoxCreated" | "BoxClaimed" | "BoxRefunded";

export interface IndexedEvent {
  kind:         EventKind;
  boxId:        string;
  blockNumber:  number;
  txHash:       string;
  timestamp:    number;     // unix seconds (approximated from block)
  data:         Record<string, string>;
}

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

// ── In-memory store ────────────────────────────────────────────────────────────

const events: IndexedEvent[] = [];
const boxes = new Map<string, IndexedBox>();

let lastIndexedBlock = 0;
let indexerRunning   = false;
let indexerInterval: NodeJS.Timeout | null = null;

// ── Config ─────────────────────────────────────────────────────────────────────

const RPC_URL          = process.env.RPC_URL ?? "https://rpc.cardona.zkevm-rpc.com";
const CONTRACT_ADDRESS = process.env.TYBOBOX_CONTRACT_ADDRESS ?? "";
const POLL_INTERVAL_MS = parseInt(process.env.INDEXER_POLL_MS ?? "15000");
const START_BLOCK      = parseInt(process.env.INDEXER_START_BLOCK ?? "0");
const BLOCK_CHUNK      = 500; // max blocks per getLogs call

// ── Provider + contract ────────────────────────────────────────────────────────

function getProvider() {
  return new ethers.JsonRpcProvider(RPC_URL);
}

function getContract(provider: ethers.Provider) {
  return new ethers.Contract(CONTRACT_ADDRESS, TYBOBOX_ABI, provider);
}

// ── Event handlers ─────────────────────────────────────────────────────────────

function handleBoxCreated(log: ethers.Log, parsed: ethers.LogDescription, blockTs: number) {
  const boxId     = parsed.args[0] as string;
  const sender    = parsed.args[1] as string;
  const token     = parsed.args[2] as string;
  const amount    = (parsed.args[3] as bigint).toString();
  const commitment = parsed.args[4] as string;
  const expiresAt = Number(parsed.args[5] as bigint);

  const event: IndexedEvent = {
    kind:        "BoxCreated",
    boxId,
    blockNumber: log.blockNumber,
    txHash:      log.transactionHash,
    timestamp:   blockTs,
    data:        { sender, token, amount, commitment, expiresAt: String(expiresAt) },
  };

  events.push(event);
  boxes.set(boxId, {
    boxId,
    sender,
    token,
    amount,
    commitment,
    expiresAt,
    claimed:      false,
    refunded:     false,
    createdBlock: log.blockNumber,
    createdTx:    log.transactionHash,
    createdAt:    blockTs,
  });
}

function handleBoxClaimed(log: ethers.Log, parsed: ethers.LogDescription, blockTs: number) {
  const boxId     = parsed.args[0] as string;
  const recipient = parsed.args[1] as string;
  const netAmount = (parsed.args[2] as bigint).toString();
  const fee       = (parsed.args[3] as bigint).toString();

  events.push({
    kind:        "BoxClaimed",
    boxId,
    blockNumber: log.blockNumber,
    txHash:      log.transactionHash,
    timestamp:   blockTs,
    data:        { recipient, netAmount, fee },
  });

  const box = boxes.get(boxId);
  if (box) {
    box.claimed    = true;
    box.recipient  = recipient;
    box.netAmount  = netAmount;
    box.fee        = fee;
    box.claimedAt  = blockTs;
  }
}

function handleBoxRefunded(log: ethers.Log, parsed: ethers.LogDescription, blockTs: number) {
  const boxId  = parsed.args[0] as string;
  const sender = parsed.args[1] as string;
  const amount = (parsed.args[2] as bigint).toString();

  events.push({
    kind:        "BoxRefunded",
    boxId,
    blockNumber: log.blockNumber,
    txHash:      log.transactionHash,
    timestamp:   blockTs,
    data:        { sender, amount },
  });

  const box = boxes.get(boxId);
  if (box) {
    box.refunded   = true;
    box.refundedAt = blockTs;
  }
}

// ── Block timestamp cache ──────────────────────────────────────────────────────

const blockTimestampCache = new Map<number, number>();

async function getBlockTimestamp(provider: ethers.Provider, blockNumber: number): Promise<number> {
  if (blockTimestampCache.has(blockNumber)) {
    return blockTimestampCache.get(blockNumber)!;
  }
  const block = await provider.getBlock(blockNumber);
  const ts = block?.timestamp ?? Math.floor(Date.now() / 1000);
  blockTimestampCache.set(blockNumber, ts);
  return ts;
}

// ── Main indexer tick ──────────────────────────────────────────────────────────

async function tick() {
  if (!CONTRACT_ADDRESS) return;

  try {
    const provider    = getProvider();
    const contract    = getContract(provider);
    const latestBlock = await provider.getBlockNumber();

    const fromBlock = lastIndexedBlock > 0
      ? lastIndexedBlock + 1
      : Math.max(0, latestBlock - 10_000); // on first run, look back 10k blocks

    if (fromBlock > latestBlock) return;

    // Chunk to avoid getLogs limits
    let from = fromBlock;
    while (from <= latestBlock) {
      const to = Math.min(from + BLOCK_CHUNK - 1, latestBlock);

      const filter = {
        address:   CONTRACT_ADDRESS,
        fromBlock: from,
        toBlock:   to,
      };

      const logs = await provider.getLogs(filter);
      const iface = contract.interface;

      // Group logs by block for timestamp batching
      const blockNums = [...new Set(logs.map(l => l.blockNumber))];
      const blockTsMap = new Map<number, number>();
      for (const bn of blockNums) {
        blockTsMap.set(bn, await getBlockTimestamp(provider, bn));
      }

      for (const log of logs) {
        try {
          const parsed = iface.parseLog({ topics: [...log.topics], data: log.data });
          if (!parsed) continue;
          const ts = blockTsMap.get(log.blockNumber) ?? Math.floor(Date.now() / 1000);

          switch (parsed.name) {
            case "BoxCreated":  handleBoxCreated(log, parsed, ts);  break;
            case "BoxClaimed":  handleBoxClaimed(log, parsed, ts);  break;
            case "BoxRefunded": handleBoxRefunded(log, parsed, ts); break;
          }
        } catch {
          // ignore unparseable logs from other contracts
        }
      }

      from = to + 1;
    }

    lastIndexedBlock = latestBlock;
    logger.debug({ lastBlock: latestBlock, totalBoxes: boxes.size }, "Indexer tick complete");
  } catch (err: any) {
    logger.warn({ err: err.message }, "Indexer tick error (will retry)");
  }
}

// ── Public API ─────────────────────────────────────────────────────────────────

export function startIndexer() {
  if (!CONTRACT_ADDRESS) {
    logger.info("TYBOBOX_CONTRACT_ADDRESS not set — indexer disabled");
    return;
  }
  if (indexerRunning) return;

  indexerRunning = true;
  logger.info({ rpc: RPC_URL, contract: CONTRACT_ADDRESS }, "Starting event indexer");

  // Run immediately, then on interval
  tick().catch(err => logger.error({ err }, "Indexer initial tick failed"));
  indexerInterval = setInterval(() => {
    tick().catch(err => logger.error({ err }, "Indexer tick failed"));
  }, POLL_INTERVAL_MS);
}

export function stopIndexer() {
  if (indexerInterval) {
    clearInterval(indexerInterval);
    indexerInterval = null;
  }
  indexerRunning = false;
}

export function getIndexedBoxes(): IndexedBox[] {
  return [...boxes.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function getIndexedBox(boxId: string): IndexedBox | undefined {
  return boxes.get(boxId);
}

export function getIndexedEvents(opts?: { kind?: EventKind; boxId?: string; limit?: number }): IndexedEvent[] {
  let result = [...events];
  if (opts?.kind)  result = result.filter(e => e.kind  === opts.kind);
  if (opts?.boxId) result = result.filter(e => e.boxId === opts.boxId);
  result = result.sort((a, b) => b.blockNumber - a.blockNumber);
  if (opts?.limit) result = result.slice(0, opts.limit);
  return result;
}

export function getStats(): IndexerStats {
  const allBoxes   = [...boxes.values()];
  const claimed    = allBoxes.filter(b => b.claimed).length;
  const refunded   = allBoxes.filter(b => b.refunded).length;
  const unclaimed  = allBoxes.length - claimed - refunded;

  let totalVolumeWei = 0n;
  let totalFeesWei   = 0n;

  for (const b of allBoxes) {
    try { totalVolumeWei += BigInt(b.amount); } catch {}
  }
  for (const e of events) {
    if (e.kind === "BoxClaimed") {
      try { totalFeesWei += BigInt(e.data.fee ?? "0"); } catch {}
    }
  }

  return {
    lastBlock:       lastIndexedBlock,
    totalBoxes:      allBoxes.length,
    totalClaimed:    claimed,
    totalRefunded:   refunded,
    totalUnclaimed:  unclaimed,
    totalVolumeWei:  totalVolumeWei.toString(),
    totalFeesWei:    totalFeesWei.toString(),
    isRunning:       indexerRunning,
    contractAddress: CONTRACT_ADDRESS,
  };
}
