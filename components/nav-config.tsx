import type { ComponentType, SVGProps } from "react";
import {
  IconCamera,
  IconDashboard,
  IconHeart,
  IconPie,
  IconSettings,
  IconTags,
  IconTarget,
  IconTransaksi,
} from "./icons";

export type ItemNav = {
  href: string;
  label: string;
  ikon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const MENU_NAV: ItemNav[] = [
  { href: "/dashboard", label: "Dashboard", ikon: IconDashboard },
  { href: "/transaksi", label: "Transaksi", ikon: IconTransaksi },
  { href: "/scan-struk", label: "Scan Struk", ikon: IconCamera },
  { href: "/anggaran", label: "Anggaran", ikon: IconTarget },
  { href: "/wishlist", label: "Wishlist", ikon: IconHeart },
  { href: "/laporan", label: "Laporan", ikon: IconPie },
  { href: "/kategori", label: "Kategori", ikon: IconTags },
  { href: "/pengaturan", label: "Pengaturan", ikon: IconSettings },
];

export const MENU_BAWAH: ItemNav[] = [
  MENU_NAV[0],
  MENU_NAV[1],
  MENU_NAV[4],
  MENU_NAV[3],
  MENU_NAV[5],
];
