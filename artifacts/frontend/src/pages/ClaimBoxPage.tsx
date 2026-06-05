import React, { useState, useEffect } from "react";
import { useParams } from "wouter";
import { parseClaimUrl, relayedClaim } from "../lib/tybobox";
import { useAuth } from "../hooks/useAuth";
import { config } from "../lib/config";

type ClaimStep = "input" | "claiming" | "done" | "error";

export default function ClaimBoxPage() {
  const params = useParams<{ boxId?: string }>();
  const { user } = useAuth();

  const [claimInput, setClaimInput] = useState("");
  const [recipient, setRecipient] = useState("");
  const [step, setStep] = useState<ClaimStep>("input");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{ boxId: string; secret: string } | null>(null);

  // Auto-parse from URL if boxId param exists
  useEffect(() => {
    const raw = params.boxId;
    if (raw) {
      const result = parseClaimUrl(raw);
      if (result) {
        setParsed(result);
        setClaimInput(raw);
      }
    }
  }, [params.boxId]);

  // Pre-fill recipient from logged-in user
  useEffect(() => {
    if (user?.address) setRecipient(user.address);
  }, [user]);

  function handleParse() {
    const result = parseClaimUrl(claimInput.trim());
    if (!result) {
      setErrorMsg("Invalid claim link or QR code. Please check and try again.");
      return;
    }
    setErrorMsg(null);
    setParsed(result);
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed) return;
    setErrorMsg(null);
    setStep("claiming");

    try {
      const result = await relayedClaim(parsed.boxId, parsed.secret, recipient);
      setTxHash(result.txHash);
      setStep("done");
    } catch (err: any) {
      setErrorMsg(err.message ?? "Claim failed");
      setStep("error");
    }
  }

  // ── Success ───────────────────────────────────────────────────────────────────
  if (step === "done") {
    return (
      <div className="max-w-lg mx-auto flex flex-col items-center gap-6 text-center py-12">
        <div className="text-7xl animate-bounce">🎉</div>
        <div>
          <h1 className="text-2xl font-bold text-white">Gift Claimed!</h1>
          <p className="text-gray-400 text-sm mt-1">Tokens are on their way to your wallet.</p>
        </div>
        {txHash && (
          <a
            href={`${config.explorerUrl}/tx/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-400 hover:text-purple-300 text-sm"
          >
            View transaction on Explorer →
          </a>
        )}
        <div className="text-xs text-gray-500">
          Gas was sponsored by the tyBoBox relayer — you paid $0.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Claim Your Gift</h1>
        <p className="text-gray-400 text-sm mt-1">
          Paste your claim link or scan a QR code. Claiming is free — no gas needed.
        </p>
      </div>

      <div className="glass-card p-6 flex flex-col gap-5">
        {/* Step 1: claim link input */}
        {!parsed ? (
          <div className="flex flex-col gap-3">
            <label className="text-sm text-purple-300 font-medium">Claim Link or Code</label>
            <textarea
              value={claimInput}
              onChange={(e) => setClaimInput(e.target.value)}
              placeholder="Paste your claim URL here…"
              rows={3}
              className="input-dark px-3 py-2.5 w-full resize-none font-mono text-sm"
            />
            {errorMsg && (
              <div className="text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg px-4 py-2">
                {errorMsg}
              </div>
            )}
            <button
              onClick={handleParse}
              disabled={!claimInput.trim()}
              className="btn-glow py-2.5 rounded-xl text-white font-semibold disabled:opacity-50"
            >
              Validate Link
            </button>
          </div>
        ) : (
          /* Step 2: claim form */
          <form onSubmit={handleClaim} className="flex flex-col gap-4">
            <div className="flex items-center gap-2 bg-green-900/20 border border-green-700/30 rounded-lg px-4 py-3">
              <span className="text-green-400">✓</span>
              <span className="text-sm text-green-300">Valid gift detected</span>
              <button
                type="button"
                onClick={() => { setParsed(null); setClaimInput(""); }}
                className="ml-auto text-xs text-gray-500 hover:text-gray-300"
              >
                Change
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm text-purple-300 font-medium">Your Wallet Address (recipient)</label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="0x…"
                required
                className="input-dark px-3 py-2.5 w-full font-mono text-sm"
              />
              {!user && (
                <p className="text-xs text-gray-500">
                  No wallet? <a href="/login" className="text-purple-400 hover:text-purple-300">Login with email</a> to get one automatically.
                </p>
              )}
            </div>

            {(step === "error" && errorMsg) && (
              <div className="text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg px-4 py-2">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={step === "claiming" || !recipient}
              className="btn-glow py-3 rounded-xl text-white font-semibold disabled:opacity-50"
            >
              {step === "claiming" ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Claiming (gasless)…
                </span>
              ) : (
                "Claim Gift (Free)"
              )}
            </button>

            <div className="text-xs text-gray-500 text-center">
              Gas is sponsored by the tyBoBox relayer. You pay $0.
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
