import type { Jenis, Periode } from "@/lib/tipe";

export type TransaksiHitung = {
  tanggal: string;
  jenis: Jenis;
  jumlah: number;
  kategori_id: string;
};

export type AnggaranHitung = {
  kategori_id: string;
  periode: Periode;
  tanggal_mulai: string;
  jumlah: number;
};

export type RingkasanInput = {
  transaksi: TransaksiHitung[];
  anggaran: AnggaranHitung[];
  tahun: number;
  bulan: number;
};

export type BulanTotal = {
  bulan: number;
  pemasukan: number;
  pengeluaran: number;
  selisih: number;
};

export type KategoriTotal = {
  kategori_id: string;
  jenis: Jenis;
  total: number;
};

export type AnggaranHasil = {
  kategori_id: string;
  periode: Periode;
  tanggal_mulai: string;
  anggaran: number;
  terpakai: number;
  sisa: number;
  persen: number;
};

export type RingkasanOutput = {
  total_pemasukan: number;
  total_pengeluaran: number;
  selisih: number;
  per_bulan: BulanTotal[];
  per_kategori: KategoriTotal[];
  anggaran: AnggaranHasil[];
};

export type LaporanTahunanInput = {
  transaksi: TransaksiHitung[];
  tahun: number;
};

export type LaporanTahunanOutput = {
  tahun: number;
  total_pemasukan: number;
  total_pengeluaran: number;
  selisih: number;
  rata_pengeluaran_bulanan: number;
  per_bulan: BulanTotal[];
  per_kategori: KategoriTotal[];
};

export type EngineHitung = "rust" | "js";
