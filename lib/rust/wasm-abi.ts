// ABI komunikasi TypeScript <-> Rust WebAssembly (JSON in/out).

export type RustExports = {
  memory: WebAssembly.Memory;
  mm_alloc: (size: number) => number;
  mm_dealloc: (ptr: number, size: number) => void;
  mm_call: (op: number, ptr: number, len: number) => bigint;
};

export const RUST_OP = {
  RINGKASAN: 1,
  LAPORAN_TAHUNAN: 2,
  PING: 99,
} as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function invokeRust(exports: RustExports, op: number, payload: unknown): unknown {
  const inputBytes = encoder.encode(JSON.stringify(payload));
  const inPtr = exports.mm_alloc(inputBytes.length);
  if (!inPtr) throw new Error("Rust WASM: gagal alokasi input");

  new Uint8Array(exports.memory.buffer, inPtr, inputBytes.length).set(inputBytes);

  let packed: bigint;
  try {
    packed = exports.mm_call(op, inPtr, inputBytes.length);
  } finally {
    exports.mm_dealloc(inPtr, inputBytes.length);
  }

  const packedU = BigInt.asUintN(64, packed);
  const outPtr = Number(packedU >> BigInt(32));
  const outLen = Number(packedU & BigInt(0xffffffff));
  if (!outPtr || !outLen) throw new Error("Rust WASM: output kosong");

  let outBytes: Uint8Array;
  try {
    outBytes = new Uint8Array(exports.memory.buffer, outPtr, outLen).slice();
  } finally {
    exports.mm_dealloc(outPtr, outLen);
  }

  const parsed = JSON.parse(decoder.decode(outBytes));
  if (parsed && typeof parsed === "object" && "__rust_error" in parsed) {
    throw new Error(`Rust WASM: ${String((parsed as { __rust_error: unknown }).__rust_error)}`);
  }
  return parsed;
}
