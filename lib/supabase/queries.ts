import { createClient } from "./server";
import type {
  Anggaran,
  Jenis,
  Kategori,
  Prioritas,
  RencanaLiburan,
  StatusLiburan,
  StatusWishlist,
  TargetTabungan,
  Transaksi,
  WishlistItem,
} from "@/lib/tipe";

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

type BarisWishlist = {
  id: string;
  nama: string;
  foto_url: string | null;
  estimasi_harga: number | string;
  link_produk: string | null;
  prioritas: string | null;
  target_tanggal: string | null;
  dana_terkumpul: number | string;
  catatan: string | null;
  status: string | null;
  created_at?: string;
};

type BarisLiburan = {
  id: string;
  nama: string;
  destinasi: string | null;
  estimasi_biaya: number | string;
  dana_terkumpul: number | string;
  target_tanggal: string | null;
  status: string | null;
  catatan: string | null;
  created_at?: string;
};

type BarisTarget = {
  id: string;
  nama: string;
  target_nominal: number | string;
  terkumpul: number | string;
  target_tanggal: string | null;
  ikon: string | null;
  warna: string | null;
  catatan: string | null;
  created_at?: string;
};

const PRIORITAS_VALID: Prioritas[] = ["rendah", "sedang", "tinggi"];
const STATUS_WISHLIST_VALID: StatusWishlist[] = [
  "wishlist",
  "menabung",
  "siap_dibeli",
  "sudah_dibeli",
];
const STATUS_LIBURAN_VALID: StatusLiburan[] = ["rencana", "menabung", "siap", "selesai"];

export async function ambilWishlist(): Promise<WishlistItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlist")
    .select(
      "id, nama, foto_url, estimasi_harga, link_produk, prioritas, target_tanggal, dana_terkumpul, catatan, status, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[queries] ambilWishlist:", error.message);
    return [];
  }

  return ((data ?? []) as BarisWishlist[]).map((row) => ({
    id: row.id,
    nama: row.nama,
    foto_url: row.foto_url ?? "",
    estimasi_harga: Number(row.estimasi_harga) || 0,
    link_produk: row.link_produk ?? "",
    prioritas: PRIORITAS_VALID.includes(row.prioritas as Prioritas)
      ? (row.prioritas as Prioritas)
      : "sedang",
    target_tanggal: row.target_tanggal,
    dana_terkumpul: Number(row.dana_terkumpul) || 0,
    catatan: row.catatan ?? "",
    status: STATUS_WISHLIST_VALID.includes(row.status as StatusWishlist)
      ? (row.status as StatusWishlist)
      : "wishlist",
    created_at: row.created_at,
  }));
}

export async function ambilLiburan(): Promise<RencanaLiburan[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vacation_plans")
    .select(
      "id, nama, destinasi, estimasi_biaya, dana_terkumpul, target_tanggal, status, catatan, created_at"
    )
    .order("target_tanggal", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[queries] ambilLiburan:", error.message);
    return [];
  }

  return ((data ?? []) as BarisLiburan[]).map((row) => ({
    id: row.id,
    nama: row.nama,
    destinasi: row.destinasi ?? "",
    estimasi_biaya: Number(row.estimasi_biaya) || 0,
    dana_terkumpul: Number(row.dana_terkumpul) || 0,
    target_tanggal: row.target_tanggal,
    status: STATUS_LIBURAN_VALID.includes(row.status as StatusLiburan)
      ? (row.status as StatusLiburan)
      : "rencana",
    catatan: row.catatan ?? "",
    created_at: row.created_at,
  }));
}

export async function ambilTarget(): Promise<TargetTabungan[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .select(
      "id, nama, target_nominal, terkumpul, target_tanggal, ikon, warna, catatan, created_at"
    )
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[queries] ambilTarget:", error.message);
    return [];
  }

  return ((data ?? []) as BarisTarget[]).map((row) => ({
    id: row.id,
    nama: row.nama,
    target_nominal: Number(row.target_nominal) || 0,
    terkumpul: Number(row.terkumpul) || 0,
    target_tanggal: row.target_tanggal,
    ikon: row.ikon || "🎯",
    warna: row.warna || "#0d9488",
    catatan: row.catatan ?? "",
    created_at: row.created_at,
  }));
}
