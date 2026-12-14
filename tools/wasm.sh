#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
if [[ -n "${WASM_LD:-}" ]]; then
  linker=("$WASM_LD")
elif command -v wasm-ld >/dev/null; then
  linker=(wasm-ld)
else
  export LC_ALL=C
  linkerPath="$(find "${RUSTUP_HOME:-$HOME/.rustup}/toolchains" -path '*/bin/rust-lld' -type f -print 2>/dev/null | head -1 || :)"
  if [[ -z "$linkerPath" ]]; then echo "Set WASM_LD to the path of wasm-ld." >&2;exit 1;fi
  linker=("$linkerPath" -flavor wasm)
fi
objects=()
for unit in src/*.cpp; do
  file="build/$(basename "$unit" .cpp).o"
  "${WASM_CXX:-clang++}" --target=wasm32-unknown-unknown -std=c++17 -ffreestanding -nostdlib -O3 -flto -fno-exceptions -fno-rtti -fno-threadsafe-statics -fvisibility=hidden -Wall -Wextra -Werror -mbulk-memory -c "$unit" -o "$file"
  objects+=("$file")
done
"${linker[@]}" --no-entry --strip-all -O3 --export-memory --initial-memory=16777216 --max-memory=16777216 "${objects[@]}" -o build/fire.wasm
echo "Built $(wc -c <build/fire.wasm | tr -d ' ') bytes of WebAssembly"
