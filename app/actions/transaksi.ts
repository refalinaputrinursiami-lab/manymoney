"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const SkemaTransaksi = z.object({
  id: z.uuid().optional(),
  jenis: z.enum(["pemasukan", "pengeluaran"]),
  category_id: z.uuid(),
  jumlah: z.coerce
    .number({ message: "Jumlah tidak valid" })
    .positive("Jumlah harus lebih dari 0")
    .max(999_999_999_999, "Jumlah terlalu besar"),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  catatan: z
    .string()
    .trim()
    .max(300, "Catatan maksimal 300 karakter")
    .optional()
    .default(""),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23503") {
    return "Kategori tidak ditemukan atau jenisnya tidak sesuai dengan transaksi.";
  }
  if (error.code === "23514") {
    return "Data transaksi tidak valid. Periksa jumlah, tanggal, dan jenisnya.";
  }
  if (error.code === "22007" || error.code === "22008") {
    return "Tanggal tidak valid. Periksa kembali tanggal transaksi.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan transaksi. Coba lagi sebentar lagi.";
}

export async function simpanTransaksi(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaTransaksi.safeParse(input);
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
    category_id: d.category_id,
    jenis: d.jenis,
    jumlah: d.jumlah,
    tanggal: d.tanggal,
    catatan: d.catatan ?? "",
  };

  if (d.id) {
    const { data, error } = await supabase
      .from("transactions")
      .update(baris)
      .eq("id", d.id)
      .eq("user_id", userId)
      .select("id");

    if (error) return { ok: false, pesan: pesanError(error) };
    if (!data || data.length === 0) {
      return { ok: false, pesan: "Transaksi tidak ditemukan." };
    }
  } else {
    const { error } = await supabase.from("transactions").insert(baris);
    if (error) return { ok: false, pesan: pesanError(error) };
  }

  segarkan();
  return { ok: true, pesan: d.id ? "Transaksi berhasil diperbarui." : "Transaksi berhasil ditambahkan." };
}

export async function hapusTransaksi(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID transaksi tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Transaksi tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Transaksi berhasil dihapus." };
}
