import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { magicLogin, magicLogout, getMagicUser } from "../lib/magic";

interface User {
  email: string | null;
  address: string | null;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMagicUser()
      .then((meta) => {
        if (meta) {
          setUser({ email: meta.email ?? null, address: meta.publicAddress ?? null });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string) => {
    const address = await magicLogin(email);
    setUser({ email, address });
  }, []);

  const logout = useCallback(async () => {
    await magicLogout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
