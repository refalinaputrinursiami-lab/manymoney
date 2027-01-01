"use client";

import { useEffect, type ReactNode } from "react";
import { IconX } from "./icons";

export function Modal({
  buka,
  tutup,
  judul,
  subjudul,
  children,
  lebar = "max-w-md",
}: {
  buka: boolean;
  tutup: () => void;
  judul: string;
  subjudul?: string;
  children: ReactNode;
  lebar?: string;
}) {
  useEffect(() => {
    if (!buka) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
    };
    document.addEventListener("keydown", onKey);
    const overflowSebelum = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflowSebelum;
    };
  }, [buka, tutup]);

  if (!buka) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={judul}
    >
      <button
        type="button"
        aria-label="Tutup dialog"
        onClick={tutup}
        className="absolute inset-0 cursor-default bg-slate-900/45 backdrop-blur-[2px]"
      />
      <div
        className={`animasi-naik relative z-10 max-h-[92dvh] w-full ${lebar} overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl shadow-slate-900/20 sm:rounded-3xl sm:p-6`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{judul}</h2>
            {subjudul && <p className="mt-0.5 text-sm text-slate-500">{subjudul}</p>}
          </div>
          <button
            type="button"
            onClick={tutup}
            aria-label="Tutup"
            className="-mr-1 -mt-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
