import { getWebAuthClient } from "@lit-protocol/vincent-app-sdk/webAuthClient";
import { isExpired } from "@lit-protocol/vincent-app-sdk/jwt";
import type { VincentJWTAppUser } from "@lit-protocol/vincent-app-sdk/jwt";

const VINCENT_JWT_STR_KEY = "VINCENT_AUTH_JWT_STR";
const VINCENT_JWT_DECODED_KEY = "VINCENT_AUTH_JWT_DECODED";

export const VINCENT_APP_ID = Number(
  import.meta.env.VITE_VINCENT_APP_ID ?? "0"
);

export function getVincentClient() {
  return getWebAuthClient({ appId: VINCENT_APP_ID });
}

export function getStoredJwtStr(): string | null {
  return sessionStorage.getItem(VINCENT_JWT_STR_KEY);
}

export function getStoredDecodedJwt(): VincentJWTAppUser | null {
  const raw = sessionStorage.getItem(VINCENT_JWT_DECODED_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as VincentJWTAppUser;
  } catch {
    return null;
  }
}

export function storeJwt(jwtStr: string, decodedJWT: VincentJWTAppUser): void {
  sessionStorage.setItem(VINCENT_JWT_STR_KEY, jwtStr);
  sessionStorage.setItem(VINCENT_JWT_DECODED_KEY, JSON.stringify(decodedJWT));
}

export function clearJwt(): void {
  sessionStorage.removeItem(VINCENT_JWT_STR_KEY);
  sessionStorage.removeItem(VINCENT_JWT_DECODED_KEY);
}

export function isVincentAuthenticated(): boolean {
  const decoded = getStoredDecodedJwt();
  if (!decoded) return false;
  try {
    return !isExpired(decoded);
  } catch {
    return false;
  }
}

export async function handleVincentCallback(): Promise<{
  jwtStr: string;
  decodedJWT: VincentJWTAppUser;
} | null> {
  const client = getVincentClient();
  if (!client.uriContainsVincentJWT()) return null;

  const result = await client.decodeVincentJWTFromUri(window.location.origin);
  if (!result) return null;

  storeJwt(result.jwtStr, result.decodedJWT);
  client.removeVincentJWTFromURI();
  return result;
}

export function redirectToVincentConnect(): void {
  const client = getVincentClient();
  client.redirectToConnectPage({ redirectUri: window.location.href });
}
