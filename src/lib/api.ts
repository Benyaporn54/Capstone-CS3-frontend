import "server-only";

import { auth } from "@/auth";

// Server-side API client. Only call from Server Components:
// API_INTERNAL_URL is not exposed to the browser.

const BASE_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public backendMessage?: string,
    public backendCode?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | undefined;

export async function getStudentBackendToken(): Promise<string> {
  const session = await auth();

  if (!session) {
    throw new ApiError(401, "Student sign-in required");
  }

  if (session.user.role !== "student") {
    throw new ApiError(403, "Student role required");
  }

  if (!session.backendToken) {
    throw new ApiError(401, "Backend session token missing");
  }

  return session.backendToken;
}

export async function getStaffBackendToken(): Promise<string> {
  const session = await auth();

  if (!session) {
    throw new ApiError(401, "Staff sign-in required");
  }

  if (session.user.role !== "staff") {
    throw new ApiError(403, "Staff role required");
  }

  if (!session.backendToken) {
    throw new ApiError(401, "Backend session token missing");
  }

  return session.backendToken;
}

export async function getOptionalStudentAuthHeaders(): Promise<
  HeadersInit | undefined
> {
  const session = await auth();
  if (!session || session.user.role !== "student") return undefined;

  if (!session.backendToken) {
    throw new ApiError(401, "Backend session token missing");
  }

  return { Authorization: `Bearer ${session.backendToken}` };
}

export async function apiGet<T>(
  path: string,
  query?: Record<string, QueryValue>,
  init?: RequestInit,
): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const qs = params.size > 0 ? `?${params}` : "";

  const res = await fetch(`${BASE_URL}${path}${qs}`, init);

  if (!res.ok) {
    throw new ApiError(res.status, `GET ${path} failed with ${res.status}`);
  }

  return (await res.json()) as T;
}

type SendMethod = "POST" | "PUT" | "PATCH" | "DELETE";

/** POST / PUT / PATCH / DELETE แบบ JSON — error จาก BE ({ message }) เก็บไว้ใน ApiError.backendMessage */
async function apiSend<T>(
  method: SendMethod,
  path: string,
  body: unknown,
  init?: RequestInit,
  expectedStatus?: number,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody: unknown = await res.json().catch(() => null);
    const backendCode =
      errorBody &&
      typeof errorBody === "object" &&
      "code" in errorBody &&
      typeof errorBody.code === "string"
        ? errorBody.code
        : undefined;
    const backendMessage =
      errorBody &&
      typeof errorBody === "object" &&
      "message" in errorBody &&
      typeof errorBody.message === "string" &&
      errorBody.message.trim()
        ? errorBody.message
        : undefined;
    throw new ApiError(
      res.status,
      backendMessage ?? `${method} ${path} failed with ${res.status}`,
      backendMessage,
      backendCode,
    );
  }
  if (expectedStatus !== undefined && res.status !== expectedStatus) {
    throw new ApiError(
      res.status,
      `${method} ${path} returned unexpected status ${res.status}`,
    );
  }

  if (res.status === 204) return undefined as T;
  const responseBody = await res.text();
  return (responseBody ? JSON.parse(responseBody) : undefined) as T;
}

export function apiPost<T>(
  path: string,
  body: unknown,
  init?: RequestInit,
): Promise<T> {
  return apiSend<T>("POST", path, body, init);
}

export function apiPostCreated<T>(
  path: string,
  body: unknown,
  init?: RequestInit,
): Promise<T> {
  return apiSend<T>("POST", path, body, init, 201);
}

export function apiPut<T>(
  path: string,
  body: unknown,
  init?: RequestInit,
): Promise<T> {
  return apiSend<T>("PUT", path, body, init);
}

export function apiPatch<T>(
  path: string,
  body: unknown,
  init?: RequestInit,
): Promise<T> {
  return apiSend<T>("PATCH", path, body, init);
}

/** body ไม่บังคับ — บาง endpoint รับ body ตอนลบ (เช่น เหตุผลการลบรีวิวของ Staff) */
export function apiDelete<T = void>(
  path: string,
  init?: RequestInit,
  body?: unknown,
): Promise<T> {
  return apiSend<T>("DELETE", path, body, init);
}
