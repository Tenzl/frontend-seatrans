import { apiClient } from "@/shared/utils/apiClient";
import { API_CONFIG } from "@/shared/config/api.config";
import type { User } from "@/modules/auth/types";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T | null;
}
type AuthResponse = ApiResponse<{ user: User }>;
let verifiedUser: User | null = null;
let sessionEpoch = 0;

function clearLegacyStorage() {
  if (typeof window === "undefined") return;
  for (const key of ["localStorage", "sessionStorage"] as const) {
    try {
      globalThis[key]?.removeItem("auth_token");
      globalThis[key]?.removeItem("auth_user");
    } catch {
      // Cookie authentication must work even when browser storage is disabled.
    }
  }
}
function parseUser(value: unknown): User {
  if (!value || typeof value !== "object")
    throw new Error("Invalid session response");
  const v = value as Record<string, unknown>;
  if (
    !Number.isInteger(v.id) ||
    Number(v.id) <= 0 ||
    typeof v.email !== "string"
  )
    throw new Error("Invalid session response");
  return {
    id: Number(v.id),
    email: v.email,
    fullName: typeof v.fullName === "string" ? v.fullName : "",
    phone: typeof v.phone === "string" ? v.phone : "",
    company: typeof v.company === "string" ? v.company : "",
  };
}
async function authenticate(
  endpoint: string,
  body: unknown,
): Promise<AuthResponse> {
  const epoch = ++sessionEpoch;
  clearLegacyStorage();
  verifiedUser = null;
  try {
    const response = await apiClient.post(endpoint, body, { skipAuth: true });
    const result = await response.json();
    if (!response.ok || !result.success)
      return {
        success: false,
        message: result.message || "Unable to sign in",
        data: null,
      };
    const user = parseUser(result.data?.user);
    if (epoch !== sessionEpoch)
      return {
        success: false,
        message: "Session changed. Please retry.",
        data: null,
      };
    verifiedUser = user;
    return { success: true, data: { user } };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unable to sign in",
      data: null,
    };
  }
}
export const authService = {
  login(identifier: string, password: string, remember = true) {
    return authenticate(API_CONFIG.AUTH.LOGIN, {
      identifier,
      password,
      remember,
    });
  },
  register(
    email: string,
    fullName: string,
    password: string,
    phone?: string,
    company?: string,
  ) {
    return authenticate(API_CONFIG.AUTH.REGISTER_CUSTOMER, {
      email,
      fullName,
      password,
      phone,
      company,
    });
  },
  async logout(): Promise<void> {
    ++sessionEpoch;
    verifiedUser = null;
    clearLegacyStorage();
    const response = await apiClient.post("/auth/logout", undefined, {
      skipAuth: true,
    });
    if (!response.ok)
      throw new Error("Could not end your session. Please retry.");
  },
  getUser(): User | null {
    return verifiedUser;
  },
  async getCurrentUser(): Promise<ApiResponse<User>> {
    clearLegacyStorage();
    const epoch = sessionEpoch;
    const response = await apiClient.get(API_CONFIG.AUTH.CURRENT_USER, {
      skipAuth: true,
      cache: "no-store",
    });
    if (epoch !== sessionEpoch)
      return { success: false, data: null, message: "Session changed" };
    if (response.status === 401) {
      verifiedUser = null;
      return { success: false, data: null, message: "Session expired" };
    }
    if (!response.ok)
      throw new Error("Unable to verify your session. Please retry.");
    const result = await response.json();
    const user = parseUser(result.data);
    if (epoch !== sessionEpoch)
      return { success: false, data: null, message: "Session changed" };
    verifiedUser = user;
    return { success: true, data: user };
  },
  async updateProfile(data: Partial<User>): Promise<ApiResponse<User>> {
    const epoch = sessionEpoch;
    const { fullName, phone, company } = data;
    const response = await apiClient.patch("/auth/me", {
      fullName,
      phone,
      company,
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return {
        success: false,
        data: null,
        message: result.message || "Unable to update profile",
      };
    const user = parseUser(result.data);
    if (epoch !== sessionEpoch)
      return { success: false, data: null, message: "Session changed" };
    verifiedUser = user;
    return { success: true, data: user };
  },
};
