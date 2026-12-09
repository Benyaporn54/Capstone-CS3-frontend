"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { updateDisplayNameAction } from "../actions";

const DISPLAY_NAME_MIN_LENGTH = 3;
const DISPLAY_NAME_MAX_LENGTH = 30;

type DisplayNameFormProps = {
  initialDisplayName: string;
};

export default function DisplayNameForm({
  initialDisplayName,
}: DisplayNameFormProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const trimmed = displayName.trim();
    if (!trimmed) {
      setError("กรุณากรอก Display name");
      return;
    }
    if (trimmed.length < DISPLAY_NAME_MIN_LENGTH) {
      setError("Display name ต้องมีอย่างน้อย 3 ตัวอักษร");
      return;
    }
    if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
      setError("Display name ต้องมีความยาวไม่เกิน 30 ตัวอักษร");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await updateDisplayNameAction(trimmed);
      if (result.ok) {
        setDisplayName(result.displayName);
        showToast("บันทึก Display name แล้ว");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <section className="border-border mt-6 flex flex-col gap-4 border-t pt-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-h3 text-fg">Display name</h2>
        <p className="text-body text-fg-muted">
          ชื่อนี้จะแสดงบนรีวิวเมื่อคุณเลือกใช้ Display name
        </p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-1">
        <label
          htmlFor="display-name"
          className={`text-body font-medium transition-colors ${
            pending ? "text-fg-muted" : "text-fg"
          }`}
        >
          ชื่อที่แสดง
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <TextField
            id="display-name"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setError(null);
            }}
            placeholder="ตั้ง Display name ของคุณ"
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            autoComplete="nickname"
            disabled={pending}
            isError={Boolean(error)}
            aria-invalid={Boolean(error)}
            aria-describedby="display-name-help"
          />
          <Button type="submit" disabled={pending} className="shrink-0 gap-2">
            {pending && <Loader2 size={16} className="animate-spin" />}
            {pending ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </div>
        <p
          id="display-name-help"
          role={error ? "alert" : undefined}
          className={`text-caption ${error ? "text-error" : "text-fg-muted"}`}
        >
          {error ??
            `กรอก ${DISPLAY_NAME_MIN_LENGTH}–${DISPLAY_NAME_MAX_LENGTH} ตัวอักษร`}
        </p>
      </form>
    </section>
  );
}
