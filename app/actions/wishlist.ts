"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const TanggalOpsional = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal target tidak valid")])
  .optional()
  .default("");

const SkemaWishlist = z.object({
  id: z.uuid().optional(),
  nama: z
    .string()
    .trim()
    .min(1, "Nama barang wajib diisi")
    .max(100, "Nama barang maksimal 100 karakter"),
  foto_url: z.string().trim().max(1000, "URL foto terlalu panjang").optional().default(""),
  estimasi_harga: z.coerce
    .number({ message: "Estimasi harga tidak valid" })
    .positive("Estimasi harga harus lebih dari 0")
    .max(999_999_999_999, "Estimasi harga terlalu besar"),
  link_produk: z.string().trim().max(500, "Link produk maksimal 500 karakter").optional().default(""),
  prioritas: z.enum(["rendah", "sedang", "tinggi"]),
  target_tanggal: TanggalOpsional,
  dana_terkumpul: z.coerce
    .number({ message: "Nominal dana tidak valid" })
    .min(0, "Dana terkumpul tidak boleh negatif")
    .max(999_999_999_999, "Nominal dana terlalu besar")
    .optional()
    .default(0),
  catatan: z
    .string()
    .trim()
    .max(500, "Catatan maksimal 500 karakter")
    .optional()
    .default(""),
  status: z.enum(["wishlist", "menabung", "siap_dibeli", "sudah_dibeli"]),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/wishlist");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23514") {
    return "Data barang tidak valid. Periksa harga, tanggal, dan statusnya.";
  }
  if (error.code === "22007" || error.code === "22008") {
    return "Tanggal target tidak valid.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan barang wishlist. Coba lagi sebentar lagi.";
}

export async function simpanWishlist(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaWishlist.safeParse(input);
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
  if (d.link_produk && !/^https?:\/\//i.test(d.link_produk)) {
    return { ok: false, pesan: "Link produk harus diawali http:// atau https://" };
  }

  const baris = {
    user_id: userId,
    nama: d.nama,
    foto_url: d.foto_url ?? "",
    estimasi_harga: d.estimasi_harga,
    link_produk: d.link_produk ?? "",
    prioritas: d.prioritas,
    target_tanggal: d.target_tanggal ? d.target_tanggal : null,
    dana_terkumpul: d.dana_terkumpul ?? 0,
    catatan: d.catatan ?? "",
    status: d.status,
  };

  if (d.id) {
    const { data, error } = await supabase
      .from("wishlist")
      .update(baris)
      .eq("id", d.id)
      .eq("user_id", userId)
      .select("id");

    if (error) return { ok: false, pesan: pesanError(error) };
    if (!data || data.length === 0) {
      return { ok: false, pesan: "Barang wishlist tidak ditemukan." };
    }
  } else {
    const { error } = await supabase.from("wishlist").insert(baris);
    if (error) return { ok: false, pesan: pesanError(error) };
  }

  segarkan();
  return {
    ok: true,
    pesan: d.id ? "Barang wishlist berhasil diperbarui." : "Barang wishlist berhasil ditambahkan.",
  };
}

export async function hapusWishlist(id: string): Promise<HasilAksi> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, pesan: "ID barang tidak valid." };
  }

  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) {
    return { ok: false, pesan: "Sesi kamu sudah habis. Silakan masuk lagi." };
  }

  const { data, error } = await supabase
    .from("wishlist")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) return { ok: false, pesan: pesanError(error) };
  if (!data || data.length === 0) {
    return { ok: false, pesan: "Barang wishlist tidak ditemukan." };
  }

  segarkan();
  return { ok: true, pesan: "Barang wishlist berhasil dihapus." };
}
