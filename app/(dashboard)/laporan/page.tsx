import type { Metadata } from "next";
import { ambilAnggaran, ambilKategori, ambilTransaksi } from "@/lib/supabase/queries";
import { bagianTanggal, tanggalHariIniWIB } from "@/lib/format";
import { LaporanKlien } from "./laporan-klien";

export const metadata: Metadata = {
  title: "Laporan",
  description: "Laporan keuangan bulanan dan tahunan lengkap dengan grafik dan ekspor CSV.",
};

type Props = {
  searchParams: Promise<{ tahun?: string; bulan?: string; mode?: string }>;
};

function angkaDalam(nilai: string | undefined, min: number, maks: number): number | null {
  if (!nilai) return null;
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < min || n > maks) return null;
  return n;
}

export default async function LaporanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const hariIni = bagianTanggal(tanggalHariIniWIB());
  const tahun = angkaDalam(sp.tahun, 2000, 2100) ?? hariIni.tahun;
  const bulan = angkaDalam(sp.bulan, 1, 12) ?? hariIni.bulan;
  const mode = sp.mode === "tahunan" ? "tahunan" : "bulanan";

  const [kategori, transaksi, anggaran] = await Promise.all([
    ambilKategori(),
    ambilTransaksi({ tahun }),
    ambilAnggaran(),
  ]);

  return (
    <LaporanKlien
      kategori={kategori}
      transaksi={transaksi}
      anggaran={anggaran}
      tahun={tahun}
      bulan={bulan}
      mode={mode}
      tahunIni={hariIni.tahun}
    />
  );
}
