/**
 * Magic.link integration stub.
 *
 * In production, install magic-sdk and replace this file:
 *   pnpm --filter @workspace/frontend add magic-sdk
 *
 * This stub keeps the frontend buildable without the SDK (which has a
 * transitive dependency that is blocked in this environment).
 * All UI flows that require Magic will show a "configure" prompt instead.
 */

import { config } from "./config";

export function isMagicConfigured(): boolean {
  return !!config.magicPublishableKey && config.magicPublishableKey !== "pk_live_REPLACE_ME";
}

/**
 * Login with Magic email OTP.
 * Replace this stub with the real Magic SDK call once deployed.
 */
export async function magicLogin(email: string): Promise<string> {
  if (!isMagicConfigured()) {
    // Demo mode: simulate login with a deterministic address derived from email
    const { ethers } = await import("ethers");
    const demoAddr = ethers.getAddress(
      "0x" + Array.from(ethers.toUtf8Bytes(email))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 40)
        .padEnd(40, "0")
    );
    console.warn("[tyBoBox] Magic.link not configured — using demo wallet:", demoAddr);
    return demoAddr;
  }

  // Real Magic SDK (uncomment after installing magic-sdk):
  // const { Magic } = await import("magic-sdk");
  // const magic = new Magic(config.magicPublishableKey, {
  //   network: { rpcUrl: config.rpcUrl, chainId: config.chainId }
  // });
  // await magic.auth.loginWithEmailOTP({ email });
  // const meta = await magic.user.getMetadata();
  // return meta.publicAddress ?? "";
  throw new Error("Magic.link configured but SDK not installed. Run: pnpm --filter @workspace/frontend add magic-sdk");
}

export async function getMagicUser(): Promise<{ email: string | null; publicAddress: string | null } | null> {
  if (!isMagicConfigured()) return null;

  // Real: const magic = getMagicInstance(); return magic.user.getMetadata();
  return null;
}

export async function magicLogout(): Promise<void> {
  if (!isMagicConfigured()) return;
  // Real: const magic = getMagicInstance(); await magic.user.logout();
}

export async function getMagicProvider() {
  const { ethers } = await import("ethers");
  return new ethers.BrowserProvider((window as any).ethereum);
}
