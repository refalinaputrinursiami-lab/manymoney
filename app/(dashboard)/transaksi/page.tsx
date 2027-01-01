import type { Metadata } from "next";
import { ambilKategori, ambilTransaksi } from "@/lib/supabase/queries";
import { tanggalHariIniWIB } from "@/lib/format";
import { TransaksiKlien } from "./transaksi-klien";

export const metadata: Metadata = {
  title: "Transaksi",
  description: "Catat, filter, dan kelola pemasukan serta pengeluaranmu.",
};

type Props = {
  searchParams: Promise<{ tambah?: string }>;
};

export default async function TransaksiPage({ searchParams }: Props) {
  const sp = await searchParams;
  const [kategori, transaksi] = await Promise.all([ambilKategori(), ambilTransaksi()]);

  return (
    <TransaksiKlien
      kategori={kategori}
      transaksi={transaksi}
      bukaTambah={sp.tambah === "1"}
      hariIni={tanggalHariIniWIB()}
    />
  );
}
