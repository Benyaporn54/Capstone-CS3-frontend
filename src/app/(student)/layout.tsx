import { Suspense } from "react";
import { auth } from "@/auth";
import StudentRouteGuard from "@/components/auth/StudentRouteGuard";
import { redirect } from "next/navigation";

export default function StudentLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <div className="text-body text-fg-muted mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-4">
          <p role="status">กำลังตรวจสอบสิทธิ์...</p>
        </div>
      }
    >
      <StudentAccessBoundary>{children}</StudentAccessBoundary>
    </Suspense>
  );
}

async function StudentAccessBoundary({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();

  if (!session) redirect("/login");
  if (session.user.role !== "student") redirect("/forbidden");

  return <StudentRouteGuard>{children}</StudentRouteGuard>;
}
