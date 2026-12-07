"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import type { User } from "@/modules/auth/types";
import { authService } from "../services/authService";
interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  profileComplete: boolean;
  login: (
    identifier: string,
    password: string,
    remember?: boolean,
  ) => Promise<{ success: boolean; message?: string }>;
  register: (
    email: string,
    fullName: string,
    password: string,
    phone?: string,
    company?: string,
  ) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [authError, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const loadSession = useCallback(async () => {
    const current = ++generation.current;
    try {
      const result = await authService.getCurrentUser();
      if (current === generation.current)
        setUser(result.success ? result.data : null);
    } catch {
      if (current === generation.current) {
        setUser(null);
        setError("Unable to verify your session. Please retry.");
      }
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, []);
  const refreshUser = useCallback(async () => {
    setError(null);
    await loadSession();
  }, [loadSession]);
  useEffect(() => {
    const current = ++generation.current;
    void authService
      .getCurrentUser()
      .then((result) => {
        if (current === generation.current)
          setUser(result.success ? result.data : null);
      })
      .catch(() => {
        if (current === generation.current) {
          setUser(null);
          setError("Unable to verify your session. Please retry.");
        }
      })
      .finally(() => {
        if (current === generation.current) setLoading(false);
      });
    return () => {
      if (current === generation.current) generation.current = current + 1;
    };
  }, []);
  const login = async (
    identifier: string,
    password: string,
    remember = true,
  ) => {
    const result = await authService.login(identifier, password, remember);
    ++generation.current;
    setError(null);
    setUser(result.success ? (result.data?.user ?? null) : null);
    setLoading(false);
    return result;
  };
  const register = async (
    email: string,
    fullName: string,
    password: string,
    phone?: string,
    company?: string,
  ) => {
    const result = await authService.register(
      email,
      fullName,
      password,
      phone,
      company,
    );
    ++generation.current;
    setError(null);
    setUser(result.success ? (result.data?.user ?? null) : null);
    setLoading(false);
    return result;
  };
  const logout = async () => {
    ++generation.current;
    setUser(null);
    setError(null);
    setLoading(false);
    try {
      await authService.logout();
      window.location.assign("/");
    } catch {
      setError("Could not end your session. Please retry logging out.");
    }
  };
  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        authError,
        login,
        register,
        logout,
        refreshUser,
        profileComplete: !!(
          user?.fullName &&
          user.company &&
          user.phone &&
          user.email
        ),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider required");
  return value;
}
