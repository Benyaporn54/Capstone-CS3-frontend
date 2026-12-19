"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getStudentBackendToken } from "@/lib/api";
import { getCategories, getCourses } from "@/features/courses/api";
import {
  addCourseToPlan,
  createPlan,
  deletePlan,
  getPlanDetail,
  getPlans,
  moveCourseInPlan,
  PLAN_NAME_MAX_LENGTH,
  renamePlan,
  removeCourseFromPlan,
  setDefaultPlan,
} from "./api";
import type {
  AddPlanCourseInput,
  AddPlanCourseResult,
  CreatePlanResult,
  MovePlanCourseInput,
  MovePlanCourseResult,
  PlanMutationResult,
  RemovePlanCourseInput,
  RemovePlanCourseResult,
  RemovePlanYearInput,
  RemovePlanYearResult,
} from "@/types/plan";
import { isRemovableYear } from "./utils";

export async function createPlanAction(input: {
  planName: string;
  trackId: number | null;
}): Promise<CreatePlanResult> {
  const planName = input.planName.trim();

  if (!planName) {
    return { ok: false, field: "planName", message: "กรุณาตั้งชื่อแผน" };
  }
  if (planName.length > PLAN_NAME_MAX_LENGTH) {
    return {
      ok: false,
      field: "planName",
      message: `ชื่อแผนยาวได้ไม่เกิน ${PLAN_NAME_MAX_LENGTH} ตัวอักษร`,
    };
  }

  const result = await createPlan({ planName, trackId: input.trackId });
  if (result.ok) revalidatePath("/planner");
  return result;
}

export async function renamePlanAction(input: {
  studyPlanId: number;
  planName: string;
}): Promise<PlanMutationResult> {
  if (
    !input ||
    !Number.isInteger(input.studyPlanId) ||
    input.studyPlanId <= 0
  ) {
    return { ok: false, message: "ไม่พบแผนการเรียนนี้" };
  }
  if (typeof input.planName !== "string") {
    return { ok: false, message: "กรุณาตั้งชื่อแผน" };
  }
  const planName = input.planName.trim();
  if (!planName) {
    return { ok: false, message: "กรุณาตั้งชื่อแผน" };
  }
  if (planName.length > PLAN_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `ชื่อแผนยาวได้ไม่เกิน ${PLAN_NAME_MAX_LENGTH} ตัวอักษร`,
    };
  }

  const result = await renamePlan(input.studyPlanId, planName);
  if (result.ok) {
    revalidatePath(`/planner/${input.studyPlanId}`);
    revalidatePath("/planner");
  }
  return result;
}

export async function setDefaultPlanAction(
  studyPlanId: number,
): Promise<PlanMutationResult> {
  if (!Number.isInteger(studyPlanId) || studyPlanId <= 0) {
    return { ok: false, message: "ไม่พบแผนการเรียนนี้" };
  }

  const result = await setDefaultPlan(studyPlanId);
  if (result.ok) {
    revalidatePath(`/planner/${studyPlanId}`);
    revalidatePath("/planner/[planId]", "page");
    revalidatePath("/planner");
  }
  return result;
}

export async function deletePlanAction(
  studyPlanId: number,
): Promise<PlanMutationResult> {
  if (!Number.isInteger(studyPlanId) || studyPlanId <= 0) {
    return { ok: false, message: "ไม่พบแผนการเรียนนี้" };
  }

  const planList = await getPlans();
  if (!planList) {
    return {
      ok: false,
      message: "ไม่สามารถตรวจสอบรายการแผนได้ กรุณาลองใหม่อีกครั้ง",
    };
  }
  const targetPlan = planList.plans.find(
    (plan) => plan.studyPlanId === studyPlanId,
  );
  if (!targetPlan) {
    return { ok: false, message: "ไม่พบแผนการเรียนนี้" };
  }
  if (targetPlan.isDefault && planList.plans.length === 1) {
    return {
      ok: false,
      message: "ไม่สามารถลบแผนหลักที่เป็นแผนเดียวในระบบได้",
    };
  }

  const result = await deletePlan(studyPlanId);
  if (result.ok) {
    revalidatePath("/planner/[planId]", "page");
    revalidatePath("/planner");
    redirect("/planner");
  }
  return result;
}

export async function addCourseToPlanAction(
  input: AddPlanCourseInput,
): Promise<AddPlanCourseResult> {
  if (
    !Number.isInteger(input.studyPlanId) ||
    input.studyPlanId <= 0 ||
    !Number.isInteger(input.courseId) ||
    input.courseId <= 0 ||
    !Number.isInteger(input.studyYear) ||
    input.studyYear < 1 ||
    input.studyYear > 8 ||
    ![1, 2].includes(input.studySemester)
  ) {
    return { ok: false, message: "ข้อมูลรายวิชาหรือภาคเรียนไม่ถูกต้อง" };
  }

  const plan = await getPlanDetail(input.studyPlanId);
  if (!plan) return { ok: false, message: "ไม่พบแผนการเรียนนี้" };

  const duplicate = plan.years.some((year) =>
    year.semesters.some((semester) =>
      semester.courses.some((course) => course.courseId === input.courseId),
    ),
  );
  if (duplicate) {
    return {
      ok: false,
      field: "courseId",
      message: "รายวิชานี้อยู่ในแผนการเรียนแล้ว",
    };
  }

  const result = await addCourseToPlan(input);
  if (result.ok) {
    revalidatePath(`/planner/${input.studyPlanId}`);
    revalidatePath("/planner");
    try {
      const updatedPlan = await getPlanDetail(input.studyPlanId);
      const updatedSemester = updatedPlan?.years
        .find((year) => year.year === input.studyYear)
        ?.semesters.find(
          (semester) => semester.semester === input.studySemester,
        );
      if (
        updatedSemester?.courses.some(
          (course) => course.courseId === input.courseId,
        )
      ) {
        return { ...result, updatedSemester };
      }
    } catch (error) {
      console.error("Failed to refresh plan after adding course:", error);
    }
  }
  return result;
}

