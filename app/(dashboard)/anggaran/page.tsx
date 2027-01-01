import type { Metadata } from "next";
import { ambilAnggaran, ambilKategori, ambilTransaksi } from "@/lib/supabase/queries";
import { bagianTanggal, tanggalHariIniWIB } from "@/lib/format";
import { AnggaranKlien } from "./anggaran-klien";

export const metadata: Metadata = {
  title: "Anggaran",
  description: "Atur anggaran pengeluaran bulanan dan tahunan per kategori.",
};

type Props = {
  searchParams: Promise<{ tahun?: string; bulan?: string; tambah?: string }>;
};

function angkaDalam(nilai: string | undefined, min: number, maks: number): number | null {
  if (!nilai) return null;
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < min || n > maks) return null;
  return n;
}

export default async function AnggaranPage({ searchParams }: Props) {
  const sp = await searchParams;
  const hariIni = bagianTanggal(tanggalHariIniWIB());
  const tahun = angkaDalam(sp.tahun, 2000, 2100) ?? hariIni.tahun;
  const bulan = angkaDalam(sp.bulan, 1, 12) ?? hariIni.bulan;

  const [kategori, transaksi, anggaran] = await Promise.all([
    ambilKategori(),
    ambilTransaksi(),
    ambilAnggaran(),
  ]);

  return (
    <AnggaranKlien
      kategori={kategori}
      transaksi={transaksi}
      anggaran={anggaran}
      tahun={tahun}
      bulan={bulan}
      tahunIni={hariIni.tahun}
      bukaTambah={sp.tambah === "1"}
    />
  );
}
