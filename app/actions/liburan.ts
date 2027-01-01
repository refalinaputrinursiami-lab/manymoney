"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const TanggalOpsional = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal target tidak valid")])
  .optional()
  .default("");

const SkemaLiburan = z.object({
  id: z.uuid().optional(),
  nama: z
    .string()
    .trim()
    .min(1, "Nama rencana liburan wajib diisi")
    .max(100, "Nama rencana maksimal 100 karakter"),
  destinasi: z.string().trim().max(120, "Destinasi maksimal 120 karakter").optional().default(""),
  estimasi_biaya: z.coerce
    .number({ message: "Estimasi biaya tidak valid" })
    .positive("Estimasi biaya harus lebih dari 0")
    .max(999_999_999_999, "Estimasi biaya terlalu besar"),
  dana_terkumpul: z.coerce
    .number({ message: "Nominal dana tidak valid" })
    .min(0, "Dana terkumpul tidak boleh negatif")
    .max(999_999_999_999, "Nominal dana terlalu besar")
    .optional()
    .default(0),
  target_tanggal: TanggalOpsional,
  status: z.enum(["rencana", "menabung", "siap", "selesai"]),
  catatan: z
    .string()
    .trim()
    .max(500, "Catatan maksimal 500 karakter")
    .optional()
    .default(""),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/wishlist");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23514") {
    return "Data rencana liburan tidak valid. Periksa biaya, tanggal, dan statusnya.";
  }
  if (error.code === "22007" || error.code === "22008") {
    return "Tanggal target tidak valid.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan rencana liburan. Coba lagi sebentar lagi.";
}

export async function simpanLiburan(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaLiburan.safeParse(input);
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
    destinasi: d.destinasi ?? "",
    estimasi_biaya: d.estimasi_biaya,
    dana_terkumpul: d.dana_terkumpul ?? 0,
    target_tanggal: d.target_tanggal ? d.target_tanggal : null,
    status: d.status,
    catatan: d.catatan ?? "",
  };

  if (d.id) {
    const { data, error } = await supabase
      .from("vacation_plans")
      .update(baris)
      .eq("id", d.id)
      .eq("user_id", userId)
      .select("id");

    if (error) return { ok: false, pesan: pesanError(error) };
    if (!data || data.length === 0) {
      return { ok: false, pesan: "Rencana liburan tidak ditemukan." };
    }
  } else {
    const { error } = await supabase.from("vacation_plans").insert(baris);
    if (error) return { ok: false, pesan: pesanError(error) };
  }

  segarkan();
  return {
    ok: true,
    pesan: d.id
      ? "Rencana liburan berhasil diperbarui."
      : "Rencana liburan berhasil ditambahkan.",
  };
}

export async function hapusLiburan(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID rencana liburan tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("vacation_plans")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Rencana liburan tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Rencana liburan berhasil dihapus." };
}
