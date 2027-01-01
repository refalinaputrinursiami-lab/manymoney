"use client";

import { useEffect, useState } from "react";
import { isRustReady, mulaiMuatRust, subscribeRustReady } from "./client-wasm";

/** true kalau modul Rust WASM sudah selesai dimuat di browser. */
export function useRustSiap(): boolean {
  const [siap, setSiap] = useState(false);

  useEffect(() => {
    const perbarui = () => setSiap(isRustReady());
    mulaiMuatRust();
    perbarui();
    return subscribeRustReady(perbarui);
  }, []);

  return siap;
}
