"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import RadioButton from "@/components/ui/RadioButton";
import TextArea from "@/components/ui/TextArea";
import { useToast } from "@/components/ui/Toast";
import type { CourseReview, ReviewReportReasonCode } from "@/types/review";
import DisplayStars from "@/features/courses/components/DisplayStars";
import MetricBar from "@/features/courses/components/MetricBar";
import { reportReviewAction } from "../actions";

type ReviewCardProps = {
  review: CourseReview;
  isStudent?: boolean;
  studentUserId?: number;
};

const REPORT_OPTIONS: {
  code: ReviewReportReasonCode;
  label: string;
}[] = [
  { code: "SPAM", label: "สแปมหรือโฆษณา" },
  { code: "HARASSMENT", label: "คุกคามหรือดูหมิ่น" },
  { code: "INAPPROPRIATE", label: "เนื้อหาไม่เหมาะสม" },
  { code: "FALSE_INFORMATION", label: "ข้อมูลเท็จหรือทำให้เข้าใจผิด" },
  { code: "OTHER", label: "อื่น ๆ" },
];

const REPORT_KEY_PREFIX = "planit:review-report:";

export default function ReviewCard({
  review,
  isStudent = false,
  studentUserId,
}: ReviewCardProps) {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reasonCode, setReasonCode] = useState<ReviewReportReasonCode | null>(
    null,
  );
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reported, setReported] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return (
        window.localStorage.getItem(
          `${REPORT_KEY_PREFIX}${studentUserId ?? "anonymous"}:${review.id}`,
        ) === "true"
      );
    } catch {
      return false;
    }
  });
  const openModal = () => {
    if (reported || submitting) return;
    setReasonCode(null);
    setDetails("");
    setError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setIsModalOpen(false);
  };

  const confirmReport = async () => {
    if (!reasonCode || submitting) return;
    const trimmedDetails = details.trim();
    if (reasonCode === "OTHER" && !trimmedDetails) {
      setError("กรุณากรอกรายละเอียดเมื่อเลือก “อื่น ๆ”");
      return;
    }
    if (trimmedDetails.length > 2000) {
      setError("รายละเอียดต้องไม่เกิน 2,000 ตัวอักษร");
      return;
    }

    setSubmitting(true);
    setError(null);
    const result = await reportReviewAction(review.id, {
      reasonCode,
      details: reasonCode === "OTHER" ? trimmedDetails : null,
    });
    setSubmitting(false);

    if (result.ok && result.reviewStatus === "FLAGGED") {
      try {
        window.localStorage.setItem(
          `${REPORT_KEY_PREFIX}${studentUserId ?? "anonymous"}:${review.id}`,
          "true",
        );
      } catch {
        // The API result remains authoritative; cache failure only affects reload persistence.
      }
      setReported(true);
      setIsModalOpen(false);
      showToast("รายงานรีวิวสำเร็จ");
      return;
    }

    if (!result.ok && result.alreadyReported) {
      try {
        window.localStorage.setItem(
          `${REPORT_KEY_PREFIX}${studentUserId ?? "anonymous"}:${review.id}`,
          "true",
        );
      } catch {
        // The API result remains authoritative.
      }
      setReported(true);
      setIsModalOpen(false);
      showToast("คุณรายงานรีวิวนี้ไปแล้ว", "error");
      return;
    }

    if (!result.ok) setError(result.message);
  };

  return (
    <article className="border-border flex flex-col gap-3 rounded-lg border p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="bg-surface text-caption text-fg-muted flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
            {review.initials}
          </span>
          <div className="flex flex-col">
            <p className="text-body text-fg font-medium">
              {review.displayName}
            </p>
            <p className="text-caption text-fg-muted">
              เขียนเมื่อ {review.writtenAt} · {review.relativeTime}
            </p>
          </div>
        </div>
        <DisplayStars value={review.rating} size={14} />
      </header>

      {review.comment && (
        <p className="text-body text-fg whitespace-pre-line">
          {review.comment}
        </p>
      )}

      <dl className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <div className="flex items-center gap-2">
          <dt className="text-caption text-fg-muted">ความยาก</dt>
          <dd className="text-caption text-fg-muted flex items-center gap-1.5">
            <MetricBar value={review.difficulty} />
            {review.difficulty}/5
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="text-caption text-fg-muted">ปริมาณงาน</dt>
          <dd className="text-caption text-fg-muted flex items-center gap-1.5">
            <MetricBar value={review.workload} />
            {review.workload}/5
          </dd>
        </div>
      </dl>

      {isStudent && (
        <div className="border-border flex items-center justify-end border-t pt-3">
          <button
            type="button"
            onClick={openModal}
            disabled={reported || submitting}
            className="text-label text-error hover:bg-error-soft cursor-pointer rounded-md px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            รายงาน
          </button>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        type="warning"
        title="รายงานรีวิว"
        description="เลือกเหตุผลที่คุณต้องการรายงานรีวิวนี้"
        confirmLabel="ยืนยันรายงาน"
        cancelLabel="ยกเลิก"
        showCancel
        closeOnConfirm={false}
        loading={submitting}
        loadingLabel="กำลังส่งรายงาน..."
        confirmDisabled={!reasonCode}
        errorMessage={error}
        onConfirm={confirmReport}
      >
        <div className="flex flex-col gap-3">
          {REPORT_OPTIONS.map((option) => (
            <RadioButton
              key={option.code}
              name={`report-reason-${review.id}`}
              label={option.label}
              checked={reasonCode === option.code}
              disabled={submitting}
              onChange={() => {
                setReasonCode(option.code);
                setError(null);
              }}
            />
          ))}
          {reasonCode === "OTHER" && (
            <TextArea
              label="รายละเอียดเพิ่มเติม"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={2000}
              rows={4}
              disabled={submitting}
              errorMessage={
                error && details.trim().length === 0 ? error : undefined
              }
              helperText={`${details.length}/2,000 ตัวอักษร`}
            />
          )}
        </div>
      </Modal>
    </article>
  );
}
