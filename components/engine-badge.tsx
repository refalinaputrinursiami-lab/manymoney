"use client";

import type { EngineHitung } from "@/lib/rust/tipe";
import { IconSparkles } from "./icons";

export function EngineBadge({ engine }: { engine: EngineHitung }) {
  if (engine === "rust") {
    return (
      <span
        title="Perhitungan dilakukan oleh mesin Rust WebAssembly di browser kamu"
        className="chip bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/15"
      >
        <IconSparkles className="h-3 w-3" />
        Rust WASM
      </span>
    );
  }
  return (
    <span
      title="Rust WASM belum termuat — memakai fallback JavaScript dengan hasil yang sama"
      className="chip bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-300/60"
    >
      JS fallback
    </span>
  );
}
