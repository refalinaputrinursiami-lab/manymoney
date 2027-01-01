#!/usr/bin/env bash
# Build core Rust (WebAssembly) untuk Manymoney.
# Jalankan dari mana saja: bash rust/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CRATE="$ROOT/rust/manymoney-core"
OUT_DIR="$ROOT/public/wasm"
OUT_WASM="$OUT_DIR/manymoney-core.wasm"

build_wasm() {
  # 1) Toolchain sistem yang sudah punya target wasm32-unknown-unknown
  if [ -x /usr/bin/cargo ] && [ -d /usr/lib/rustlib/wasm32-unknown-unknown ]; then
    (cd "$CRATE" && /usr/bin/cargo build --release --target wasm32-unknown-unknown)
    return 0
  fi
  # 2) rustup (cargo di PATH)
  if command -v cargo >/dev/null 2>&1; then
    if command -v rustup >/dev/null 2>&1 \
      && ! rustup target list --installed 2>/dev/null | grep -q '^wasm32-unknown-unknown$'; then
      rustup target add wasm32-unknown-unknown >/dev/null 2>&1 || true
    fi
    if (cd "$CRATE" && cargo build --release --target wasm32-unknown-unknown); then
      return 0
    fi
  fi
  return 1
}

if build_wasm; then
  mkdir -p "$OUT_DIR"
  cp "$CRATE/target/wasm32-unknown-unknown/release/manymoney_core.wasm" "$OUT_WASM"
  echo "OK: $OUT_WASM ($(wc -c < "$OUT_WASM") bytes)"
elif [ -f "$OUT_WASM" ]; then
  echo "cargo / target wasm32-unknown-unknown tidak tersedia — memakai $OUT_WASM yang sudah ada"
else
  echo "ERROR: cargo + target wasm32-unknown-unknown tidak tersedia dan $OUT_WASM belum ada" >&2
  exit 1
fi
