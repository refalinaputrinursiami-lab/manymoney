import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RUTE_PUBLIK = ["/", "/login", "/register", "/lupa-password", "/reset-password"];
const RUTE_AUTH_SAJA = ["/login", "/register", "/lupa-password"];

function rutePublik(pathname: string): boolean {
  if (RUTE_PUBLIK.includes(pathname)) return true;
  if (pathname.startsWith("/auth/")) return true;
  return false;
}

function salinKeResponsBaru(url: URL, supabaseResponse: NextResponse): NextResponse {
  const baru = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => baru.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = supabaseResponse.headers.get(header);
    if (value) baru.headers.set(header, value);
  }
  return baru;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers ?? {}).forEach(([key, value]) => {
            if (value) supabaseResponse.headers.set(key, value);
          });
        },
      },
    }
  );

  // Jangan menaruh kode lain di antara createServerClient dan getClaims().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  const pathname = request.nextUrl.pathname;

  // User yang sudah login tidak perlu melihat halaman login/register
  if (user && RUTE_AUTH_SAJA.includes(pathname)) {
    return salinKeResponsBaru(new URL("/dashboard", request.url), supabaseResponse);
  }

  // Lindungi semua rute selain rute publik
  if (!user && !rutePublik(pathname)) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("redirect", pathname);
    return salinKeResponsBaru(loginUrl, supabaseResponse);
  }

  return supabaseResponse;
}
