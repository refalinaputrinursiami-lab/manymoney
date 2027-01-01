// Jembatan hitung keuangan: coba Rust WASM dulu, kalau belum siap
// atau gagal, pakai fallback TypeScript (hasil identik).

import { callRustClient } from "./client-wasm";
import { hitungLaporanTahunanJs, hitungRingkasanJs } from "./fallback";
import { RUST_OP } from "./wasm-abi";
import type {
  EngineHitung,
  LaporanTahunanInput,
  LaporanTahunanOutput,
  RingkasanInput,
  RingkasanOutput,
} from "./tipe";

export type HasilHitung<T> = { data: T; engine: EngineHitung };

export function hitungRingkasan(input: RingkasanInput): HasilHitung<RingkasanOutput> {
  const hasilRust = callRustClient<RingkasanOutput>(RUST_OP.RINGKASAN, input);
  if (hasilRust) return { data: hasilRust, engine: "rust" };
  return { data: hitungRingkasanJs(input), engine: "js" };
}

export function hitungLaporanTahunan(input: LaporanTahunanInput): HasilHitung<LaporanTahunanOutput> {
  const hasilRust = callRustClient<LaporanTahunanOutput>(RUST_OP.LAPORAN_TAHUNAN, input);
  if (hasilRust) return { data: hasilRust, engine: "rust" };
  return { data: hitungLaporanTahunanJs(input), engine: "js" };
}
