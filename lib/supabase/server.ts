import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component tidak bisa menulis cookie.
            // Aman diabaikan karena proxy sudah me-refresh sesi.
          }
        },
      },
    }
  );
}

export type AuthUser = {
  id: string;
  email: string;
  nama: string;
};

/**
 * Verifikasi identitas lewat JWT (getClaims) — bukan getSession.
 * Di-cache per request supaya layout + halaman tidak verifikasi berulang.
 */
export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;

  const claims = data.claims as Record<string, unknown>;
  const id = typeof claims.sub === "string" ? claims.sub : "";
  if (!id) return null;

  const email = typeof claims.email === "string" ? claims.email : "";
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const nama = typeof meta.nama === "string" ? meta.nama : "";

  return { id, email, nama };
});
