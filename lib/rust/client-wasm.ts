// Loader Rust WASM untuk browser (client components).
// File WASM ada di /public/wasm/manymoney-core.wasm.
// Selama WASM belum siap / gagal dimuat, pemanggil memakai fallback JS
// yang hasilnya identik.

import { invokeRust, type RustExports } from "./wasm-abi";

let exportsCache: RustExports | null = null;
let ready = false;
let started = false;
let gagal = false;
const listeners = new Set<() => void>();

function beritahu() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // abaikan listener yang error
    }
  });
}

export function mulaiMuatRust(): void {
  if (started || typeof window === "undefined" || gagal) return;
  started = true;

  fetch("/wasm/manymoney-core.wasm")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buffer) => WebAssembly.instantiate(buffer, {}))
    .then(({ instance }) => {
      exportsCache = instance.exports as unknown as RustExports;
      ready = true;
      beritahu();
    })
    .catch((err) => {
      gagal = true;
      console.warn("[rust-wasm] WASM tidak aktif, memakai fallback JS:", err);
      beritahu();
    });
}

if (typeof window !== "undefined") {
  mulaiMuatRust();
}

export function isRustReady(): boolean {
  return ready && exportsCache !== null;
}

export function isRustGagal(): boolean {
  return gagal;
}

export function subscribeRustReady(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function callRustClient<T = unknown>(op: number, payload: unknown): T | null {
  if (!ready || !exportsCache) return null;
  try {
    return invokeRust(exportsCache, op, payload) as T;
  } catch (err) {
    console.error("[rust-wasm] gagal, pakai fallback JS:", err);
    return null;
  }
}
