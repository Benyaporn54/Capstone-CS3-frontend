import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { UserRole } from "@/types/auth";

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const { pathname, search } = req.nextUrl;
  const matchesRoute = (route: string) =>
    pathname === route || pathname.startsWith(`${route}/`);

  const requiredRole: UserRole | undefined = matchesRoute("/admin")
    ? "admin"
    : matchesRoute("/staff")
      ? "staff"
      : ["/student", "/plans", "/planner", "/profile"].some(matchesRoute)
        ? "student"
        : undefined;

  if (requiredRole && !isLoggedIn) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    loginUrl.searchParams.set("message", "กรุณาเข้าสู่ระบบก่อนใช้งาน");
    return NextResponse.redirect(loginUrl);
  }

  if (requiredRole && req.auth?.user?.role !== requiredRole) {
    return NextResponse.redirect(new URL("/forbidden", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
