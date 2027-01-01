import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../lib/api-client";
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "../lib/auth-storage";
import {
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "../services/auth";
import type { LoginPayload, RegisterPayload, UserProfile } from "../types/api";

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    async function verifySession() {
      try {
        const profile = await fetchCurrentUser();
        if (cancelled) return;
        setUser(profile);
        setToken(existingToken);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          clearStoredToken();
          setUser(null);
          setToken(null);
          setSessionNotice("Your previous session expired. Please sign in again.");
        } else {
          // Keep user unauthenticated when session cannot be verified honestly.
          clearStoredToken();
          setUser(null);
          setToken(null);
          setSessionNotice(
            error instanceof Error
              ? error.message
              : "Could not verify your session with the server.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void verifySession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await loginRequest(payload);
    setStoredToken(response.access_token, payload.remember_me);
    setToken(response.access_token);
    setUser(response.user);
    setSessionNotice(null);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await registerRequest(payload);
    setStoredToken(response.access_token, false);
    setToken(response.access_token);
    setUser(response.user);
    setSessionNotice(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Logout is stateless on the server; always clear local credentials.
    } finally {
      clearStoredToken();
      setUser(null);
      setToken(null);
    }
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
    }),
    [user, token, isLoading, sessionNotice, clearSessionNotice, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
