"use server";

import { revalidatePath } from "next/cache";
import { ApiError, getStaffBackendToken } from "@/lib/api";
import {
  MODERATION_REASON_MAX_LENGTH,
  type StaffReviewAction,
  type StaffReviewActionResult,
} from "@/types/staff-review";
import { deleteReview, hideReview, unhideReview } from "./api";

const ACTIONS: StaffReviewAction[] = ["hide", "unhide", "delete"];

/** SCRUM-292: ซ่อน / ยกเลิกซ่อน / ลบรีวิว (hide, delete ต้องมีเหตุผล) */
export async function moderateReviewAction(
  action: StaffReviewAction,
  reviewId: number,
  reason?: string,
): Promise<StaffReviewActionResult> {
  if (
    !ACTIONS.includes(action) ||
    !Number.isInteger(reviewId) ||
    reviewId < 1
  ) {
    return { ok: false, message: "ข้อมูลไม่ถูกต้อง" };
  }

  const trimmed = reason?.trim() ?? "";
  if (
    action !== "unhide" &&
    (trimmed.length === 0 || trimmed.length > MODERATION_REASON_MAX_LENGTH)
  ) {
    return { ok: false, message: "กรุณาระบุเหตุผล", field: "reason" };
  }

  try {
    const token = await getStaffBackendToken();
    const review =
      action === "hide"
        ? await hideReview(token, reviewId, trimmed)
        : action === "unhide"
          ? await unhideReview(token, reviewId)
          : await deleteReview(token, reviewId, trimmed);

    revalidatePath("/staff/reviews");
    // รีวิวที่ถูกซ่อน / ลบต้องหายจาก Course Detail ทันที
    revalidatePath("/courses/[courseCode]", "page");
    return { ok: true, review };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return { ok: false, message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
      }
      if (error.status === 403) {
        return { ok: false, message: "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้" };
      }
      if (error.status === 400) {
        return {
          ok: false,
          message: error.backendMessage ?? "กรุณาระบุเหตุผล",
          field: "reason",
        };
      }
      // 404 ไม่พบรีวิว / 409 สถานะเปลี่ยนไปแล้ว (เช่น Staff อีกคนทำไปก่อน) → โหลดรายการใหม่
      if (error.status === 404 || error.status === 409) {
        return {
          ok: false,
          message: error.backendMessage ?? "ทำรายการไม่สำเร็จ",
          refresh: true,
        };
      }
    }
    console.error("Failed to moderate review:", error);
    return { ok: false, message: "ทำรายการไม่สำเร็จ ลองอีกครั้ง" };
  }
}
