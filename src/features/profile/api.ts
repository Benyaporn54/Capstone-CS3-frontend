import "server-only";

import { apiGet, apiPut } from "@/lib/api";

export type CurrentUserProfile = {
  displayName: string;
};

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export function getCurrentUserProfile(
  token: string,
): Promise<CurrentUserProfile> {
  return apiGet<CurrentUserProfile>("/v1/users/me", undefined, {
    headers: authHeaders(token),
    cache: "no-store",
  });
}

export function updateCurrentUserDisplayName(
  token: string,
  displayName: string,
): Promise<CurrentUserProfile> {
  return apiPut<CurrentUserProfile>(
    "/v1/users/me/display-name",
    { displayName },
    { headers: authHeaders(token) },
  );
}
