import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getCurrentUserProfile } from "@/features/profile/api";
import ProfileCard from "@/features/profile/components/ProfileCard";
import DisplayNameForm from "@/features/profile/components/DisplayNameForm";
import MyReviewsLinkCard, {
  MyReviewsLinkCardSkeleton,
} from "@/features/profile/components/MyReviewsLinkCard";

export const metadata: Metadata = {
  title: "โปรไฟล์ | planIT",
};

export default function ProfilePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-10">
      <h1 className="text-h1 text-fg">โปรไฟล์</h1>
      <Suspense
        fallback={
          <section className="border-border bg-bg rounded-lg border p-6">
            <p className="text-body text-fg-muted">กำลังโหลดโปรไฟล์…</p>
          </section>
        }
      >
        <ProfileSettings />
      </Suspense>
      {/* SCRUM-244: "รีวิวของฉัน" (เฉพาะนักศึกษา) — อ่าน session ใน Suspense */}
      <Suspense fallback={<MyReviewsLinkCardSkeleton />}>
        <MyReviewsLinkCard />
      </Suspense>
    </main>
  );
}

async function ProfileSettings() {
  const token = (await auth())?.backendToken;
  if (!token) redirect("/login?callbackUrl=%2Fprofile");

  const profile = await getCurrentUserProfile(token);
  return (
    <ProfileCard displayName={profile.displayName}>
      <DisplayNameForm initialDisplayName={profile.displayName} />
    </ProfileCard>
  );
}
