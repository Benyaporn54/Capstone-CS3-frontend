import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { auth } from "@/auth";
import { ApiError } from "@/lib/api";
import { getCurrentUserProfile } from "@/features/profile/api";
import type { CourseDetail as CourseDetailType } from "@/types/course";
import { getSavedCourses } from "@/features/saved-courses/api";
import { getCourseByCode } from "../api";
import { getCourseReviews, getMyReviewStatus } from "@/features/reviews/api";
import type { CourseReviewBundle, MyReviewStatus } from "@/types/review";
import ReviewList from "@/features/reviews/components/ReviewList";
import BackToCoursesLink from "./BackToCoursesLink";
import CourseDetailActions from "./CourseDetailActions";
import CourseInfoCard from "./CourseInfoCard";
import CourseRatingPanel from "./CourseRatingPanel";

const EMPTY_REVIEWS: CourseReviewBundle = {
  summary: {
    averageRating: 0,
    reviewCount: 0,
    ratingCounts: [0, 0, 0, 0, 0],
    averageDifficulty: 0,
    averageWorkload: 0,
  },
  reviews: { reviews: [], page: 0, totalPages: 0, totalElements: 0 },
};

type CourseDetailProps = {
  params: Promise<{ courseCode: string }>;
};

function categoryLabel(course: CourseDetailType): string {
  const category = course.categories[0];
  if (!category) return "";
  if (category.code.startsWith("GE")) return "General Education";
  return category.nameEn;
}

export default async function CourseDetail({ params }: CourseDetailProps) {
  const { courseCode } = await params;
  const course =
    (await getCourseByCode(courseCode)) ??
    (await getCourseByCode(courseCode.toUpperCase()));

  if (!course) notFound();

  const session = await auth();
  const token =
    session?.user.role === "student" ? session.backendToken : undefined;
  const reviewerRealName =
    [session?.user.firstName, session?.user.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    session?.user.name ||
    "นักศึกษา";
  let canSave = Boolean(token);
  let savedCourseIds: Set<number> | null = null;
  if (token) {
    try {
      savedCourseIds = new Set(
        (await getSavedCourses(token)).map((item) => item.id),
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) canSave = false;
      else
        console.error("Failed to load saved courses on course detail:", error);
    }
  }

  let reviewBundle: CourseReviewBundle | null = null;
  try {
    reviewBundle = await getCourseReviews(course.courseCode);
  } catch (error) {
    console.error("Failed to load reviews on course detail:", error);
  }
  const { summary, reviews } = reviewBundle ?? EMPTY_REVIEWS;

  let reviewStatus: MyReviewStatus | null = null;
  if (token && canSave) {
    try {
      reviewStatus = await getMyReviewStatus(token, course.courseCode);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) canSave = false;
      else console.error("Failed to load review status:", error);
    }
  }

  let reviewerDisplayName: string | null = null;
  let displayNameLoadFailed = false;
  if (token && reviewStatus?.canReview) {
    try {
      reviewerDisplayName = (await getCurrentUserProfile(token)).displayName;
    } catch (error) {
      displayNameLoadFailed = true;
      console.error("Failed to load display name on course detail:", error);
    }
  }

  const category = categoryLabel(course);
  const isRecommended = summary.averageRating >= 4 && summary.reviewCount >= 20;
  const tags = course.tags;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center gap-2">
        <BackToCoursesLink />
        <nav aria-label="breadcrumb" className="text-body text-fg-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/courses" className="hover:text-fg">
                รายวิชา
              </Link>
            </li>
            {category && (
              <>
                <li aria-hidden>/</li>
                <li>{category}</li>
              </>
            )}
            <li aria-hidden>/</li>
            <li className="text-fg">{course.courseCode}</li>
          </ol>
        </nav>
      </div>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-label text-fg-muted">
              {course.courseCode}
            </span>
            {isRecommended && (
              <span className="bg-signature-soft text-signature-text text-caption rounded-sm px-2 py-0.5">
                วิชาแนะนำ
              </span>
            )}
          </div>
          <h1 className="text-h1 text-fg">{course.nameEn}</h1>
          <p className="text-body text-fg-muted">{course.nameTh}</p>
          <p className="text-body text-fg-muted mt-1 flex flex-wrap items-center gap-x-2">
            {summary.reviewCount > 0 && (
              <>
                <span className="text-fg inline-flex items-center gap-1">
                  <Star
                    size={14}
                    className="text-signature fill-signature"
                    aria-hidden
                  />
                  {summary.averageRating.toFixed(1)}
                </span>
                <span>({summary.reviewCount} รีวิว)</span>
                <span aria-hidden>·</span>
              </>
            )}
            <span>{course.credits} หน่วยกิต</span>
            {category && (
              <>
                <span aria-hidden>·</span>
                <span>{category}</span>
              </>
            )}
          </p>
        </div>

        <CourseDetailActions
          key={`${course.id}-${session?.user.role ?? "guest"}-${canSave}-${savedCourseIds !== null}-${savedCourseIds?.has(course.id) ?? false}`}
          courseId={course.id}
          courseCode={course.courseCode}
          userRole={session?.user.role ?? null}
          courseName={course.nameEn}
          reviewerRealName={reviewerRealName}
          reviewerDisplayName={reviewerDisplayName}
          displayNameLoadFailed={displayNameLoadFailed}
          reviewStatus={reviewStatus}
          initialSaved={savedCourseIds?.has(course.id) ?? false}
          canSave={canSave}
          savedStatusAvailable={!canSave || savedCourseIds !== null}
        />
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="text-h3 text-fg">เกี่ยวกับวิชา</h2>
            <p className="text-body text-fg">{course.descriptionTh}</p>
            {tags.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="bg-surface text-caption text-fg-muted rounded-sm px-2 py-0.5"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ReviewList
            key={`reviews-${summary.reviewCount}`}
            courseCode={course.courseCode}
            initialPage={reviews}
            totalCount={summary.reviewCount}
            loadFailed={reviewBundle === null}
            isStudent={session?.user.role === "student"}
            studentUserId={
              session?.user.role === "student" ? session.user.userId : undefined
            }
            showEligibilityNotice={
              !canSave || reviewStatus?.reason === "NOT_ENROLLED"
            }
          />
        </div>

        <aside className="flex flex-col gap-4">
          <CourseRatingPanel summary={summary} />
          <CourseInfoCard course={course} />
        </aside>
      </div>
    </main>
  );
}
