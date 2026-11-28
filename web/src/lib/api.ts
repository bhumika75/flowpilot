// Single place where the frontend talks to the Express API.
// Every page imports `api()` from here — so the base URL, error shape and
// token handling are defined in exactly ONE spot.

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
};

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "POST", body, token } = options;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch itself failed → server is down / offline
    throw new ApiError(0, "Cannot reach the server. Is the API running?");
  }

  const text = await res.text();
  const json: unknown = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const err = (json as { error?: string; details?: unknown }) ?? {};
    throw new ApiError(res.status, err.error ?? `Request failed (${res.status})`, err.details);
  }
  return json as T;
}

// ---------------------------------------------------------------------------
// Session storage: tokens + user live in localStorage (see DECISIONS.md
// Decision 3 for why not httpOnly cookies in this demo topology).
// ---------------------------------------------------------------------------

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  plan: string;
};

type Session = { accessToken: string; refreshToken: string; user: SessionUser };

const SESSION_KEY = "flowpilot.session";

export function saveSession(s: Session): void {
  if (typeof window !== "undefined") localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window !== "undefined") localStorage.removeItem(SESSION_KEY);
}

/** Returns a valid access token, refreshing once if the old one expired. */
export async function getAccessToken(): Promise<string | null> {
  const s = getSession();
  if (!s) return null;
  try {
    // Cheap check: read expiry without verifying the signature.
    const payload = JSON.parse(atob(s.accessToken.split(".")[1]!)) as { exp?: number };
    if (!payload.exp || payload.exp * 1000 > Date.now() + 5000) return s.accessToken;
  } catch {
    /* fall through to refresh */
  }
  try {
    const r = await api<{ accessToken: string; refreshToken: string; user: SessionUser }>(
      "/api/auth/refresh",
      { body: { refreshToken: s.refreshToken } }
    );
    saveSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: r.user });
    return r.accessToken;
  } catch {
    clearSession();
    return null;
  }
}
