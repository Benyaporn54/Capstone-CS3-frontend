import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="bg-surface flex min-h-screen items-center justify-center p-4">
      <section className="bg-bg border-border w-full max-w-lg rounded-lg border p-8 text-center">
        <h1 className="text-h2 text-fg">ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="text-body text-fg-muted mt-3">
          บัญชีของคุณไม่มี role ที่จำเป็นสำหรับหน้านี้
        </p>
        <Link
          href="/"
          className="text-body text-accent mt-6 inline-block font-medium hover:underline"
        >
          กลับหน้าหลัก
        </Link>
      </section>
    </main>
  );
}
