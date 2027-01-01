import type { Metadata } from "next";
import { ambilAnggaran, ambilKategori, ambilTransaksi } from "@/lib/supabase/queries";
import { KategoriKlien } from "./kategori-klien";

export const metadata: Metadata = {
  title: "Kategori",
  description: "Kelola kategori pemasukan dan pengeluaran sesuai kebutuhanmu.",
};

type Props = {
  searchParams: Promise<{ tambah?: string }>;
};

export default async function KategoriPage({ searchParams }: Props) {
  const sp = await searchParams;
  const [kategori, transaksi, anggaran] = await Promise.all([
    ambilKategori(),
    ambilTransaksi(),
    ambilAnggaran(),
  ]);

  return (
    <KategoriKlien
      kategori={kategori}
      transaksi={transaksi}
      anggaran={anggaran}
      bukaTambah={sp.tambah === "1"}
    />
  );
}
