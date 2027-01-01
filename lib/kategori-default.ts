import type { Jenis } from "./tipe";

export type KategoriDefault = {
  nama: string;
  jenis: Jenis;
  ikon: string;
  warna: string;
};

// Sama persis dengan seed di private.seed_default_categories() (SQL migration)
export const KATEGORI_DEFAULT: KategoriDefault[] = [
  { nama: "Gaji", jenis: "pemasukan", ikon: "💼", warna: "#16a34a" },
  { nama: "Bonus", jenis: "pemasukan", ikon: "🎁", warna: "#0ea5e9" },
  { nama: "Investasi", jenis: "pemasukan", ikon: "📈", warna: "#8b5cf6" },
  { nama: "Usaha", jenis: "pemasukan", ikon: "🏪", warna: "#f59e0b" },
  { nama: "Pemasukan Lain", jenis: "pemasukan", ikon: "➕", warna: "#64748b" },
  { nama: "Makan & Minum", jenis: "pengeluaran", ikon: "🍜", warna: "#ef4444" },
  { nama: "Transportasi", jenis: "pengeluaran", ikon: "🚌", warna: "#f97316" },
  { nama: "Tagihan & Utilitas", jenis: "pengeluaran", ikon: "💡", warna: "#eab308" },
  { nama: "Tempat Tinggal", jenis: "pengeluaran", ikon: "🏠", warna: "#14b8a6" },
  { nama: "Belanja", jenis: "pengeluaran", ikon: "🛍️", warna: "#ec4899" },
  { nama: "Kesehatan", jenis: "pengeluaran", ikon: "🏥", warna: "#06b6d4" },
  { nama: "Pendidikan", jenis: "pengeluaran", ikon: "🎓", warna: "#6366f1" },
  { nama: "Hiburan", jenis: "pengeluaran", ikon: "🎮", warna: "#a855f7" },
  { nama: "Cicilan & Utang", jenis: "pengeluaran", ikon: "💳", warna: "#dc2626" },
  { nama: "Tabungan & Investasi", jenis: "pengeluaran", ikon: "🏦", warna: "#059669" },
  { nama: "Pengeluaran Lain", jenis: "pengeluaran", ikon: "📦", warna: "#64748b" },
];
