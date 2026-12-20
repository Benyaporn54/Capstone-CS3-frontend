import "server-only";

import { apiDelete, apiGet, apiPatch, getStaffBackendToken } from "@/lib/api";
import type { Page } from "@/types/common";
import {
  STAFF_REVIEW_PAGE_SIZE,
  type StaffReview,
  type StaffReviewFilter,
} from "@/types/staff-review";

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export async function getStaffReviews({
  status,
  courseCode,
  page = 0,
}: {
  status?: StaffReviewFilter;
  courseCode?: string;
  page?: number;
}): Promise<Page<StaffReview>> {
  const token = await getStaffBackendToken();
  return apiGet<Page<StaffReview>>(
    "/v1/staff/reviews",
    { status, courseCode, page, size: STAFF_REVIEW_PAGE_SIZE },
    { headers: authHeaders(token), cache: "no-store" },
  );
}

export async function hideReview(
  token: string,
  id: number,
  reason: string,
): Promise<StaffReview> {
  return apiPatch<StaffReview>(
    `/v1/staff/reviews/${id}/hide`,
    { reason },
    { headers: authHeaders(token) },
  );
}

export async function unhideReview(
  token: string,
  id: number,
): Promise<StaffReview> {
  return apiPatch<StaffReview>(`/v1/staff/reviews/${id}/unhide`, undefined, {
    headers: authHeaders(token),
  });
}

/** soft delete — BE ไม่ลบ row */
export async function deleteReview(
  token: string,
  id: number,
  reason: string,
): Promise<StaffReview> {
  return apiDelete<StaffReview>(
    `/v1/staff/reviews/${id}`,
    { headers: authHeaders(token) },
    { reason },
  );
}
