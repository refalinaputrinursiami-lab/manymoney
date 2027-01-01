"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const SkemaKategori = z.object({
  id: z.uuid().optional(),
  nama: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(60, "Nama kategori maksimal 60 karakter"),
  jenis: z.enum(["pemasukan", "pengeluaran"]),
  ikon: z.string().trim().min(1, "Pilih ikon").max(16, "Ikon maksimal 16 karakter"),
  warna: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat hex, contoh #16a34a"),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  revalidatePath("/kategori");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23505") {
    return "Nama kategori sudah dipakai di jenis yang sama.";
  }
  if (error.code === "23503") {
    return "Kategori masih dipakai oleh transaksi atau anggaran. Pindahkan/hapus datanya dulu.";
  }
  if (error.code === "23514") {
    return "Data kategori tidak valid. Periksa nama, ikon, dan warna.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan kategori. Coba lagi sebentar lagi.";
}

export async function simpanKategori(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaKategori.safeParse(input);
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

  if (d.id) {
    // jenis tidak diubah saat edit supaya transaksi/anggaran lama tetap konsisten
    const { data, error } = await supabase
      .from("categories")
      .update({ nama: d.nama, ikon: d.ikon, warna: d.warna })
      .eq("id", d.id)
      .eq("user_id", userId)
      .select("id");

    if (error) return { ok: false, pesan: pesanError(error) };
    if (!data || data.length === 0) {
      return { ok: false, pesan: "Kategori tidak ditemukan." };
    }
  } else {
    const { error } = await supabase.from("categories").insert({
      user_id: userId,
      nama: d.nama,
      jenis: d.jenis,
      ikon: d.ikon,
      warna: d.warna,
    });
    if (error) return { ok: false, pesan: pesanError(error) };
  }

  segarkan();
  return { ok: true, pesan: d.id ? "Kategori berhasil diperbarui." : "Kategori berhasil ditambahkan." };
}

export async function hapusKategori(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID kategori tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Kategori tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Kategori berhasil dihapus." };
}
