import { useState, useEffect, useCallback } from "react";
import type { VincentJWTAppUser } from "@lit-protocol/vincent-app-sdk/jwt";
import {
  isVincentAuthenticated,
  handleVincentCallback,
  redirectToVincentConnect,
  clearJwt,
  getStoredJwtStr,
  getStoredDecodedJwt,
  VINCENT_APP_ID,
} from "../lib/vincent";

interface VincentUser {
  jwtStr: string;
  decoded: VincentJWTAppUser;
}

interface VincentAuth {
  user: VincentUser | null;
  loading: boolean;
  isConnected: boolean;
  isConfigured: boolean;
  connect: () => void;
  disconnect: () => void;
}

export function useVincent(): VincentAuth {
  const [user, setUser] = useState<VincentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const isConfigured = VINCENT_APP_ID > 0;

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const callback = await handleVincentCallback();
      if (cancelled) return;

      if (callback) {
        setUser({ jwtStr: callback.jwtStr, decoded: callback.decodedJWT });
        setLoading(false);
        return;
      }

      if (isVincentAuthenticated()) {
        const jwtStr = getStoredJwtStr();
        const decoded = getStoredDecodedJwt();
        if (jwtStr && decoded) {
          setUser({ jwtStr, decoded });
        }
      }

      setLoading(false);
    }

    init().catch(() => setLoading(false));

    return () => {
      cancelled = true;
    };
  }, []);

  const connect = useCallback(() => {
    if (!isConfigured) {
      console.warn("Vincent App ID not configured. Set VITE_VINCENT_APP_ID.");
      return;
    }
    redirectToVincentConnect();
  }, [isConfigured]);

  const disconnect = useCallback(() => {
    clearJwt();
    setUser(null);
  }, []);

  return {
    user,
    loading,
    isConnected: !!user,
    isConfigured,
    connect,
    disconnect,
  };
}
