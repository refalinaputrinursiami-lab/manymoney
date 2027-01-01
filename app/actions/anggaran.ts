"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { tanggalMulaiPeriode } from "@/lib/format";
import type { HasilAksi } from "@/lib/tipe";

const SkemaAnggaran = z.object({
  category_id: z.uuid(),
  periode: z.enum(["bulanan", "tahunan"]),
  tahun: z.coerce.number().int().min(2000, "Tahun tidak valid").max(2100, "Tahun tidak valid"),
  bulan: z.coerce.number().int().min(1).max(12).optional().default(1),
  jumlah: z.coerce
    .number({ message: "Jumlah tidak valid" })
    .positive("Jumlah anggaran harus lebih dari 0")
    .max(999_999_999_999, "Jumlah terlalu besar"),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23503") {
    return "Kategori pengeluaran tidak ditemukan.";
  }
  if (error.code === "23514") {
    return "Data anggaran tidak valid. Pastikan kategori adalah pengeluaran dan periodenya benar.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan anggaran. Coba lagi sebentar lagi.";
}

export async function simpanAnggaran(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaAnggaran.safeParse(input);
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
  const tanggal_mulai = tanggalMulaiPeriode(d.periode, d.tahun, d.periode === "bulanan" ? d.bulan : 1);

  const { error } = await supabase.from("budgets").upsert(
    {
      user_id: userId,
      category_id: d.category_id,
      jenis: "pengeluaran",
      periode: d.periode,
      tanggal_mulai,
      jumlah: d.jumlah,
    },
    { onConflict: "user_id,category_id,periode,tanggal_mulai" }
  );

  if (error) return { ok: false, pesan: pesanError(error) };

  segarkan();
  return { ok: true, pesan: "Anggaran berhasil disimpan." };
}

export async function hapusAnggaran(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID anggaran tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Anggaran tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Anggaran berhasil dihapus." };
}
