import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function tujuanAman(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/dashboard";
}

function pesanGagal(origin: string, pesan: string) {
  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent(pesan)}`
  );
}

// Menangani redirect dari email Supabase:
// - PKCE / default template: ?code=... (ditukar jadi sesi)
// - Template kustom token_hash: ?token_hash=...&type=...
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const tipe = searchParams.get("type") as EmailOtpType | null;
  const next = tujuanAman(searchParams.get("next"));
  const errorParam = searchParams.get("error");
  const errorDesc = searchParams.get("error_description");

  if (errorParam) {
    return pesanGagal(
      origin,
      errorDesc ||
        (errorParam === "access_denied"
          ? "Link sudah kedaluwarsa atau sudah pernah dipakai. Coba minta link baru."
          : "Verifikasi email gagal. Coba minta link baru.")
    );
  }

  const supabase = await createClient();

  let gagal = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) gagal = true;
  } else if (token_hash && tipe) {
    const { error } = await supabase.auth.verifyOtp({ type: tipe, token_hash });
    if (error) gagal = true;
  } else {
    gagal = true;
  }

  if (gagal) {
    return pesanGagal(
      origin,
      "Link verifikasi tidak valid atau sudah kedaluwarsa. Coba minta link baru."
    );
  }

  return NextResponse.redirect(`${origin}${next}`);
}
