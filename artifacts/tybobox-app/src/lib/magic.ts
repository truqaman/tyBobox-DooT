/**
 * Magic.link integration stub.
 * In production: pnpm --filter @workspace/tybobox-app add magic-sdk
 * All flows show a "configure" prompt until magic-sdk is installed.
 */
import { config } from "./config";

export function isMagicConfigured(): boolean {
  return !!config.magicPublishableKey && config.magicPublishableKey !== "pk_live_REPLACE_ME";
}

export async function magicLogin(email: string): Promise<string> {
  if (!isMagicConfigured()) {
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
  throw new Error("Magic.link configured but SDK not installed. Run: pnpm --filter @workspace/tybobox-app add magic-sdk");
}

export async function getMagicUser(): Promise<{ email: string | null; publicAddress: string | null } | null> {
  if (!isMagicConfigured()) return null;
  return null;
}

export async function magicLogout(): Promise<void> {
  if (!isMagicConfigured()) return;
}

export async function getMagicProvider() {
  const { ethers } = await import("ethers");
  return new ethers.BrowserProvider((window as any).ethereum);
}
