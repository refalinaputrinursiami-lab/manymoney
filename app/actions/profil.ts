"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const SkemaProfil = z.object({
  nama: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi")
    .max(80, "Nama maksimal 80 karakter"),
});

export async function simpanProfil(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaProfil.safeParse(input);
  if (!parsed.success) {
    return { ok: false, pesan: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ nama: parsed.data.nama })
    .eq("id", userId)
    .select("id");

  if (error) {
    return { ok: false, pesan: "Gagal menyimpan profil. Coba lagi sebentar lagi." };
  }

  if (!data || data.length === 0) {
    const { error: errInsert } = await supabase
      .from("profiles")
      .insert({ id: userId, nama: parsed.data.nama });
    if (errInsert) {
      return { ok: false, pesan: "Gagal menyimpan profil. Coba lagi sebentar lagi." };
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/pengaturan");
  return { ok: true, pesan: "Profil berhasil disimpan." };
}

const SkemaPassword = z
  .object({
    password: z.string().min(8, "Password baru minimal 8 karakter"),
    konfirmasi: z.string(),
  })
  .refine((d) => d.password === d.konfirmasi, {
    message: "Konfirmasi password tidak sama",
    path: ["konfirmasi"],
  });

export async function ubahPassword(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaPassword.safeParse(input);
  if (!parsed.success) {
    return { ok: false, pesan: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims?.sub) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const pesan =
      error.message.toLowerCase().includes("should be different")
        ? "Password baru harus berbeda dari password lama."
        : error.message.toLowerCase().includes("weak")
          ? "Password terlalu lemah. Gunakan kombinasi huruf dan angka."
          : "Gagal mengubah password. Coba lagi sebentar lagi.";
    return { ok: false, pesan };
  }

  return { ok: true, pesan: "Password berhasil diubah." };
}
