import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/supabase/server";
import { ambilKategori } from "@/lib/supabase/queries";
import { tanggalHariIniWIB } from "@/lib/format";
import { ScanStrukKlien } from "./scan-struk-klien";

export const metadata: Metadata = {
  title: "Scan Struk",
  description:
    "Foto struk belanja, biarkan item dan kategorinya terbaca otomatis, lalu simpan sebagai pengeluaran.",
};

export default async function ScanStrukPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");

  const kategori = await ambilKategori();

  return <ScanStrukKlien kategori={kategori} hariIni={tanggalHariIniWIB()} />;
}
