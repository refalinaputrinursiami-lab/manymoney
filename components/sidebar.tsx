"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { MENU_NAV } from "./nav-config";
import { TombolKeluar } from "./tombol-keluar";

export function Sidebar({ nama, email }: { nama: string; email: string }) {
  const pathname = usePathname();
  const inisial = (nama || email || "U").trim().charAt(0).toUpperCase();

  return (
    <aside className="tanpa-cetak fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200/80 bg-white/90 backdrop-blur-xl lg:flex">
      <div className="flex h-16 items-center px-5">
        <Logo href="/dashboard" />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Menu
        </p>
        <ul className="space-y-1">
          {MENU_NAV.map((item) => {
            const aktif = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Ikon = item.ikon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    aktif
                      ? "bg-teal-50 text-teal-700 shadow-sm shadow-teal-900/5"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }`}
                >
                  <Ikon className={`h-[18px] w-[18px] ${aktif ? "text-teal-600" : "text-slate-400"}`} />
                  {item.label}
                  {aktif && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-teal-500" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/80 p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
            {inisial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-800">{nama}</p>
            <p className="truncate text-[11px] text-slate-400">{email}</p>
          </div>
          <TombolKeluar className="h-8 w-8 shrink-0" />
        </div>
      </div>
    </aside>
  );
}
