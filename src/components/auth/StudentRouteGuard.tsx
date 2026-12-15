"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

export default function StudentRouteGuard({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const isStudent = session?.user?.role === "student";

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    } else if (status === "authenticated" && !isStudent) {
      router.replace("/forbidden");
    }
  }, [isStudent, router, status]);

  if (status === "loading") {
    return (
      <div className="text-body text-fg-muted mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-4">
        <p role="status">กำลังตรวจสอบสิทธิ์...</p>
      </div>
    );
  }

  if (status !== "authenticated" || !isStudent) return null;

  return children;
}
