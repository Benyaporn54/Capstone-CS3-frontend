"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Flag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal, type ModalType } from "@/components/ui/Modal";
import TextArea from "@/components/ui/TextArea";
import { useToast } from "@/components/ui/Toast";
import DisplayStars from "@/features/courses/components/DisplayStars";
import { formatRelativeTime } from "@/features/planner/utils";
import {
  MODERATION_REASON_MAX_LENGTH,
  type StaffReview,
  type StaffReviewAction,
  type StaffReviewStatus,
} from "@/types/staff-review";
import { moderateReviewAction } from "../actions";

const ACTION_COPY: Record<
  StaffReviewAction,
  {
    type: ModalType;
    title: string;
    description: string;
    confirmLabel: string;
    loadingLabel: string;
    success: string;
    needsReason: boolean;
  }
> = {
  hide: {
    type: "warning",
    title: "ซ่อนรีวิวนี้?",
    description:
      "รีวิวจะหายจากหน้ารายวิชาและไม่นับในคะแนนเฉลี่ย ยกเลิกซ่อนได้ภายหลัง",
    confirmLabel: "ซ่อนรีวิว",
    loadingLabel: "กำลังซ่อน...",
    success: "ซ่อนรีวิวแล้ว",
    needsReason: true,
  },
  unhide: {
    type: "info",
    title: "ยกเลิกซ่อนรีวิวนี้?",
    description: "รีวิวจะกลับมาแสดงในหน้ารายวิชาและนับในคะแนนเฉลี่ยอีกครั้ง",
    confirmLabel: "ยกเลิกซ่อน",
    loadingLabel: "กำลังยกเลิกซ่อน...",
    success: "ยกเลิกซ่อนรีวิวแล้ว",
    needsReason: false,
  },
  delete: {
    type: "danger",
    title: "ลบรีวิวนี้?",
    description:
      "รีวิวที่ลบแล้วจะไม่แสดงอีกและยกเลิกซ่อนไม่ได้ ผู้เขียนจะรีวิววิชานี้ใหม่ไม่ได้",
    confirmLabel: "ลบรีวิว",
    loadingLabel: "กำลังลบ...",
    success: "ลบรีวิวแล้ว",
    needsReason: true,
  },
};

type Pending = { action: StaffReviewAction; review: StaffReview };

