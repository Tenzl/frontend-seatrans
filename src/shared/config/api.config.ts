/**
 * Centralized API configuration for frontend services.
 * Browser requests use the same-origin proxy unless explicitly overridden.
 */

// Browser auth always uses the first-party BFF, including older deployments.
const rawBaseUrl = "";

const API_PREFIX = process.env.NEXT_PUBLIC_API_PREFIX || "api";
const API_VERSION = process.env.NEXT_PUBLIC_API_VERSION || "v1";
const API_BASE_PATH = `/${API_PREFIX}/${API_VERSION}`;

const API_URL = `${rawBaseUrl}${API_BASE_PATH}`;
const ASSET_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api(?:\/v\d+)?$/, "");

export const API_CONFIG = {
  /** Origin host without /api prefix (e.g., https://api.seatrans.com) */
  API_ORIGIN: rawBaseUrl,
  /** API prefix segment, defaults to "api" */
  API_PREFIX,
  /** API version segment, defaults to "v1" */
  API_VERSION,
  /** Combined base path including prefix + version */
  API_BASE_PATH,
  /** First-party browser API; upstream origin is resolved only by the server. */
  API_URL,
  /** Backwards-compatible alias for API_URL */
  BASE_URL: API_URL,
  /** Asset/base origin for file URLs */
  ASSET_BASE_URL,
  TIMEOUT: parseInt(process.env.NEXT_PUBLIC_API_TIMEOUT || "30000", 10),

  AUTH: {
    LOGIN: "/auth/login",
    REGISTER_CUSTOMER: "/auth/register",
    GOOGLE_OAUTH: "/auth/oauth2/google",
    CURRENT_USER: "/auth/me",
  },
  PROVINCES: { ACTIVE: "/provinces/active" },
  PORTS: {
    COVERAGE: "/ports/coverage",
    OPTIONS: "/ports/options",
    ACTIVE: "/ports/active",
  },
  OFFICES: { ACTIVE: "/offices/active" },
  SERVICE_TYPES: { ACTIVE: "/service-types/active" },
  GALLERY: { IMAGES: "/gallery/images" },
  POSTS: {
    LATEST: "/posts/latest",
    PUBLIC_BASE: "/posts",
    PUBLIC_BY_ID: (id: number) => `/posts/${id}`,
    PUBLIC_RECORD_VIEW: (id: number) => `/posts/${id}/view`,
  },
  CATEGORIES: { PUBLIC_BASE: "/categories" },
} as const;
