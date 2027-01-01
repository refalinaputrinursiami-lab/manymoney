import type { ComponentType, SVGProps } from "react";
import {
  IconDashboard,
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
  { href: "/anggaran", label: "Anggaran", ikon: IconTarget },
  { href: "/laporan", label: "Laporan", ikon: IconPie },
  { href: "/kategori", label: "Kategori", ikon: IconTags },
  { href: "/pengaturan", label: "Pengaturan", ikon: IconSettings },
];

export const MENU_BAWAH: ItemNav[] = MENU_NAV.slice(0, 5);
