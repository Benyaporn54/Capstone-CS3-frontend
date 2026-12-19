import LogoutButton from "@/components/auth/LogoutButton";

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <section className="bg-bg border-border rounded-lg border p-6">
        <p className="text-label text-accent">ADMIN</p>
        <h1 className="text-h1 text-fg mt-2">หน้าผู้ดูแลระบบ</h1>
        <p className="text-body text-fg-muted mt-3">
          พื้นที่สำหรับผู้ดูแลระบบจัดการภาพรวมของ planIT
        </p>
        <div className="mt-6">
          <LogoutButton />
        </div>
      </section>
    </main>
  );
}
