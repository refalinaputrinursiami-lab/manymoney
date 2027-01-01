"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MENU_BAWAH } from "./nav-config";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="tanpa-cetak fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MENU_BAWAH.map((item) => {
          const aktif = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Ikon = item.ikon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                  aktif ? "text-teal-700" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    aktif ? "bg-teal-50" : ""
                  }`}
                >
                  <Ikon className="h-[18px] w-[18px]" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
