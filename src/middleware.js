import { NextResponse } from "next/server";

const AUTH_COOKIE_NAME = "shop_auth";
const SESSION_VERSION_COOKIE = "shop_session_version";

const PUBLIC_ROUTES = [
  "/login",
  "/api/auth", 
];

const PROTECTED_API_PREFIX = "/api/";

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_ROUTES.some(route => pathname === route || pathname.startsWith(route + "/"))) {
    return NextResponse.next();
  }

  if (pathname.startsWith(PROTECTED_API_PREFIX)) {
    const authCookie = request.cookies.get(AUTH_COOKIE_NAME);
    const sessionVersionCookie = request.cookies.get(SESSION_VERSION_COOKIE);

    if (authCookie?.value !== "authenticated") {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please login" },
        { status: 401 }
      );
    }

    if (!sessionVersionCookie?.value) {
      return NextResponse.json(
        { success: false, error: "Session expired - Please login again" },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  const authCookie = request.cookies.get(AUTH_COOKIE_NAME);

  if (authCookie?.value !== "authenticated") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    "/settings/:path*",
    "/person/:path*",
    "/suppliers/:path*",
    "/customers/:path*",
    "/transactions/:path*",
    "/reports/:path*",
    "/",
  ],
};
