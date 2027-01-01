"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { IconLogout } from "./icons";

export function TombolKeluar({
  className = "",
  denganLabel = false,
}: {
  className?: string;
  denganLabel?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function keluar() {
    setLoading(true);
    try {
      await createClient().auth.signOut();
    } catch {
      // tetap arahkan ke halaman login
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={keluar}
      disabled={loading}
      title="Keluar dari akun"
      aria-label="Keluar"
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 ${className}`}
    >
      <IconLogout className="h-4 w-4" />
      {denganLabel && <span>{loading ? "Keluar..." : "Keluar"}</span>}
    </button>
  );
}
