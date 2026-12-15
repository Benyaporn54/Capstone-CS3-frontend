import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import type { UserProfile } from "@/types/auth";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8080";
const MICROSOFT_ISSUER = "https://login.microsoftonline.com/common/v2.0";

type BackendSyncResponse = {
  accessToken: string;
  user: UserProfile;
};

function isBackendSyncResponse(value: unknown): value is BackendSyncResponse {
  if (!value || typeof value !== "object") return false;

  const data = value as Partial<BackendSyncResponse>;
  const user = data.user as { role?: unknown } | undefined;
  return (
    typeof data.accessToken === "string" &&
    data.accessToken.length > 0 &&
    !!user &&
    typeof user === "object" &&
    (user.role === "student" || user.role === "staff" || user.role === "admin")
  );
}

function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(
      /\b[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\b/g,
      "[REDACTED]",
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED]");
}

function getBackendErrorMessage(responseBody: string): string {
  const trimmedBody = responseBody.trim();
  if (!trimmedBody) return "Backend returned an empty response";

  try {
    const body: unknown = JSON.parse(trimmedBody);
    if (body && typeof body === "object") {
      for (const key of ["message", "detail", "error"]) {
        const value = (body as Record<string, unknown>)[key];
        if (typeof value === "string" && value.trim()) {
          return sanitizeErrorMessage(value).slice(0, 500);
        }
      }
    }
  } catch {
    // Error responses may be plain text instead of JSON.
  }

  return sanitizeErrorMessage(trimmedBody).slice(0, 500);
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: MICROSOFT_ISSUER,
      authorization: { params: { scope: "openid profile email" } },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      const microsoftIdToken = account?.id_token;
      if (!microsoftIdToken) {
        console.error(
          "Microsoft login sync failed: missing ID token",
          "POST /v1/auth/sync",
        );
        return false;
      }

      try {
        const res = await fetch(`${API_URL}/v1/auth/sync`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${microsoftIdToken}`,
          },
          cache: "no-store",
        });

        if (!res.ok) {
          const responseMessage = getBackendErrorMessage(await res.text());
          console.error("Microsoft login sync failed", {
            endpoint: "POST /v1/auth/sync",
            status: res.status,
            message: responseMessage,
          });
          const loginMessage = `เข้าสู่ระบบไม่สำเร็จ (${res.status}): ${responseMessage}`;
          return `/login?${new URLSearchParams({
            error: "BackendSyncFailed",
            message: loginMessage,
          })}`;
        }

        const data: unknown = await res.json();
        if (!isBackendSyncResponse(data)) {
          console.error("Microsoft login sync failed", {
            endpoint: "POST /v1/auth/sync",
            status: res.status,
            message: "Backend response did not contain accessToken and user",
          });
          return false;
        }

        console.info("Microsoft login sync succeeded", {
          endpoint: "POST /v1/auth/sync",
          status: res.status,
          role: data.user.role,
        });
        user.backendToken = data.accessToken;
        user.profile = data.user;
        return true;
      } catch (error) {
        const message =
          error instanceof Error
            ? sanitizeErrorMessage(error.message)
            : "Unknown error";
        console.error("Microsoft login sync failed", {
          endpoint: "POST /v1/auth/sync",
          message,
        });
        return false;
      }
    },

    async jwt({ token, user }) {
      if (user?.backendToken) token.backendToken = user.backendToken;
      if (user?.profile) token.userProfile = user.profile;
      return token;
    },

    async session({ session, token }) {
      if (token.userProfile) {
        session.user = { ...session.user, ...token.userProfile };
      }
      if (token.backendToken) session.backendToken = token.backendToken;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});
