"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Check, Plus, SquarePen } from "lucide-react";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { setCourseSavedAction } from "@/features/saved-courses/actions";
import WriteReviewModal from "@/features/reviews/components/WriteReviewModal";
import AddToPlanModal from "./AddToPlanModal";
import type { UserRole } from "@/types/auth";
import type { MyReviewStatus } from "@/types/review";

type CourseDetailActionsProps = {
  courseId: number;
  courseCode: string;
  userRole: UserRole | null;
  courseName: string;
  reviewerRealName: string;
  reviewerDisplayName: string | null;
  displayNameLoadFailed: boolean;
  initialSaved: boolean;
  canSave: boolean;
  savedStatusAvailable: boolean;
  reviewStatus: Pick<MyReviewStatus, "canReview" | "reason"> | null;
};

export default function CourseDetailActions({
  courseId,
  courseCode,
  userRole,
  courseName,
  reviewerRealName,
  reviewerDisplayName,
  displayNameLoadFailed,
  initialSaved,
  canSave,
  savedStatusAvailable,
  reviewStatus,
}: CourseDetailActionsProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [saved, setSaved] = useState(initialSaved);
  const [error, setError] = useState<string | null>(
    savedStatusAvailable
      ? null
      : "โหลดสถานะการบันทึกไม่สำเร็จ กรุณาโหลดหน้าใหม่",
  );
  const [pending, startTransition] = useTransition();
  const searchParams = useSearchParams();
  const autoOpenReview = searchParams.get("review") === "write";
  const [reviewOpen, setReviewOpen] = useState(
    () => autoOpenReview && canSave && reviewStatus?.canReview === true,
  );

  const closeReview = () => {
    setReviewOpen(false);
    if (autoOpenReview) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("review");
      const query = params.toString();
      router.replace(
        `/courses/${encodeURIComponent(courseCode)}${query ? `?${query}` : ""}`,
        { scroll: false },
      );
    }
  };
  const [planOpen, setPlanOpen] = useState(false);

  const goToLogin = () =>
    router.push(
      `/login?callbackUrl=${encodeURIComponent(`/courses/${courseCode}`)}`,
    );

  const redirectForAccess = () => {
    if (userRole && userRole !== "student") {
      router.push("/forbidden");
      return;
    }
    goToLogin();
  };

  const toggleSaved = () => {
    if (!canSave) {
      redirectForAccess();
      return;
    }
    if (!savedStatusAvailable || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await setCourseSavedAction(courseId, !saved);
      if (result.ok) {
        setSaved(!saved);
        showToast(
          saved
            ? `เอา ${courseCode} ออกจากวิชาที่บันทึกไว้แล้ว`
            : `บันทึก ${courseCode} แล้ว`,
        );
      } else if (result.signIn) {
        goToLogin();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          className="px-2.5"
          aria-label={saved ? "เอาออกจากที่บันทึก" : "บันทึกวิชา"}
          aria-pressed={saved}
          disabled={pending || !savedStatusAvailable}
          onClick={toggleSaved}
        >
          <Bookmark
            size={16}
            className={saved ? "text-accent fill-accent" : undefined}
          />
        </Button>
        {reviewStatus?.reason === "ALREADY_REVIEWED" ? (
          <span className="text-label text-fg-muted inline-flex h-10 items-center gap-1.5 px-2">
            <Check size={16} className="text-success" aria-hidden />
            คุณรีวิววิชานี้แล้ว
          </span>
        ) : reviewStatus?.reason === "NOT_ENROLLED" ? null : (
          <Button
            type="button"
            variant="secondary"
            className="gap-1.5"
            disabled={canSave && !reviewStatus?.canReview}
            title={
              !canSave
                ? undefined
                : reviewStatus === null
                  ? "โหลดสถานะรีวิวไม่สำเร็จ กรุณาโหลดหน้าใหม่"
                  : undefined
            }
            onClick={() =>
              canSave ? setReviewOpen(true) : redirectForAccess()
            }
          >
            <SquarePen size={16} />
            เขียนรีวิว
          </Button>
        )}
        <Button
          type="button"
          className="gap-1.5"
          onClick={() => (canSave ? setPlanOpen(true) : redirectForAccess())}
        >
          <Plus size={16} />
          เพิ่มเข้าแผน
        </Button>
      </div>
      {error && (
        <div className="flex items-center gap-2">
          <p role="alert" className="text-caption text-error">
            {error}
          </p>
          {!savedStatusAvailable && (
            <button
              type="button"
              onClick={() => router.refresh()}
              className="text-caption text-accent hover:text-accent-hover"
            >
              ลองอีกครั้ง
            </button>
          )}
        </div>
      )}
      <WriteReviewModal
        isOpen={reviewOpen}
        courseCode={courseCode}
        courseName={courseName}
        reviewerRealName={reviewerRealName}
        reviewerDisplayName={reviewerDisplayName}
        displayNameLoadFailed={displayNameLoadFailed}
        onClose={closeReview}
        onSubmitted={() => {
          showToast(`ส่งรีวิว ${courseCode} แล้ว`);
          if (autoOpenReview) {
            closeReview();
          } else {
            setReviewOpen(false);
            router.refresh();
          }
        }}
        onSignInRequired={goToLogin}
      />
      {planOpen && (
        <AddToPlanModal
          courseId={courseId}
          courseCode={courseCode}
          onClose={() => setPlanOpen(false)}
          onAdded={() => {
            setPlanOpen(false);
            showToast(`เพิ่ม ${courseCode} เข้าแผนแล้ว`);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
