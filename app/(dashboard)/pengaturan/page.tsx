import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/supabase/server";
import { pastikanProfil } from "@/lib/supabase/ensure";
import { ambilAnggaran, ambilKategori, ambilTransaksi } from "@/lib/supabase/queries";
import { PengaturanKlien } from "./pengaturan-klien";

export const metadata: Metadata = {
  title: "Pengaturan",
  description: "Kelola profil, password, dan preferensi akun Manymoney.",
};

export default async function PengaturanPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");

  const profil = await pastikanProfil(user);
  const [transaksi, kategori, anggaran] = await Promise.all([
    ambilTransaksi(),
    ambilKategori(),
    ambilAnggaran(),
  ]);

  return (
    <PengaturanKlien
      profil={profil}
      email={user.email}
      statistik={{
        transaksi: transaksi.length,
        kategori: kategori.length,
        anggaran: anggaran.length,
      }}
    />
  );
}
