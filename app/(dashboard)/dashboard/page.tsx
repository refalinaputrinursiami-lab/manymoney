import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/supabase/server";
import { pastikanProfil } from "@/lib/supabase/ensure";
import {
  ambilAnggaran,
  ambilKategori,
  ambilLiburan,
  ambilTarget,
  ambilTransaksi,
  ambilTransaksiTerbaru,
  ambilWishlist,
} from "@/lib/supabase/queries";
import { bagianTanggal, tanggalHariIniWIB } from "@/lib/format";
import { DashboardKlien } from "./dashboard-klien";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Ringkasan keuangan bulanan dan tahunan kamu di Manymoney.",
};

type Props = {
  searchParams: Promise<{ tahun?: string; bulan?: string }>;
};

function angkaDalam(nilai: string | undefined, min: number, maks: number): number | null {
  if (!nilai) return null;
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < min || n > maks) return null;
  return n;
}

function sapaanWIB(): string {
  const jam = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export default async function DashboardPage({ searchParams }: Props) {
  const sp = await searchParams;
  const hariIni = bagianTanggal(tanggalHariIniWIB());
  const tahun = angkaDalam(sp.tahun, 2000, 2100) ?? hariIni.tahun;
  const bulan = angkaDalam(sp.bulan, 1, 12) ?? hariIni.bulan;

  const user = await getAuthUser();
  if (!user) redirect("/login");
  const profil = await pastikanProfil(user);

  const [kategori, transaksi, anggaran, terbaru, wishlist, liburan, target] = await Promise.all([
    ambilKategori(),
    ambilTransaksi({ tahun }),
    ambilAnggaran(),
    ambilTransaksiTerbaru(5),
    ambilWishlist(),
    ambilLiburan(),
    ambilTarget(),
  ]);

  return (
    <DashboardKlien
      nama={profil.nama}
      sapaan={sapaanWIB()}
      tahun={tahun}
      bulan={bulan}
      tahunIni={hariIni.tahun}
      kategori={kategori}
      transaksi={transaksi}
      anggaran={anggaran}
      terbaru={terbaru}
      wishlist={wishlist}
      liburan={liburan}
      target={target}
    />
  );
}
