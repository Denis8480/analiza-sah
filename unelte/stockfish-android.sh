#!/bin/sh
# Pune binarul oficial Stockfish 19 pentru ARM64 unde îl ia APK-ul. Versiunea e fixată prin sumă.
set -eu
cd "$(dirname "$0")/.."
D=android/app/src/main/jniLibs/arm64-v8a
mkdir -p "$D"
curl -fsSL https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-android-arm64-universal.tar.gz \
  | tar xzO stockfish/stockfish-android-arm64-universal > "$D/libstockfish.so"
echo "ffd8fc2004d3d19f9fdab95d84c92709aea92e8d3af405eda0b281b23cf1daf8  $D/libstockfish.so" | shasum -a 256 -c
