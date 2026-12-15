import { Suspense } from "react";
import type { Metadata } from "next";
import CourseDetail from "@/features/courses/components/CourseDetail";
import CourseDetailSkeleton from "@/features/courses/components/CourseDetailSkeleton";

type CourseDetailPageProps = {
  params: Promise<{ courseCode: string }>;
};

export async function generateMetadata({
  params,
}: CourseDetailPageProps): Promise<Metadata> {
  const { courseCode } = await params;
  return { title: `${courseCode} | รายวิชา | planIT` };
}

export default function CourseDetailPage({ params }: CourseDetailPageProps) {
  return (
    <Suspense fallback={<CourseDetailSkeleton />}>
      <CourseDetail params={params} />
    </Suspense>
  );
}
