import Link from "next/link";
import { Flag } from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";

export default function StaffPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <section className="bg-bg border-border rounded-lg border p-6">
        <p className="text-label text-accent">STAFF</p>
        <h1 className="text-h1 text-fg mt-2">หน้าเจ้าหน้าที่</h1>
        <p className="text-body text-fg-muted mt-3">
          พื้นที่สำหรับเจ้าหน้าที่ดำเนินงานภายใน planIT
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/staff/reviews"
            className="bg-accent text-accent-fg hover:bg-accent-hover text-body inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 font-medium transition-colors"
          >
            <Flag size={16} aria-hidden />
            ไปจัดการรีวิว
          </Link>
          <LogoutButton />
        </div>
      </section>
    </main>
  );
}
