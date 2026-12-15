import type { TokenPair } from "../types";

const BASE_URL = "/api";

interface ApiFetchOptions {
  method?: string;
  body?: object;
  isMultipart?: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getTokens(): Partial<TokenPair> {
  return {
    access: localStorage.getItem("access") ?? undefined,
    refresh: localStorage.getItem("refresh") ?? undefined,
  };
}

export function setTokens(tokens: Partial<TokenPair>): void {
  if (tokens.access) localStorage.setItem("access", tokens.access);
  if (tokens.refresh) localStorage.setItem("refresh", tokens.refresh);
}

export function clearTokens(): void {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function findErrorMessage(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = findErrorMessage(item);
      if (message) return message;
    }
    return undefined;
  }
  if (!isRecord(value)) return undefined;

  for (const key of ["detail", "non_field_errors"]) {
    const message = findErrorMessage(value[key]);
    if (message) return message;
  }
  for (const item of Object.values(value)) {
    const message = findErrorMessage(item);
    if (message) return message;
  }
  return undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return findErrorMessage(error.data) ?? fallback;
  }
  return fallback;
}

async function refreshAccessToken(): Promise<string | null> {
  const { refresh } = getTokens();
  if (!refresh) return null;

  const response = await fetch(`${BASE_URL}/auth/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) {
    clearTokens();
    return null;
  }

  const data: unknown = await response.json();
  if (!isRecord(data) || typeof data.access !== "string") {
    clearTokens();
    throw new Error("Invalid token refresh response");
  }
  setTokens({ access: data.access });
  return data.access;
}

export async function apiFetch<TResponse = unknown>(
  path: string,
  { method = "GET", body, isMultipart = false }: ApiFetchOptions = {},
): Promise<TResponse> {
  const doFetch = (accessToken?: string) => {
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let fetchBody: BodyInit | undefined;
    if (body !== undefined) {
      if (isMultipart) {
        const formData = new FormData();
        Object.entries(body).forEach(([key, value]) => {
          if (value === undefined || value === null) return;
          if (value instanceof Blob) {
            formData.append(key, value);
          } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            formData.append(key, String(value));
          } else {
            formData.append(key, JSON.stringify(value));
          }
        });
        fetchBody = formData;
      } else {
        headers["Content-Type"] = "application/json";
        fetchBody = JSON.stringify(body);
      }
    }

    return fetch(`${BASE_URL}${path}`, { method, headers, body: fetchBody });
  };

  let { access } = getTokens();
  let response = await doFetch(access);

  if (response.status === 401 && access) {
    const newAccess = await refreshAccessToken();
    if (newAccess) response = await doFetch(newAccess);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError("API request failed", response.status, data);
  }
  return data as TResponse;
}
