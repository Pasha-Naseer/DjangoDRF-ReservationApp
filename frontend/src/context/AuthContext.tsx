import { createContext, useContext, useEffect, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  ApiError,
  apiFetch,
  clearTokens,
  getApiErrorMessage,
  getTokens,
  setTokens,
} from "../api/client";
import type { AuthResponse, User } from "../types";

interface AuthContextValue {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
  login: (username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  authLoading: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!getTokens().access) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    apiFetch<User>("/auth/me/")
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((error) => {
        if (active && !(error instanceof ApiError && error.status === 401)) {
          setAuthError(getApiErrorMessage(error, "بررسی وضعیت ورود انجام نشد؛ اتصال را بررسی کنید."));
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function login(username: string, password: string): Promise<User> {
    const data = await apiFetch<AuthResponse>("/auth/login/", {
      method: "POST",
      body: { username, password },
    });
    setTokens(data);
    setUser(data.user);
    setAuthError(null);
    return data.user;
  }

  async function logout(): Promise<void> {
    const { refresh } = getTokens();
    let logoutWarning: string | null = null;
    try {
      await apiFetch("/auth/logout/", { method: "POST", body: { refresh } });
    } catch {
      logoutWarning = "ارتباط با سرور برای پایان‌دادن به نشست برقرار نشد.";
    } finally {
      clearTokens();
      setUser(null);
    }
    setAuthError(logoutWarning);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, authLoading, authError }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
