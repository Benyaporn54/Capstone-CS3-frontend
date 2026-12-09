"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ApiError } from "@/lib/api";
import { updateCurrentUserDisplayName } from "./api";

export type UpdateDisplayNameResult =
  | { ok: true; displayName: string }
  | { ok: false; message: string; signIn?: boolean };

export async function updateDisplayNameAction(
  value: unknown,
): Promise<UpdateDisplayNameResult> {
  if (typeof value !== "string") {
    return { ok: false, message: "กรุณากรอก Display name" };
  }

  const displayName = value.trim();
  if (displayName.length < 3 || displayName.length > 30) {
    return {
      ok: false,
      message: "Display name ต้องมีความยาว 3–30 ตัวอักษร",
    };
  }

  const token = (await auth())?.backendToken;
  if (!token) {
    return {
      ok: false,
      message: "กรุณาเข้าสู่ระบบก่อนตั้ง Display name",
      signIn: true,
    };
  }

  try {
    const profile = await updateCurrentUserDisplayName(token, displayName);
    revalidatePath("/courses/[courseCode]", "page");
    return { ok: true, displayName: profile.displayName };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        return {
          ok: false,
          message: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
          signIn: true,
        };
      }
      if (error.status === 400) {
        return {
          ok: false,
          message:
            error.backendMessage ??
            "Display name ต้องมีความยาว 3–30 ตัวอักษร และห้ามเว้นว่าง",
        };
      }
    }

    console.error("Failed to update display name:", error);
    return {
      ok: false,
      message: "บันทึก Display name ไม่สำเร็จ ลองอีกครั้ง",
    };
  }
}
