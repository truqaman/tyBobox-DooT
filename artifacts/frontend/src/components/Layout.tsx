import React from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout, loading } = useAuth();
  const [location] = useLocation();

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--color-bg-dark)" }}>
      {/* Nav */}
      <nav className="border-b border-purple-900/40 backdrop-blur-md sticky top-0 z-50"
           style={{ background: "rgba(10,10,15,0.85)" }}>
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          {/* Logo */}
          <Link href="/">
            <span className="flex items-center gap-2 cursor-pointer">
              <span className="text-2xl">🎁</span>
              <span className="font-bold text-xl gradient-text">tyBoBox</span>
            </span>
          </Link>

          {/* Nav links */}
          <div className="hidden sm:flex items-center gap-6">
            <NavLink href="/create"    active={location === "/create"}>Create</NavLink>
            <NavLink href="/claim"     active={location.startsWith("/claim")}>Claim</NavLink>
            <NavLink href="/dashboard" active={location === "/dashboard"}>Dashboard</NavLink>
          </div>

          {/* Auth */}
          <div className="flex items-center gap-3">
            {loading ? (
              <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            ) : user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:block text-sm text-purple-300 truncate max-w-[140px]">
                  {user.email ?? shortenAddr(user.address ?? "")}
                </span>
                <button
                  onClick={logout}
                  className="text-sm px-3 py-1.5 rounded-lg border border-purple-700/50 text-purple-300 hover:border-purple-500 hover:text-purple-100 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link href="/login">
                <button className="btn-glow text-sm px-4 py-1.5 rounded-lg text-white font-medium">
                  Login
                </button>
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Main */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-purple-900/30 py-6">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-purple-400/60">
          <span>tyBoBox — Crypto Gift Boxes on Polygon</span>
          <div className="flex items-center gap-4">
            <a href="https://polygonscan.com" target="_blank" rel="noopener noreferrer" className="hover:text-purple-300 transition-colors">Polygonscan</a>
            <a href="https://dune.com/tybobox" target="_blank" rel="noopener noreferrer" className="hover:text-purple-300 transition-colors">Dune Dashboard</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href}>
      <span className={`cursor-pointer text-sm transition-colors ${active ? "text-purple-300 font-medium" : "text-gray-400 hover:text-gray-200"}`}>
        {children}
      </span>
    </Link>
  );
}

function shortenAddr(addr: string) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}
