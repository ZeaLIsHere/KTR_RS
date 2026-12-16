import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, getStoredStaffToken, setStoredStaffToken } from "../api";
import type { StaffUser } from "../types";

interface AuthContextValue {
  user: StaffUser | null;
  token: string;
  loading: boolean;
  login: (username: string, password: string) => Promise<StaffUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string>(() => getStoredStaffToken());
  const [user, setUser] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredStaffToken()));

  useEffect(() => {
    const stored = getStoredStaffToken();
    if (!stored) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    api
      .getMe()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          setToken(stored);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoredStaffToken(null);
          setToken("");
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login({ username, password });
    setStoredStaffToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless of network failure
    } finally {
      setStoredStaffToken(null);
      setToken("");
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, logout }),
    [user, token, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}
