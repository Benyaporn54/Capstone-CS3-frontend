"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ApiError } from "@/lib/api";
import {
  REVIEW_COMMENT_MAX_LENGTH,
  type CreateReviewInput,
  type CreateReviewResult,
  type LoadReviewsResult,
  type ReportReviewInput,
  type ReportReviewResult,
  type ReviewReportReasonCode,
  type ReviewSort,
} from "@/types/review";
import { createReview, getCourseReviews, reportReview } from "./api";

const SORTS: ReviewSort[] = ["latest", "highest", "lowest"];
const COURSE_CODE = /^[A-Za-z0-9]{2,20}$/;
const REPORT_REASON_CODES: ReviewReportReasonCode[] = [
  "SPAM",
  "HARASSMENT",
  "INAPPROPRIATE",
  "FALSE_INFORMATION",
  "OTHER",
];

/** ดึงรีวิวหน้าถัดไป / เปลี่ยนการเรียง (public) */
export async function loadReviewsAction(
  courseCode: string,
  page: number,
  sort: ReviewSort,
): Promise<LoadReviewsResult> {
  if (
    !COURSE_CODE.test(courseCode) ||
    !Number.isInteger(page) ||
    page < 0 ||
    !SORTS.includes(sort)
  ) {
    return { ok: false, message: "ข้อมูลไม่ถูกต้อง" };
  }
  try {
    const { reviews } = await getCourseReviews(courseCode, { page, sort });
    return { ok: true, page: reviews };
  } catch (error) {
    console.error("Failed to load reviews:", error);
    return { ok: false, message: "โหลดรีวิวไม่สำเร็จ ลองอีกครั้ง" };
  }
}

function isRating(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 5
  );
}

/** SCRUM-204: ส่งรีวิว (เขียนแล้วแก้/ลบไม่ได้) */
export async function createReviewAction(
  courseCode: string,
  input: CreateReviewInput,
): Promise<CreateReviewResult> {
  if (
    !COURSE_CODE.test(courseCode) ||
    !isRating(input.overallRating) ||
    !isRating(input.difficultyRating) ||
    !isRating(input.workloadRating) ||
    typeof input.comment !== "string" ||
    input.comment.trim().length > REVIEW_COMMENT_MAX_LENGTH ||
    typeof input.useDisplayName !== "boolean"
  ) {
    return { ok: false, message: "กรุณาให้คะแนนครบทั้ง 3 ด้าน" };
  }

  const session = await auth();
  if (session?.user.role !== "student") {
    if (session) {
      return {
        ok: false,
        message: "การเขียนรีวิวใช้ได้เฉพาะนักศึกษา",
      };
    }
    return {
      ok: false,
      message: "กรุณาเข้าสู่ระบบก่อนเขียนรีวิว",
      signIn: true,
    };
  }
  const token = session.backendToken;
  if (!token) {
    return {
      ok: false,
      message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
      signIn: true,
    };
  }

  try {
    await createReview(token, courseCode, input);
    revalidatePath("/courses/[courseCode]", "page");
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return {
          ok: false,
          message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
          signIn: true,
        };
      }
      if (error.status === 409) {
        return { ok: false, message: "คุณรีวิววิชานี้ไปแล้ว" };
      }
      if (error.status === 403) {
        return {
          ok: false,
          message: "รีวิวได้เฉพาะวิชาที่เคยเรียนจบเทอมแล้ว",
        };
      }
      if (error.status === 400 || error.status === 404) {
        return {
          ok: false,
          message: error.backendMessage ?? "ส่งรีวิวไม่สำเร็จ",
        };
      }
    }

    console.error("Failed to create review:", error);
    return { ok: false, message: "ส่งรีวิวไม่สำเร็จ ลองอีกครั้ง" };
  }
}

/** ส่งรายงานรีวิวและเปลี่ยนสถานะเฉพาะเมื่อ BE ตอบ 201 สำเร็จ */
export async function reportReviewAction(
  reviewId: number,
  input: ReportReviewInput,
): Promise<ReportReviewResult> {
  if (!Number.isInteger(reviewId) || reviewId < 1) {
    return { ok: false, message: "กรุณาเลือกเหตุผลในการรายงาน" };
  }

  const details = input.details?.trim() || null;
  if (!REPORT_REASON_CODES.includes(input.reasonCode)) {
    return { ok: false, message: "กรุณาเลือกเหตุผลในการรายงาน" };
  }
  if (input.reasonCode === "OTHER" && !details) {
    return {
      ok: false,
      message: "กรุณากรอกรายละเอียดเมื่อเลือก “อื่น ๆ”",
    };
  }
  if (details && details.length > REVIEW_COMMENT_MAX_LENGTH) {
    return {
      ok: false,
      message: "รายละเอียดต้องไม่เกิน 2,000 ตัวอักษร",
    };
  }

  const session = await auth();
  if (session?.user.role !== "student") {
    if (session) {
      return {
        ok: false,
        message: "การรายงานรีวิวใช้ได้เฉพาะนักศึกษา",
      };
    }
    return {
      ok: false,
      message: "กรุณาเข้าสู่ระบบก่อนรายงานรีวิว",
      signIn: true,
    };
  }
  const token = session.backendToken;
  if (!token) {
    return {
      ok: false,
      message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
      signIn: true,
    };
  }

  try {
    const response = await reportReview(token, reviewId, {
      reasonCode: input.reasonCode,
      details: input.reasonCode === "OTHER" ? details : null,
    });
    if (response.reviewStatus !== "FLAGGED") {
      return { ok: false, message: "รายงานรีวิวไม่สำเร็จ ลองอีกครั้ง" };
    }
    return { ok: true, reviewStatus: "FLAGGED" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return {
          ok: false,
          message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
          signIn: true,
        };
      }
      if (error.status === 403) {
        return {
          ok: false,
          message: "คุณไม่มีสิทธิ์รายงานรีวิวนี้",
        };
      }
      if (
        error.status === 409 &&
        error.backendCode === "ALREADY_REPORTED"
      ) {
        return {
          ok: false,
          message: "คุณรายงานรีวิวนี้ไปแล้ว",
          alreadyReported: true,
        };
      }
      if (error.status === 400 || error.status === 404) {
        return {
          ok: false,
          message: error.backendMessage ?? "รายงานรีวิวไม่สำเร็จ",
        };
      }
    }
    console.error("Failed to report review:", error);
    return { ok: false, message: "รายงานรีวิวไม่สำเร็จ ลองอีกครั้ง" };
  }
}
