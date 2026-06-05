import React, { useState } from "react";
import { useLocation } from "wouter";
import { ethers } from "ethers";
import QRCodeDisplay from "../components/QRCodeDisplay";
import { useAuth } from "../hooks/useAuth";
import { getMagicProvider } from "../lib/magic";
import {
  getTyBoBoxContract,
  getERC20Contract,
  generateSecret,
  computeCommitment,
  computeBoxId,
  buildClaimUrl,
  registerBox,
} from "../lib/tybobox";
import { config } from "../lib/config";

// MATIC/native placeholder address
const NATIVE_TOKEN = "0x0000000000000000000000000000000000000000";

type Step = "form" | "approving" | "creating" | "done";

interface CreatedBox {
  boxId: string;
  secret: string;
  claimUrl: string;
  txHash: string;
}

export default function CreateBoxPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const [token, setToken]     = useState(NATIVE_TOKEN);
  const [amount, setAmount]   = useState("");
  const [expiry, setExpiry]   = useState("");
  const [message, setMessage] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [step, setStep]       = useState<Step>("form");
  const [error, setError]     = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedBox | null>(null);
  const [copied, setCopied]   = useState(false);

  const isNative = token === NATIVE_TOKEN || !token;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-gray-400">You must be logged in to create a gift box.</p>
        <button onClick={() => setLocation("/login")} className="btn-glow px-6 py-2 rounded-xl text-white font-semibold">
          Login
        </button>
      </div>
    );
  }

  if (!config.tyBoBoxAddress) {
    return (
      <div className="glass-card p-6 max-w-xl mx-auto text-center">
        <h2 className="text-xl font-bold text-white mb-2">Contract Not Deployed</h2>
        <p className="text-gray-400 text-sm">
          Set <code className="text-purple-300">VITE_TYBOBOX_ADDRESS</code> in your{" "}
          <code className="text-purple-300">.env</code> after deploying the contract.
        </p>
      </div>
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      const provider = await getMagicProvider();
      const signer   = await provider.getSigner();
      const address  = await signer.getAddress();

      const secret     = generateSecret();
      const nonce      = Date.now();
      const boxId      = computeBoxId(address, nonce);
      const commitment = computeCommitment(secret, address); // recipient = sender by default; can be overridden
      const expiresAt  = expiry
        ? BigInt(Math.floor(new Date(expiry).getTime() / 1000))
        : 0n;

      const contract = getTyBoBoxContract(signer);

      if (isNative) {
        // Native MATIC/ETH
        const parsedAmount = ethers.parseEther(amount);
        setStep("creating");
        const tx = await contract.createNativeBox(boxId, commitment, expiresAt, {
          value: parsedAmount,
        });
        const receipt = await tx.wait();

        const claimUrl = buildClaimUrl(boxId, secret);
        await registerBox({
          boxId,
          sender:   address,
          token:    NATIVE_TOKEN,
          amount:   parsedAmount.toString(),
          commitment,
          expiresAt: Number(expiresAt),
          message:   message || undefined,
          recipientEmail: recipientEmail || undefined,
          network: "polygonZkEvmTestnet",
        });

        setCreated({ boxId, secret, claimUrl, txHash: receipt.hash });
        setStep("done");
      } else {
        // ERC-20
        const erc20 = getERC20Contract(token, signer);
        const decimals    = await erc20.decimals();
        const parsedAmount = ethers.parseUnits(amount, decimals);

        // Check & approve
        const allowance = await erc20.allowance(address, config.tyBoBoxAddress);
        if (allowance < parsedAmount) {
          setStep("approving");
          const approveTx = await erc20.approve(config.tyBoBoxAddress, parsedAmount);
          await approveTx.wait();
        }

        setStep("creating");
        const tx = await contract.createBox(boxId, token, parsedAmount, commitment, expiresAt);
        const receipt = await tx.wait();

        const claimUrl = buildClaimUrl(boxId, secret);
        await registerBox({
          boxId,
          sender:    address,
          token,
          amount:    parsedAmount.toString(),
          commitment,
          expiresAt: Number(expiresAt),
          message:   message || undefined,
          recipientEmail: recipientEmail || undefined,
          network: "polygonZkEvmTestnet",
        });

        setCreated({ boxId, secret, claimUrl, txHash: receipt.hash });
        setStep("done");
      }
    } catch (err: any) {
      setError(err.message ?? "Transaction failed");
      setStep("form");
    }
  }

  function copyLink() {
    if (!created) return;
    navigator.clipboard.writeText(created.claimUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // ── Success view ─────────────────────────────────────────────────────────────
  if (step === "done" && created) {
    return (
      <div className="max-w-lg mx-auto flex flex-col gap-6">
        <div className="text-center">
          <div className="text-5xl mb-3">🎉</div>
          <h1 className="text-2xl font-bold text-white">Gift Box Created!</h1>
          <p className="text-gray-400 text-sm mt-1">Share the link or QR code with your recipient.</p>
        </div>

        <div className="glass-card p-6 flex flex-col gap-4">
          <QRCodeDisplay value={created.claimUrl} size={220} />

          <div className="flex flex-col gap-2">
            <label className="text-xs text-purple-300 font-medium">Claim Link</label>
            <div className="flex gap-2">
              <input
                readOnly
                value={created.claimUrl}
                className="input-dark px-3 py-2 text-xs flex-1 truncate"
              />
              <button onClick={copyLink} className="btn-glow px-4 py-2 rounded-lg text-white text-sm font-medium whitespace-nowrap">
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>

          <div className="text-xs text-gray-500 bg-yellow-900/20 border border-yellow-700/30 rounded-lg px-3 py-2">
            Keep the claim link safe — it contains the secret. Anyone with this link can claim the gift.
          </div>

          <a
            href={`${config.explorerUrl}/tx/${created.txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-purple-400 hover:text-purple-300 text-center"
          >
            View on Explorer →
          </a>
        </div>

        <button
          onClick={() => { setStep("form"); setCreated(null); setAmount(""); setMessage(""); }}
          className="text-sm text-gray-500 hover:text-gray-300 text-center"
        >
          Create another gift
        </button>
      </div>
    );
  }

  // ── Form / loading view ───────────────────────────────────────────────────────
  const isPending = step === "approving" || step === "creating";

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Create a Gift Box</h1>
        <p className="text-gray-400 text-sm mt-1">Lock tokens on-chain with a ZK commitment. Share a claim link.</p>
      </div>

      <form onSubmit={handleCreate} className="glass-card p-6 flex flex-col gap-5">
        {/* Token type */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm text-purple-300 font-medium">Token</label>
          <select
            value={token}
            onChange={(e) => setToken(e.target.value)}
            disabled={isPending}
            className="input-dark px-3 py-2.5 w-full"
          >
            <option value={NATIVE_TOKEN}>MATIC / ETH (native)</option>
            <option value="custom">ERC-20 (enter address below)</option>
          </select>
        </div>

        {token === "custom" && (
          <div className="flex flex-col gap-1.5">
            <label className="text-sm text-purple-300 font-medium">Token Contract Address</label>
            <input
              type="text"
              placeholder="0x…"
              onChange={(e) => setToken(e.target.value)}
              disabled={isPending}
              className="input-dark px-3 py-2.5 w-full font-mono text-sm"
            />
          </div>
        )}

        {/* Amount */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm text-purple-300 font-medium">Amount</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.0"
            min="0"
            step="any"
            required
            disabled={isPending}
            className="input-dark px-3 py-2.5 w-full"
          />
        </div>

        {/* Expiry */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm text-purple-300 font-medium">
            Expiry <span className="text-gray-500">(optional — you can reclaim after this date)</span>
          </label>
          <input
            type="datetime-local"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            disabled={isPending}
            className="input-dark px-3 py-2.5 w-full"
          />
        </div>

        {/* Message */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm text-purple-300 font-medium">
            Gift Message <span className="text-gray-500">(optional)</span>
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Happy birthday! 🎂"
            rows={2}
            maxLength={500}
            disabled={isPending}
            className="input-dark px-3 py-2.5 w-full resize-none"
          />
        </div>

        {/* Recipient email */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm text-purple-300 font-medium">
            Recipient Email <span className="text-gray-500">(optional, for records)</span>
          </label>
          <input
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="recipient@example.com"
            disabled={isPending}
            className="input-dark px-3 py-2.5 w-full"
          />
        </div>

        {error && (
          <div className="text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg px-4 py-2">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending || !amount}
          className="btn-glow py-3 rounded-xl text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {step === "approving" ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Approving token…
            </span>
          ) : step === "creating" ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Creating on-chain…
            </span>
          ) : (
            "Create Gift Box"
          )}
        </button>
      </form>
    </div>
  );
}
