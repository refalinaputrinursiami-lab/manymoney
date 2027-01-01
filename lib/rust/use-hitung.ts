"use client";

import { useMemo } from "react";
import { callRustClient } from "./client-wasm";
import { hitungLaporanTahunanJs, hitungRingkasanJs } from "./fallback";
import type {
  EngineHitung,
  LaporanTahunanInput,
  LaporanTahunanOutput,
  RingkasanInput,
  RingkasanOutput,
} from "./tipe";
import { useRustSiap } from "./use-rust";
import { RUST_OP } from "./wasm-abi";

export type HasilHitung<T> = { data: T; engine: EngineHitung };

// Hook hitung: tunggu WASM siap, hitung pakai Rust; kalau belum/gagal pakai fallback JS.
// `input` harus stabil (useMemo) supaya tidak menghitung ulang tiap render.

export function useRingkasan(input: RingkasanInput): HasilHitung<RingkasanOutput> {
  const siap = useRustSiap();
  return useMemo<HasilHitung<RingkasanOutput>>(() => {
    if (siap) {
      const hasil = callRustClient<RingkasanOutput>(RUST_OP.RINGKASAN, input);
      if (hasil) return { data: hasil, engine: "rust" };
    }
    return { data: hitungRingkasanJs(input), engine: "js" };
  }, [input, siap]);
}

export function useLaporanTahunan(input: LaporanTahunanInput): HasilHitung<LaporanTahunanOutput> {
  const siap = useRustSiap();
  return useMemo<HasilHitung<LaporanTahunanOutput>>(() => {
    if (siap) {
      const hasil = callRustClient<LaporanTahunanOutput>(RUST_OP.LAPORAN_TAHUNAN, input);
      if (hasil) return { data: hasil, engine: "rust" };
    }
    return { data: hitungLaporanTahunanJs(input), engine: "js" };
  }, [input, siap]);
}