export default function StaffReviewList({
  reviews,
}: {
  reviews: StaffReview[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  const open = (action: StaffReviewAction, review: StaffReview) => {
    setPending({ action, review });
    setReason("");
    setError(null);
  };

  const close = () => {
    if (submitting) return;
    setPending(null);
  };

  const refresh = () => startRefresh(() => router.refresh());

  const confirm = async () => {
    if (!pending) return;
    const copy = ACTION_COPY[pending.action];
    if (copy.needsReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผล");
      return;
    }

    setSubmitting(true);
    setError(null);
    const result = await moderateReviewAction(
      pending.action,
      pending.review.id,
      copy.needsReason ? reason : undefined,
    );
    setSubmitting(false);

    if (result.ok) {
      setPending(null);
      showToast(copy.success);
      refresh();
      return;
    }
    if (result.refresh) {
      setPending(null);
      showToast(result.message, "error");
      refresh();
      return;
    }
    setError(result.message);
  };

  const copy = pending ? ACTION_COPY[pending.action] : null;
  const trimmedLength = reason.trim().length;

  return (
    <>
      <ul
        className={`divide-border divide-y transition-opacity ${refreshing ? "opacity-60" : ""}`}
        aria-busy={refreshing}
      >
        {reviews.map((review) => (
          <StaffReviewRow key={review.id} review={review} onAction={open} />
        ))}
      </ul>

      {pending && copy && (
        <Modal
          isOpen
          onClose={close}
          type={copy.type}
          title={copy.title}
          description={copy.description}
          showCancel
          confirmLabel={copy.confirmLabel}
          loading={submitting}
          loadingLabel={copy.loadingLabel}
          closeOnConfirm={false}
          onConfirm={confirm}
          confirmDisabled={
            copy.needsReason &&
            (trimmedLength === 0 ||
              trimmedLength > MODERATION_REASON_MAX_LENGTH)
          }
          errorMessage={error}
        >
          <div className="flex flex-col gap-3">
            <div className="bg-surface border-border rounded-md border px-3 py-2">
              <p className="text-label text-fg">
                {pending.review.courseCode}{" "}
                <span className="text-fg-muted font-normal">
                  {pending.review.courseName}
                </span>
              </p>
              <p className="text-caption text-fg-muted mt-0.5 line-clamp-2">
                {pending.review.comment ?? "ไม่มีความคิดเห็น"}
              </p>
            </div>
            {copy.needsReason && (
              <TextArea
                label="เหตุผล"
                placeholder="เช่น มีคำไม่สุภาพ, สแปม/โฆษณา, ข้อมูลส่วนตัว"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={MODERATION_REASON_MAX_LENGTH}
                disabled={submitting}
                helperText={`บันทึกไว้ให้ Staff คนอื่นเห็น · ${trimmedLength}/${MODERATION_REASON_MAX_LENGTH}`}
                required
              />
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function StaffReviewRow({
  review,
  onAction,
}: {
  review: StaffReview;
  onAction: (action: StaffReviewAction, review: StaffReview) => void;
}) {
  const canHide = review.status === "APPROVED" || review.status === "FLAGGED";
  const canUnhide = review.status === "HIDDEN";
  const canDelete = canHide || canUnhide;

  return (
    <li className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body text-fg font-semibold">
            {review.courseCode}
          </span>
          <span className="text-body text-fg">{review.courseName}</span>
          <StatusBadge status={review.status} />
        </div>
        <DisplayStars value={review.overallRating} size={14} />
        {review.comment ? (
          <p className="text-body-lg text-fg break-words">{review.comment}</p>
        ) : (
          <p className="text-body text-fg-muted">ไม่มีความคิดเห็น</p>
        )}
        <p className="text-caption text-fg-muted">
          {review.authorDisplayName ?? "นักศึกษา"} ·{" "}
          {formatRelativeTime(review.createdAt)} · ความยาก{" "}
          {review.difficultyRating}/5 · ภาระงาน {review.workloadRating}/5
        </p>
        <ModerationNote review={review} />
      </div>

      {canDelete && (
        <div className="flex shrink-0 gap-2">
          {canHide && (
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => onAction("hide", review)}
            >
              <EyeOff size={16} aria-hidden />
              ซ่อน
            </Button>
          )}
          {canUnhide && (
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => onAction("unhide", review)}
            >
              <Eye size={16} aria-hidden />
              ยกเลิกซ่อน
            </Button>
          )}
          <Button
            variant="danger-light"
            className="gap-1.5"
            onClick={() => onAction("delete", review)}
          >
            <Trash2 size={16} aria-hidden />
            ลบ
          </Button>
        </div>
      )}
    </li>
  );
}

function StatusBadge({ status }: { status: StaffReviewStatus }) {
  const base =
    "text-caption inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5";
  switch (status) {
    case "HIDDEN":
      return (
        <span className={`${base} bg-hover text-fg-muted`}>
          <EyeOff size={12} aria-hidden />
          ซ่อนอยู่
        </span>
      );
    case "DELETED":
      return (
        <span className={`${base} bg-error-soft text-error`}>
          <Trash2 size={12} aria-hidden />
          ลบแล้ว
        </span>
      );
    case "FLAGGED":
    case "PENDING":
      return (
        <span className={`${base} bg-warning-soft text-warning`}>
          <Flag size={12} aria-hidden />
          รอตรวจ
        </span>
      );
    default:
      return null;
  }
}

/** ใครจัดการ เมื่อไหร่ เหตุผลอะไร — ไม่แสดงถ้ายังไม่เคยถูกจัดการ */
function ModerationNote({ review }: { review: StaffReview }) {
  if (!review.moderatedBy || !review.moderatedAt) return null;

  const verb =
    review.status === "DELETED"
      ? "ลบโดย"
      : review.status === "HIDDEN"
        ? "ซ่อนโดย"
        : "ยกเลิกซ่อนโดย";
  const reasonLabel =
    review.status === "APPROVED" ? "เหตุผลที่เคยซ่อน" : "เหตุผล";

  return (
    <div className="bg-surface text-caption text-fg-muted mt-1 rounded-md px-3 py-2">
      <span className="text-fg font-medium">
        {verb} {review.moderatedBy.displayName}
      </span>{" "}
      · {formatRelativeTime(review.moderatedAt)}
      {review.moderationReason && (
        <>
          {" "}
          · {reasonLabel}: {review.moderationReason}
        </>
      )}
    </div>
  );
}
