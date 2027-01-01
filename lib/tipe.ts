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

export type HasilAksi = { ok: true; pesan?: string } | { ok: false; pesan: string };
