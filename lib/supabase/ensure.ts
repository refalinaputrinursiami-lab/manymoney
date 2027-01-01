import { createClient, type AuthUser } from "./server";
import { KATEGORI_DEFAULT } from "@/lib/kategori-default";
import type { Profil } from "@/lib/tipe";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

function namaFallback(user: AuthUser): string {
  const dariMeta = user.nama?.trim();
  if (dariMeta) return dariMeta.slice(0, 80);
  const dariEmail = user.email.split("@")[0]?.trim();
  return (dariEmail || "Pengguna").slice(0, 80);
}

async function pastikanKategori(supabase: SupabaseServer, userId: string) {
  const { count, error } = await supabase
    .from("categories")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("[ensure] hitung kategori:", error.message);
    return;
  }
  if ((count ?? 0) > 0) return;

  const baris = KATEGORI_DEFAULT.map((k) => ({
    user_id: userId,
    nama: k.nama,
    jenis: k.jenis,
    ikon: k.ikon,
    warna: k.warna,
  }));
  const { error: errSeed } = await supabase.from("categories").insert(baris);
  if (errSeed && errSeed.code !== "23505") {
    console.error("[ensure] seed kategori:", errSeed.message);
  }
}

/**
 * Pastikan user punya baris profil + kategori default.
 * Trigger database sudah menangani user baru; ini jaring pengaman
 * untuk user lama / kalau trigger belum sempat jalan.
 */
export async function pastikanProfil(user: AuthUser): Promise<Profil> {
  const supabase = await createClient();
  const fallback: Profil = { id: user.id, nama: namaFallback(user) };

  const { data, error } = await supabase
    .from("profiles")
    .select("id, nama")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[ensure] ambil profil:", error.message);
    return fallback;
  }

  if (data) {
    await pastikanKategori(supabase, user.id);
    return { id: data.id as string, nama: data.nama as string };
  }

  const { data: dibuat, error: errBuat } = await supabase
    .from("profiles")
    .upsert({ id: user.id, nama: fallback.nama }, { onConflict: "id" })
    .select("id, nama")
    .single();

  if (errBuat) {
    console.error("[ensure] buat profil:", errBuat.message);
    return fallback;
  }

  await pastikanKategori(supabase, user.id);
  return dibuat
    ? { id: dibuat.id as string, nama: dibuat.nama as string }
    : fallback;
}
