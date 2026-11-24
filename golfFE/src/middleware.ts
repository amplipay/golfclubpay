import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/signin", "/signup"];

const ROLE_RESTRICTED_ROUTES: { path: string; roles: string[] }[] = [
  { path: "/course-configuration", roles: ["Admin", "SuperAdmin"] },
  { path: "/time-slot", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/payment-management", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/contact-enquiries", roles: ["SuperAdmin", "Manager"] },
  { path: "/staff-management", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/membership-plans", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/expiring-memberships", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/daily-report", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/rental-sales-report", roles: ["Admin", "SuperAdmin", "Manager"] },
  { path: "/tee-time-management", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/calendar", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/members-management", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/guest-bookings", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/guest-history", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/tournament", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/players", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/pro-shop", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/pro-shop-rental", roles: ["Admin", "SuperAdmin", "Manager", "Staff"] },
  { path: "/dashboard", roles: ["Admin", "SuperAdmin", "Manager", "Staff", "Member"] },
];

function getRoleFromCookie(request: NextRequest): string | null {
  const userCookie = request.cookies.get("auth-user")?.value;
  if (!userCookie) return null;
  try {
    const user = JSON.parse(decodeURIComponent(userCookie));
    return user?.role ?? null;
  } catch {
    return null;
  }
}

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("auth-token")?.value;

  // CRM root → dashboard (signed in) or signin
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = token ? "/dashboard" : "/signin";
    return NextResponse.redirect(url);
  }

  // Already logged in → skip auth pages and go to CRM
  if (token && (pathname === "/signin" || pathname === "/signup")) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashboardUrl);
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/images") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  if (!token) {
    const signinUrl = request.nextUrl.clone();
    signinUrl.pathname = "/signin";
    return NextResponse.redirect(signinUrl);
  }

  const role = getRoleFromCookie(request);
  if (role) {
    const matchedRoute = ROLE_RESTRICTED_ROUTES.find((r) =>
      pathname.startsWith(r.path)
    );
    if (matchedRoute && !matchedRoute.roles.includes(role)) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      return NextResponse.redirect(dashboardUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|icon.svg).*)"],
};
