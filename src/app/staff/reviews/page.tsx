import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { getStaffReviews } from "@/features/staff-reviews/api";
import StaffReviewList from "@/features/staff-reviews/components/StaffReviewList";
import {
  STAFF_REVIEW_FILTERS,
  STAFF_REVIEW_PAGE_SIZE,
  type StaffReviewFilter,
} from "@/types/staff-review";

export const metadata: Metadata = {
  title: "จัดการรีวิว | planIT",
};

type SearchParams = Promise<{
  status?: string | string[];
  courseCode?: string | string[];
  page?: string | string[];
}>;

const BASE_PATH = "/staff/reviews";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseFilter(value: string | undefined): StaffReviewFilter | undefined {
  const upper = value?.toUpperCase();
  return (
    STAFF_REVIEW_FILTERS.find((filter) => filter.value === upper)?.value ??
    undefined
  );
}

/** "int 201" → "INT201" */
function normalizeCourseCode(value: string | undefined): string | undefined {
  const code = value?.replace(/\s+/g, "").toUpperCase();
  return code && /^[A-Z0-9]{2,20}$/.test(code) ? code : undefined;
}

function hrefFor(params: {
  status?: StaffReviewFilter;
  courseCode?: string;
  page?: number;
}): string {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.courseCode) query.set("courseCode", params.courseCode);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const qs = query.toString();
  return qs ? `${BASE_PATH}?${qs}` : BASE_PATH;
}

export default function StaffReviewsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">จัดการรีวิว</h1>
        <p className="text-body text-fg-muted">
          รีวิวทั้งหมดของนักศึกษา · ซ่อนหรือลบต้องใส่เหตุผลทุกครั้ง
        </p>
      </header>

      {/* cacheComponents: ส่วนที่อ่าน searchParams / เรียก API ต้องอยู่ใน Suspense */}
      <Suspense fallback={<ReviewsSkeleton />}>
        <StaffReviewsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function StaffReviewsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const status = parseFilter(first(params.status));
  const rawCourseCode = first(params.courseCode)?.trim();
  const courseCode = normalizeCourseCode(rawCourseCode);
  const pageParam = Number(first(params.page));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  return (
    <section className="border-border bg-bg rounded-lg border">
      <div className="border-border flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
        <nav
          aria-label="กรองตามสถานะ"
          className="bg-surface flex w-fit gap-1 rounded-md p-1"
        >
          {STAFF_REVIEW_FILTERS.map((filter) => {
            const active = (filter.value ?? undefined) === status;
            return (
              <Link
                key={filter.label}
                href={hrefFor({
                  status: filter.value ?? undefined,
                  courseCode,
                })}
                aria-current={active ? "page" : undefined}
                className={`text-body rounded-sm px-3 py-1.5 transition-colors ${
                  active
                    ? "bg-bg text-fg border-border border font-medium"
                    : "text-fg-muted hover:text-fg border border-transparent"
                }`}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>

        <form
          action={BASE_PATH}
          method="get"
          role="search"
          className="flex flex-1 items-center gap-2"
        >
          {status && <input type="hidden" name="status" value={status} />}
          <label className="relative flex flex-1 items-center">
            <span className="sr-only">ค้นหารหัสวิชา</span>
            <Search
              size={16}
              aria-hidden
              className="text-fg-muted pointer-events-none absolute left-3"
            />
            <input
              type="search"
              name="courseCode"
              defaultValue={rawCourseCode ?? ""}
              placeholder="ค้นหารหัสวิชา เช่น INT201"
              className="text-body bg-bg text-fg placeholder:text-fg-muted border-border focus:border-accent focus:ring-accent h-10 w-full rounded-md border pr-3.5 pl-9 transition-colors outline-none focus:ring-1"
            />
          </label>
          {rawCourseCode && (
            <Link
              href={hrefFor({ status })}
              className="text-body text-fg-muted hover:bg-hover hover:text-fg inline-flex h-10 shrink-0 items-center gap-1 rounded-md px-3 transition-colors"
            >
              <X size={16} aria-hidden />
              ล้าง
            </Link>
          )}
        </form>
      </div>

      <ReviewResults
        status={status}
        courseCode={courseCode}
        invalidCode={Boolean(rawCourseCode) && !courseCode}
        page={page}
      />
    </section>
  );
}

function ReviewsSkeleton() {
  return (
    <div
      role="status"
      aria-label="กำลังโหลดรายการรีวิว"
      className="border-border bg-bg flex flex-col gap-4 rounded-lg border p-4"
    >
      <div className="bg-hover h-10 w-full animate-pulse rounded-md" />
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className="bg-hover h-24 w-full animate-pulse rounded-md"
        />
      ))}
    </div>
  );
}

async function ReviewResults({
  status,
  courseCode,
  invalidCode,
  page,
}: {
  status?: StaffReviewFilter;
  courseCode?: string;
  invalidCode: boolean;
  page: number;
}) {
  if (invalidCode) {
    return (
      <Message>
        รหัสวิชาไม่ถูกต้อง ใช้ตัวอักษรภาษาอังกฤษและตัวเลข เช่น INT201
      </Message>
    );
  }

  let data;
  try {
    data = await getStaffReviews({ status, courseCode, page: page - 1 });
  } catch (error) {
    console.error("Failed to load staff reviews:", error);
    const forbidden =
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403);
    return (
      <Message tone="error">
        {forbidden
          ? "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้ หรือเซสชันหมดอายุ"
          : "โหลดรายการรีวิวไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"}
      </Message>
    );
  }

  if (data.content.length === 0) {
    return (
      <Message>
        {courseCode
          ? `ไม่พบรีวิวของ ${courseCode} ในสถานะนี้`
          : "ยังไม่มีรีวิวในสถานะนี้"}
      </Message>
    );
  }

  const from = data.page * STAFF_REVIEW_PAGE_SIZE + 1;
  const to = from + data.content.length - 1;
  const hasPrev = data.page > 0;
  const hasNext = data.page + 1 < data.totalPages;

  return (
    <>
      <StaffReviewList reviews={data.content} />
      <footer className="border-border flex items-center justify-between gap-3 border-t px-4 py-3">
        <p className="text-caption text-fg-muted">
          แสดง {from}–{to} จาก {data.totalElements}
        </p>
        <nav aria-label="เปลี่ยนหน้า" className="flex gap-2">
          <PageLink
            href={hrefFor({ status, courseCode, page: page - 1 })}
            disabled={!hasPrev}
          >
            <ChevronLeft size={16} aria-hidden />
            ก่อนหน้า
          </PageLink>
          <PageLink
            href={hrefFor({ status, courseCode, page: page + 1 })}
            disabled={!hasNext}
          >
            ถัดไป
            <ChevronRight size={16} aria-hidden />
          </PageLink>
        </nav>
      </footer>
    </>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const className =
    "border-border text-body inline-flex h-9 items-center gap-1 rounded-md border px-3 font-medium transition-colors";
  if (disabled) {
    return (
      <span
        aria-disabled
        className={`${className} text-fg-muted pointer-events-none opacity-50`}
      >
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={`${className} text-fg hover:bg-hover`}>
      {children}
    </Link>
  );
}

function Message({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "error";
}) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`text-body px-4 py-12 text-center ${tone === "error" ? "text-error" : "text-fg-muted"}`}
    >
      {children}
    </p>
  );
}
