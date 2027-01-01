import { createClient } from "./server";
import type { Anggaran, Jenis, Kategori, Transaksi } from "@/lib/tipe";

type BarisTransaksi = {
  id: string;
  category_id: string;
  jenis: string;
  jumlah: number | string;
  tanggal: string;
  catatan: string | null;
  created_at?: string;
};

type BarisAnggaran = {
  id: string;
  category_id: string;
  periode: string;
  tanggal_mulai: string;
  jumlah: number | string;
};

function petakanTransaksi(row: BarisTransaksi): Transaksi {
  return {
    id: row.id,
    category_id: row.category_id,
    jenis: row.jenis === "pemasukan" ? "pemasukan" : "pengeluaran",
    jumlah: Number(row.jumlah) || 0,
    tanggal: row.tanggal,
    catatan: row.catatan ?? "",
    created_at: row.created_at,
  };
}

function petakanAnggaran(row: BarisAnggaran): Anggaran {
  return {
    id: row.id,
    category_id: row.category_id,
    periode: row.periode === "tahunan" ? "tahunan" : "bulanan",
    tanggal_mulai: row.tanggal_mulai,
    jumlah: Number(row.jumlah) || 0,
  };
}

export async function ambilKategori(): Promise<Kategori[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, nama, jenis, ikon, warna")
    .order("jenis", { ascending: true })
    .order("nama", { ascending: true });

  if (error) {
    console.error("[queries] ambilKategori:", error.message);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id as string,
    nama: row.nama as string,
    jenis: row.jenis === "pemasukan" ? "pemasukan" : "pengeluaran",
    ikon: (row.ikon as string) || "📦",
    warna: (row.warna as string) || "#64748b",
  }));
}

export async function ambilTransaksi(filter?: { tahun?: number; jenis?: Jenis }): Promise<Transaksi[]> {
  const supabase = await createClient();
  let query = supabase
    .from("transactions")
    .select("id, category_id, jenis, jumlah, tanggal, catatan, created_at")
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false });

  if (filter?.tahun) {
    query = query
      .gte("tanggal", `${filter.tahun}-01-01`)
      .lte("tanggal", `${filter.tahun}-12-31`);
  }
  if (filter?.jenis) {
    query = query.eq("jenis", filter.jenis);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[queries] ambilTransaksi:", error.message);
    return [];
  }
  return ((data ?? []) as BarisTransaksi[]).map(petakanTransaksi);
}

export async function ambilTransaksiTerbaru(limit = 5): Promise<Transaksi[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("id, category_id, jenis, jumlah, tanggal, catatan, created_at")
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[queries] ambilTransaksiTerbaru:", error.message);
    return [];
  }
  return ((data ?? []) as BarisTransaksi[]).map(petakanTransaksi);
}

export async function ambilAnggaran(): Promise<Anggaran[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("budgets")
    .select("id, category_id, periode, tanggal_mulai, jumlah")
    .order("tanggal_mulai", { ascending: false });

  if (error) {
    console.error("[queries] ambilAnggaran:", error.message);
    return [];
  }
  return ((data ?? []) as BarisAnggaran[]).map(petakanAnggaran);
}
