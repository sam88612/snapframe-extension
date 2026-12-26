#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

python3 scripts/generate_assets.py
if command -v sips >/dev/null 2>&1; then
  sips -z 800 1280 store-assets/screenshot-1280x800.png >/dev/null
fi

rm -rf dist
mkdir -p dist/pkg

cp manifest.json studio.html studio.css dist/pkg/
cp -R src icons dist/pkg/

(cd dist/pkg && zip -qr ../snapframe-chrome-store.zip .)
rm -rf dist/pkg

echo "Built Chrome Web Store package:"
ls -lh dist/snapframe-chrome-store.zip
