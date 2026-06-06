import { useEffect } from "react";
import { useLocation } from "wouter";
import { useVincent } from "../hooks/useVincent";

export default function VincentPage() {
  const { user, loading, isConnected, isConfigured, connect, disconnect } =
    useVincent();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!loading && isConnected) {
      setLocation("/dashboard");
    }
  }, [loading, isConnected, setLocation]);

  return (
    <div className="flex items-center justify-center min-h-[70vh]">
      <div className="glass-card p-8 w-full max-w-md flex flex-col gap-6">
        <div className="text-center flex flex-col gap-2">
          <span className="text-5xl">🤖</span>
          <h1 className="text-2xl font-bold text-white">Connect with Vincent</h1>
          <p className="text-gray-400 text-sm">
            Vincent is an AI-agent wallet platform by Lit Protocol.
            <br />
            Authorize tyBoBox to act on your behalf with policy-enforced
            spending limits.
          </p>
        </div>

        {!isConfigured && (
          <div className="text-sm text-amber-400 bg-amber-900/20 border border-amber-700/30 rounded-lg px-4 py-3 text-center">
            <strong>Vincent App ID not set.</strong>
            <br />
            Add <code className="text-amber-300">VITE_VINCENT_APP_ID</code> to
            your environment variables to enable this feature.
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-4">
            <span className="w-6 h-6 border-2 border-purple-400/40 border-t-purple-400 rounded-full animate-spin" />
          </div>
        ) : isConnected ? (
          <div className="flex flex-col gap-3">
            <div className="text-sm text-green-400 bg-green-900/20 border border-green-700/30 rounded-lg px-4 py-3 text-center">
              ✓ Connected to Vincent — redirecting to dashboard…
            </div>
            <button
              onClick={disconnect}
              className="text-xs text-gray-500 hover:text-red-400 transition-colors text-center"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <button
              onClick={connect}
              disabled={!isConfigured}
              className="btn-glow py-3 rounded-xl text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Authorize via Vincent
            </button>

            <div className="relative flex items-center gap-3">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-xs text-gray-500">or</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <button
              onClick={() => setLocation("/login")}
              className="py-3 rounded-xl text-purple-300 font-semibold border border-purple-700/40 hover:border-purple-500/60 transition-colors"
            >
              Sign in with Email instead
            </button>
          </div>
        )}

        <div className="text-xs text-gray-500 text-center leading-relaxed">
          Powered by{" "}
          <a
            href="https://heyvincent.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-400 hover:underline"
          >
            heyVincent.ai
          </a>{" "}
          ·{" "}
          <a
            href="https://developer.litprotocol.com/vincent"
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-400 hover:underline"
          >
            Lit Protocol
          </a>
          <br />
          Your agent wallet operates under policies you define. No surprise
          transactions.
        </div>
      </div>
    </div>
  );
}
