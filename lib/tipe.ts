export type Jenis = "pemasukan" | "pengeluaran";
export type Periode = "bulanan" | "tahunan";

export type Profil = {
  id: string;
  nama: string;
};

export type Kategori = {
  id: string;
  nama: string;
  jenis: Jenis;
  ikon: string;
  warna: string;
};

export type Transaksi = {
  id: string;
  category_id: string;
  jenis: Jenis;
  jumlah: number;
  tanggal: string; // YYYY-MM-DD
  catatan: string;
  created_at?: string;
};

export type Anggaran = {
  id: string;
  category_id: string;
  periode: Periode;
  tanggal_mulai: string; // YYYY-MM-01 (bulanan) / YYYY-01-01 (tahunan)
  jumlah: number;
};

export type Prioritas = "rendah" | "sedang" | "tinggi";
export type StatusWishlist = "wishlist" | "menabung" | "siap_dibeli" | "sudah_dibeli";

export type WishlistItem = {
  id: string;
  nama: string;
  foto_url: string;
  estimasi_harga: number;
  link_produk: string;
  prioritas: Prioritas;
  target_tanggal: string | null; // YYYY-MM-DD
  dana_terkumpul: number;
  catatan: string;
  status: StatusWishlist;
  created_at?: string;
};

export type StatusLiburan = "rencana" | "menabung" | "siap" | "selesai";

export type RencanaLiburan = {
  id: string;
  nama: string;
  destinasi: string;
  estimasi_biaya: number;
  dana_terkumpul: number;
  target_tanggal: string | null;
  status: StatusLiburan;
  catatan: string;
  created_at?: string;
};

export type TargetTabungan = {
  id: string;
  nama: string;
  target_nominal: number;
  terkumpul: number;
  target_tanggal: string | null;
  ikon: string;
  warna: string;
  catatan: string;
  created_at?: string;
};

export type HasilAksi = { ok: true; pesan?: string } | { ok: false; pesan: string };
