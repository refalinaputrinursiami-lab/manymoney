"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const TanggalOpsional = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal target tidak valid")])
  .optional()
  .default("");

const SkemaTarget = z.object({
  id: z.uuid().optional(),
  nama: z
    .string()
    .trim()
    .min(1, "Nama target wajib diisi")
    .max(100, "Nama target maksimal 100 karakter"),
  target_nominal: z.coerce
    .number({ message: "Target nominal tidak valid" })
    .positive("Target nominal harus lebih dari 0")
    .max(999_999_999_999, "Target nominal terlalu besar"),
  terkumpul: z.coerce
    .number({ message: "Nominal terkumpul tidak valid" })
    .min(0, "Nominal terkumpul tidak boleh negatif")
    .max(999_999_999_999, "Nominal terkumpul terlalu besar")
    .optional()
    .default(0),
  target_tanggal: TanggalOpsional,
  ikon: z.string().trim().min(1, "Pilih ikon").max(16, "Ikon maksimal 16 karakter").optional().default("🎯"),
  warna: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat hex, contoh #0d9488").optional().default("#0d9488"),
  catatan: z.string().trim().max(300, "Catatan maksimal 300 karakter").optional().default(""),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/wishlist");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23514") {
    return "Data target tabungan tidak valid. Periksa nominal dan tanggalnya.";
  }
  if (error.code === "22007" || error.code === "22008") {
    return "Tanggal target tidak valid.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan target tabungan. Coba lagi sebentar lagi.";
}

export async function simpanTarget(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaTarget.safeParse(input);
  if (!parsed.success) {
    return { ok: false, pesan: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const d = parsed.data;
  const baris = {
    user_id: userId,
    nama: d.nama,
    target_nominal: d.target_nominal,
    terkumpul: d.terkumpul ?? 0,
    target_tanggal: d.target_tanggal ? d.target_tanggal : null,
    ikon: d.ikon ?? "🎯",
    warna: d.warna ?? "#0d9488",
    catatan: d.catatan ?? "",
  };

  if (d.id) {
    const { data, error } = await supabase
      .from("savings_goals")
      .update(baris)
      .eq("id", d.id)
      .eq("user_id", userId)
      .select("id");

    if (error) return { ok: false, pesan: pesanError(error) };
    if (!data || data.length === 0) {
      return { ok: false, pesan: "Target tabungan tidak ditemukan." };
    }
  } else {
    const { error } = await supabase.from("savings_goals").insert(baris);
    if (error) return { ok: false, pesan: pesanError(error) };
  }

  segarkan();
  return {
    ok: true,
    pesan: d.id ? "Target tabungan berhasil diperbarui." : "Target tabungan berhasil ditambahkan.",
  };
}

export async function hapusTarget(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID target tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Target tabungan tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Target tabungan berhasil dihapus." };
}