export async function getCoursePlanOptionsAction() {
  const list = await getPlans();
  if (!list) return null;
  const details = await Promise.all(
    list.plans.map((plan) => getPlanDetail(plan.studyPlanId)),
  );
  if (details.some((detail) => detail === null)) {
    throw new Error("Failed to load plan details");
  }
  return list.plans.map((plan, index) => ({
    id: plan.studyPlanId,
    name: plan.planName,
    isDefault: plan.isDefault,
    terms: (details[index]?.years ?? []).flatMap((year) =>
      year.semesters
        .filter((semester) => semester.status === "upcoming")
        .map((semester) => ({ year: year.year, semester: semester.semester })),
    ),
  }));
}

export async function searchCoursesAction(
  q: string,
  page: number,
  categories: string[] = [],
) {
  await getStudentBackendToken();
  if (!Number.isInteger(page) || page < 0) throw new Error("Invalid page");
  if (
    !Array.isArray(categories) ||
    categories.some((code) => typeof code !== "string")
  ) {
    throw new Error("Invalid categories");
  }
  return getCourses({ q, page, size: 10, categories });
}

export async function getCourseCategoriesAction() {
  await getStudentBackendToken();
  return getCategories();
}

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export async function moveCourseAction(
  input: MovePlanCourseInput,
): Promise<MovePlanCourseResult> {
  if (
    !isPositiveInt(input.studyPlanId) ||
    !isPositiveInt(input.studyPlanCourseId) ||
    !Number.isInteger(input.studyYear) ||
    input.studyYear < 1 ||
    input.studyYear > 8 ||
    ![1, 2].includes(input.studySemester)
  ) {
    return { ok: false, message: "ข้อมูลภาคเรียนไม่ถูกต้อง" };
  }

  const result = await moveCourseInPlan(input);
  if (result.ok) {
    revalidatePath(`/planner/${input.studyPlanId}`);
    revalidatePath("/planner");
  }
  return result;
}

export async function removeCourseAction(
  input: RemovePlanCourseInput,
): Promise<RemovePlanCourseResult> {
  if (
    !isPositiveInt(input.studyPlanId) ||
    !isPositiveInt(input.studyPlanCourseId)
  ) {
    return { ok: false, message: "ไม่พบวิชานี้ในแผน" };
  }

  const result = await removeCourseFromPlan(input);
  if (result.ok) {
    revalidatePath(`/planner/${input.studyPlanId}`);
    revalidatePath("/planner");
  }
  return result;
}

/**
 * SCRUM-209: ลบปีการศึกษาที่เพิ่มเอง = เอาวิชาทุกตัวในปีนั้นออกจากแผน
 * (ปีไม่ได้เก็บใน DB — ไม่มีวิชาเหลือ ปีก็หายไปเอง)
 */
export async function removeYearAction(
  input: RemovePlanYearInput,
): Promise<RemovePlanYearResult> {
  if (!isPositiveInt(input.studyPlanId) || !isPositiveInt(input.studyYear)) {
    return { ok: false, message: "ข้อมูลปีการศึกษาไม่ถูกต้อง" };
  }

  const plan = await getPlanDetail(input.studyPlanId);
  if (!plan) return { ok: false, message: "ไม่พบแผนการเรียนนี้" };

  const year = plan.years.find((item) => item.year === input.studyYear);
  // ปีที่ยังไม่มีวิชา (เพิ่มไว้แค่ฝั่ง FE) ไม่ต้องเรียก API
  if (!year) return { ok: true, removedCourseIds: [] };

  const lastYear = Math.max(...plan.years.map((item) => item.year));
  if (year.year !== lastYear || !isRemovableYear(year)) {
    return { ok: false, message: "ลบได้เฉพาะปีสุดท้ายที่เพิ่มเอง" };
  }

  const courses = year.semesters.flatMap((semester) => semester.courses);
  const removedCourseIds: number[] = [];
  let failed = false;
  for (const course of courses) {
    const result = await removeCourseFromPlan({
      studyPlanId: input.studyPlanId,
      studyPlanCourseId: course.studyPlanCourseId!,
    });
    if (!result.ok) {
      failed = true;
      break;
    }
    removedCourseIds.push(course.courseId);
  }

  if (removedCourseIds.length > 0) {
    revalidatePath(`/planner/${input.studyPlanId}`);
    revalidatePath("/planner");
  }
  if (failed) {
    return {
      ok: false,
      message: `ลบปี ${year.year} ไม่สำเร็จ (เอาออกแล้ว ${removedCourseIds.length} จาก ${courses.length} วิชา) ลองใหม่อีกครั้ง`,
    };
  }
  return { ok: true, removedCourseIds };
}
