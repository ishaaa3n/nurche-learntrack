import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { User } from "../api/types";

interface StoredSession {
  accessToken: string;
  user?: User;
}

interface AuthContextValue {
  accessToken: string | null;
  user: User | null;
  isLoading: boolean;
  setSession: (accessToken: string, user: User, remember: boolean) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const STORAGE_KEY = "nurche.session";

function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as StoredSession : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<StoredSession | null>(readSession);
  const queryClient = useQueryClient();
  const currentUser = useQuery({
    queryKey: ["auth", "me", session?.accessToken],
    queryFn: () => api.me(session!.accessToken),
    enabled: Boolean(session?.accessToken),
    retry: false,
  });

  useEffect(() => {
    if (currentUser.isError) {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
      setSessionState(null);
    }
  }, [currentUser.isError]);

  const setSession = useCallback((accessToken: string, user: User, remember: boolean) => {
    const next: StoredSession = { accessToken, user };
    (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(next));
    (remember ? sessionStorage : localStorage).removeItem(STORAGE_KEY);
    setSessionState(next);
    queryClient.setQueryData(["auth", "me", accessToken], user);
  }, [queryClient]);

  const logout = useCallback(() => {
    const token = session?.accessToken;
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    setSessionState(null);
    queryClient.removeQueries({ queryKey: ["auth", "me"] });
    if (token) void api.logout(token).catch(() => undefined);
  }, [queryClient, session?.accessToken]);

  const user = currentUser.data ?? session?.user ?? null;
  const isLoading = Boolean(session?.accessToken && currentUser.isLoading && !session.user);
  const value = useMemo(
    () => ({ accessToken: session?.accessToken ?? null, user, isLoading, setSession, logout }),
    [isLoading, logout, setSession, session?.accessToken, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
