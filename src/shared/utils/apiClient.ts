import { API_CONFIG } from "@/shared/config/api.config";
export interface ApiClientConfig extends RequestInit {
  skipAuth?: boolean;
  timeout?: number;
}
type ApiFetchResponse<T> = Omit<Response, "json"> & { json(): Promise<T> };
class ApiClient {
  async fetch(
    endpoint: string,
    config: ApiClientConfig = {},
  ): Promise<Response> {
    const {
      skipAuth: _skipAuth,
      timeout = API_CONFIG.TIMEOUT,
      signal,
      headers,
      ...init
    } = config;
    if (!endpoint.startsWith("/") || endpoint.startsWith("//"))
      throw new Error("API endpoint must be relative");
    const requestHeaders = new Headers(headers);
    if (!(init.body instanceof FormData) && !requestHeaders.has("Content-Type"))
      requestHeaders.set("Content-Type", "application/json");
    const controller = new AbortController();
    const abort = () => controller.abort(signal?.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timer =
      timeout > 0 ? setTimeout(() => controller.abort(), timeout) : undefined;
    try {
      return await fetch(`${API_CONFIG.API_URL}${endpoint}`, {
        ...init,
        headers: requestHeaders,
        credentials: "include",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }
  get<T = any>(
    endpoint: string,
    config?: ApiClientConfig,
  ): Promise<ApiFetchResponse<T>> {
    return this.fetch(endpoint, { ...config, method: "GET" });
  }
  post<T = any>(
    endpoint: string,
    body?: unknown,
    config?: ApiClientConfig,
  ): Promise<ApiFetchResponse<T>> {
    return this.fetch(endpoint, {
      ...config,
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  }
  put<T = any>(
    endpoint: string,
    body?: unknown,
    config?: ApiClientConfig,
  ): Promise<ApiFetchResponse<T>> {
    return this.fetch(endpoint, {
      ...config,
      method: "PUT",
      body: JSON.stringify(body),
    });
  }
  patch<T = any>(
    endpoint: string,
    body?: unknown,
    config?: ApiClientConfig,
  ): Promise<ApiFetchResponse<T>> {
    return this.fetch(endpoint, {
      ...config,
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }
  delete<T = any>(
    endpoint: string,
    config?: ApiClientConfig,
  ): Promise<ApiFetchResponse<T>> {
    return this.fetch(endpoint, { ...config, method: "DELETE" });
  }
}
export const apiClient = new ApiClient();
