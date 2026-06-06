import React, { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";
import { VINCENT_APP_ID } from "../lib/vincent";

export default function LoginPage() {
  const { login, user } = useAuth();
  const [, setLocation] = useLocation();
  const [email, setEmail]     = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  if (user) { setLocation("/dashboard"); return null; }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email);
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err.message ?? "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-center min-h-[70vh]">
      <div className="glass-card p-8 w-full max-w-md flex flex-col gap-6">
        <div className="text-center flex flex-col gap-2">
          <span className="text-5xl">🎁</span>
          <h1 className="text-2xl font-bold text-white">Welcome to tyBoBox</h1>
          <p className="text-gray-400 text-sm">
            Enter your email to receive a magic link — no password needed.
            <br />Your embedded wallet is created automatically.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm text-purple-300 font-medium">Email address</label>
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" required disabled={loading}
              className="input-dark px-4 py-3 w-full"
            />
          </div>

          {error && (
            <div className="text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg px-4 py-2">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading || !email}
                  className="btn-glow py-3 rounded-xl text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Sending magic link…
              </span>
            ) : "Continue with Email"}
          </button>
        </form>

        {VINCENT_APP_ID > 0 && (
          <>
            <div className="relative flex items-center gap-3">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-xs text-gray-500">or use AI agent wallet</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
            <button
              type="button"
              onClick={() => setLocation("/vincent")}
              className="py-3 rounded-xl text-purple-300 font-semibold border border-purple-700/40 hover:border-purple-500/60 transition-colors flex items-center justify-center gap-2"
            >
              <span>🤖</span> Connect with Vincent
            </button>
          </>
        )}

        <div className="text-xs text-gray-500 text-center leading-relaxed">
          Powered by <span className="text-purple-400">Magic.link</span>.
          Your wallet is non-custodial and recoverable via email.
          <br />No seed phrases. No passwords.
        </div>
      </div>
    </div>
  );
}
