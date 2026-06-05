import React from "react";
import { Link } from "wouter";
import { useAuth } from "../hooks/useAuth";

const features = [
  {
    icon: "🔐",
    title: "ZK-Secured",
    desc: "Gifts locked behind a cryptographic commitment. Only the recipient with the secret can claim.",
  },
  {
    icon: "⛽",
    title: "Gasless Claims",
    desc: "Recipients never pay gas. Alchemy Paymaster + Sequence relayer sponsors every claim.",
  },
  {
    icon: "📦",
    title: "QR Gift Codes",
    desc: "Wrap any ERC-20 or native MATIC/ETH. Share a QR code or link — no wallet needed to receive.",
  },
  {
    icon: "🌉",
    title: "Cross-Chain Gifts",
    desc: "Send gifts across chains via LayerZero OFT. One gift, any chain the recipient prefers.",
  },
  {
    icon: "📈",
    title: "Yield While Waiting",
    desc: "Unclaimed gifts earn yield via Gelato-managed vault rebalancing. Recipient gets more.",
  },
  {
    icon: "📊",
    title: "Operator Dashboard",
    desc: "Real-time analytics via DUNE. Track gift flows, claim rates, and protocol revenue.",
  },
];

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col gap-20">
      {/* Hero */}
      <section className="flex flex-col items-center text-center gap-8 pt-12">
        <div className="relative">
          <div className="absolute inset-0 blur-3xl opacity-30 rounded-full"
               style={{ background: "radial-gradient(circle, #8b5cf6, #ec4899)" }} />
          <span className="relative text-8xl animate-float select-none">🎁</span>
        </div>

        <div className="flex flex-col gap-4 max-w-3xl">
          <h1 className="text-5xl sm:text-6xl font-extrabold leading-tight">
            <span className="gradient-text">Crypto Gift Boxes</span>
            <br />
            <span className="text-white">for Everyone</span>
          </h1>
          <p className="text-lg text-gray-400 max-w-xl mx-auto">
            Send ERC-20 tokens or MATIC as a surprise gift on Polygon.
            Recipients claim gaslessly — no wallet required. Powered by Alchemy, Sequence, and Magic.link.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <Link href={user ? "/create" : "/login"}>
            <button className="btn-glow px-8 py-3 rounded-xl text-white font-semibold text-lg">
              Create a Gift Box
            </button>
          </Link>
          <Link href="/claim">
            <button className="px-8 py-3 rounded-xl font-semibold text-lg border border-purple-700/50 text-purple-300 hover:border-purple-500 hover:text-purple-100 transition-all">
              Claim a Gift
            </button>
          </Link>
        </div>

        {/* Stats */}
        <div className="flex flex-wrap gap-8 justify-center mt-4">
          {[
            { label: "Protocol", value: "Polygon zkEVM" },
            { label: "Gas Cost", value: "$0 for recipients" },
            { label: "Networks", value: "Testnet + Mainnet" },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-xl font-bold gradient-text">{stat.value}</div>
              <div className="text-sm text-gray-500">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="flex flex-col gap-8">
        <h2 className="text-3xl font-bold text-center text-white">How It Works</h2>
        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { step: "1", title: "Create", desc: "Login with Magic email. Choose a token, set an amount, optionally add an expiry and message. We generate a secret commitment on-chain." },
            { step: "2", title: "Share", desc: "Get a QR code or shareable link containing the encrypted claim secret. Send it however you like — text, email, card." },
            { step: "3", title: "Claim", desc: "Recipient opens the link, enters their address (or logs in with Magic). Backend relayer pays gas. Tokens arrive instantly." },
          ].map((item) => (
            <div key={item.step} className="glass-card p-6 flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg"
                   style={{ background: "linear-gradient(135deg, #8b5cf6, #ec4899)" }}>
                {item.step}
              </div>
              <h3 className="text-lg font-semibold text-white">{item.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="flex flex-col gap-8">
        <h2 className="text-3xl font-bold text-center text-white">Built on Best-in-Class Infrastructure</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => (
            <div key={f.title} className="glass-card p-5 flex flex-col gap-2 hover:border-purple-500/40 transition-colors">
              <span className="text-3xl">{f.icon}</span>
              <h3 className="text-base font-semibold text-white">{f.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tech stack */}
      <section className="glass-card p-8 flex flex-col gap-6">
        <h2 className="text-2xl font-bold text-white text-center">Tech Stack</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { name: "Alchemy",  role: "AA + Paymaster + Webhooks" },
            { name: "Magic.link", role: "Email wallet login" },
            { name: "Sequence", role: "Embedded wallet + relayer" },
            { name: "GetBlock",  role: "Dedicated mainnet RPC" },
            { name: "Polygon zkEVM", role: "L2 execution layer" },
            { name: "Gelato",   role: "Auto-rebalance & conversion" },
            { name: "LayerZero", role: "Cross-chain OFT gifts" },
            { name: "DUNE",     role: "Operator analytics" },
          ].map((t) => (
            <div key={t.name} className="flex flex-col gap-1 p-3 rounded-lg"
                 style={{ background: "rgba(139,92,246,0.07)", border: "1px solid rgba(139,92,246,0.15)" }}>
              <span className="text-sm font-semibold text-purple-300">{t.name}</span>
              <span className="text-xs text-gray-500">{t.role}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
