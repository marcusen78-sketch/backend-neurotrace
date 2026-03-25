import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "./lib/supabase/middleware";

function isAuthRoute(pathname: string): boolean {
  return pathname === "/login" || pathname === "/signup";
}

function isProtectedRoute(pathname: string): boolean {
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
}

/**
 * Al redirigir, hay que copiar las cookies de la respuesta de sesión para no perder el refresh del token.
 */
function redirectWithSessionCookies(
  sessionResponse: NextResponse,
  target: URL,
): NextResponse {
  const redirect = NextResponse.redirect(target);
  const cookies = sessionResponse.cookies.getAll();
  const jar = redirect.cookies as unknown as Record<string, unknown>;
  if (typeof jar.setAll === "function") {
    (jar.setAll as (c: typeof cookies) => void)(cookies);
  } else {
    cookies.forEach(({ name, value }) => {
      redirect.cookies.set(name, value);
    });
  }
  return redirect;
}

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const pathname = request.nextUrl.pathname;

  if (!user && isProtectedRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return redirectWithSessionCookies(response, url);
  }

  if (user && isAuthRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithSessionCookies(response, url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
