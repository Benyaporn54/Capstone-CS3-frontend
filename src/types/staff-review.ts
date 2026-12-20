/** SCRUM-292: หน้าจัดการรีวิวของ Staff (ต่อ GET /v1/staff/reviews) */

export type StaffReviewStatus =
  "PENDING" | "APPROVED" | "FLAGGED" | "HIDDEN" | "DELETED";

/** สถานะที่กรองได้บนหน้า (FLAGGED ยังไม่มีอะไรตั้งค่าให้ใน R2 จึงยังไม่แสดงแท็บ) */
export type StaffReviewFilter = "APPROVED" | "HIDDEN" | "DELETED";

export const STAFF_REVIEW_FILTERS: {
  value: StaffReviewFilter | null;
  label: string;
}[] = [
  { value: null, label: "ทั้งหมด" },
  { value: "APPROVED", label: "เผยแพร่" },
  { value: "HIDDEN", label: "ซ่อนอยู่" },
  { value: "DELETED", label: "ลบแล้ว" },
];

export type StaffReview = {
  id: number;
  courseCode: string;
  courseName: string;
  authorDisplayName: string | null;
  overallRating: number;
  difficultyRating: number;
  workloadRating: number;
  comment: string | null;
  status: StaffReviewStatus;
  moderatedBy: { id: number; displayName: string } | null;
  moderationReason: string | null;
  moderatedAt: string | null;
  createdAt: string;
};

export type StaffReviewAction = "hide" | "unhide" | "delete";

export type StaffReviewActionResult =
  | { ok: true; review: StaffReview }
  | { ok: false; message: string; field?: "reason"; refresh?: boolean };

export const STAFF_REVIEW_PAGE_SIZE = 20;
export const MODERATION_REASON_MAX_LENGTH = 500;
