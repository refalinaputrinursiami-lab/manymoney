"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconAlert, IconCheck } from "./icons";

export type Notif = { tipe: "sukses" | "error"; teks: string } | null;

/** Notifikasi ringan di bawah layar (di atas bottom nav). */
export function Toast({ notif }: { notif: Notif }) {
  if (!notif) return null;
  const sukses = notif.tipe === "sukses";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8 print:hidden"
    >
      <div
        className={`animasi-naik flex max-w-md items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${
          sukses ? "bg-teal-700 shadow-teal-900/20" : "bg-rose-600 shadow-rose-900/20"
        }`}
      >
        {sukses ? (
          <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>{notif.teks}</span>
      </div>
    </div>
  );
}

/** State + timer notifikasi otomatis hilang setelah 3,5 detik. */
export function useNotif() {
  const [notif, setNotif] = useState<Notif>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const tampilkan = useCallback((tipe: "sukses" | "error", teks: string) => {
    setNotif({ tipe, teks });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotif(null), 3500);
  }, []);

  return { notif, tampilkan };
}
