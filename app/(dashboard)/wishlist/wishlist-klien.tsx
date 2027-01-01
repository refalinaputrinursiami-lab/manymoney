"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { RencanaLiburan, TargetTabungan, WishlistItem } from "@/lib/tipe";
import { TargetTabunganSection } from "@/components/target-tabungan";
import { IconHeart, IconPlane, IconTarget } from "@/components/icons";
import { BarangTab } from "./barang-tab";
import { LiburanTab } from "./liburan-tab";

type Tab = "barang" | "liburan" | "target";

type Props = {
  userId: string;
  awal: WishlistItem[];
  liburan: RencanaLiburan[];
  target: TargetTabungan[];
  tabAwal: Tab;
};

const DAFTAR_TAB: { nilai: Tab; label: string; ikon: typeof IconHeart }[] = [
  { nilai: "barang", label: "Wishlist Barang", ikon: IconHeart },
  { nilai: "liburan", label: "Rencana Liburan", ikon: IconPlane },
  { nilai: "target", label: "Target Tabungan", ikon: IconTarget },
];

export function WishlistKlien({ userId, awal, liburan, target, tabAwal }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(tabAwal);
  const [tabSebelumnya, setTabSebelumnya] = useState<Tab>(tabAwal);

  // Sinkronkan ketika tabAwal berubah dari navigasi server (mis. tautan dari dashboard).
  if (tabSebelumnya !== tabAwal) {
    setTabSebelumnya(tabAwal);
    setTab(tabAwal);
  }

  function gantiTab(baru: Tab) {
    setTab(baru);
    router.replace(`/wishlist?tab=${baru}`, { scroll: false });
  }

  const jumlah: Record<Tab, number> = {
    barang: awal.length,
    liburan: liburan.length,
    target: target.length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Wishlist & Rencana
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Wujudkan barang impian, rencana liburan, dan target tabunganmu dengan garis finish yang
          jelas.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
        {DAFTAR_TAB.map((t) => {
          const aktif = tab === t.nilai;
          const Ikon = t.ikon;
          return (
            <button
              key={t.nilai}
              type="button"
              onClick={() => gantiTab(t.nilai)}
              aria-pressed={aktif}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                aktif
                  ? "bg-teal-600 text-white shadow-sm shadow-teal-600/20"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <Ikon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.label.split(" ")[0]}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  aktif ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {jumlah[t.nilai]}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "barang" && <BarangTab userId={userId} wishlist={awal} />}
      {tab === "liburan" && <LiburanTab liburan={liburan} />}
      {tab === "target" && <TargetTabunganSection goals={target} />}
    </div>
  );
}
