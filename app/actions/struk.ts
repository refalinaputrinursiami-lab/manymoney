"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HasilAksi } from "@/lib/tipe";

const SkemaItemStruk = z.object({
  nama: z.string().trim().min(1, "Nama item wajib diisi").max(160, "Nama item terlalu panjang"),
  category_id: z.uuid("Kategori tidak valid"),
  jumlah: z.coerce
    .number({ message: "Jumlah tidak valid" })
    .positive("Jumlah tiap item harus lebih dari 0")
    .max(999_999_999_999, "Jumlah terlalu besar"),
});

const SkemaStruk = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  merchant: z.string().trim().max(120, "Nama toko maksimal 120 karakter").optional().default(""),
  items: z
    .array(SkemaItemStruk)
    .min(1, "Minimal pilih satu item untuk disimpan")
    .max(100, "Maksimal 100 item per struk"),
});

function segarkan() {
  revalidatePath("/dashboard");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  revalidatePath("/scan-struk");
}

function pesanError(error: { code?: string }): string {
  if (error.code === "23503") {
    return "Ada kategori yang tidak ditemukan atau bukan kategori pengeluaran.";
  }
  if (error.code === "23514") {
    return "Data struk tidak valid. Periksa jumlah dan tanggalnya.";
  }
  if (error.code === "22007" || error.code === "22008") {
    return "Tanggal tidak valid. Periksa kembali tanggal struk.";
  }
  if (error.code === "42501") {
    return "Akses ditolak. Coba keluar lalu masuk lagi.";
  }
  return "Gagal menyimpan transaksi dari struk. Coba lagi sebentar lagi.";
}

export async function simpanStruk(input: unknown): Promise<HasilAksi> {
  const parsed = SkemaStruk.safeParse(input);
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
  const merchant = d.merchant;
  const baris = d.items.map((item) => ({
    user_id: userId,
    category_id: item.category_id,
    jenis: "pengeluaran" as const,
    jumlah: item.jumlah,
    tanggal: d.tanggal,
    catatan: (merchant ? `${merchant} - ${item.nama}` : item.nama).slice(0, 300),
  }));

  const { error } = await supabase.from("transactions").insert(baris);
  if (error) return { ok: false, pesan: pesanError(error) };

  segarkan();
  return {
    ok: true,
    pesan: `${d.items.length} item struk berhasil dicatat sebagai pengeluaran.`,
  };
}
