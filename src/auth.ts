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

/** Copy only the profile fields the UI uses, so backend additions never grow the cookie. */
function pickUserProfile(profile: UserProfile): UserProfile {
  return {
    userId: profile.userId,
    email: profile.email,
    role: profile.role,
    studentId: profile.studentId,
    firstName: profile.firstName,
    lastName: profile.lastName,
    displayName: profile.displayName,
  };
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: MICROSOFT_ISSUER,
      authorization: {
        // select_account: ให้ Microsoft ถามทุกครั้งว่าจะใช้บัญชีไหน (ไม่ login บัญชีล่าสุดให้อัตโนมัติ)
        params: { scope: "openid profile email", prompt: "select_account" },
      },
      // The default profile() downloads the Microsoft Graph photo and stores it
      // as a base64 data URL in the session cookie. That makes the cookie large
      // enough to hit "400 Request Header Or Cookie Too Large" behind nginx.
      // The UI does not show the photo, so skip the extra Graph call entirely.
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: null,
        };
      },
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

    // Keep the JWT (stored in the session cookie) minimal: only what the app
    // reads. Every byte here is sent on every request as a cookie header.
    async jwt({ token, user }) {
      if (user?.backendToken && user.profile) {
        // First call after sign-in: build the token from an allowlist instead
        // of extending the default one (which carries `picture`).
        return {
          sub: token.sub,
          name: token.name,
          email: user.profile.email,
          backendToken: user.backendToken,
          userProfile: pickUserProfile(user.profile),
        };
      }
      // Later calls: drop fields that older sessions may still carry.
      delete token.picture;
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
