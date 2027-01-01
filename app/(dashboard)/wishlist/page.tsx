import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/supabase/server";
import { ambilLiburan, ambilTarget, ambilWishlist } from "@/lib/supabase/queries";
import { WishlistKlien } from "./wishlist-klien";

export const metadata: Metadata = {
  title: "Wishlist & Target",
  description:
    "Catat barang impian, rencana liburan, dan target tabungan dengan garis finish yang bisa diatur.",
};

type Props = {
  searchParams: Promise<{ tab?: string }>;
};

export default async function WishlistPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await getAuthUser();
  if (!user) redirect("/login");

  const [wishlist, liburan, target] = await Promise.all([
    ambilWishlist(),
    ambilLiburan(),
    ambilTarget(),
  ]);

  const tabAwal =
    sp.tab === "liburan" || sp.tab === "target" || sp.tab === "barang" ? sp.tab : "barang";

  return (
    <WishlistKlien
      userId={user.id}
      awal={wishlist}
      liburan={liburan}
      target={target}
      tabAwal={tabAwal}
    />
  );
}
