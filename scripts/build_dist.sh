#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

python3 scripts/generate_assets.py

rm -rf dist
mkdir -p dist/pkg

cp manifest.json studio.html studio.css dist/pkg/
cp -R src icons dist/pkg/

(cd dist/pkg && zip -qr ../snapframe-chrome-store.zip .)
rm -rf dist/pkg

echo "Built Chrome Web Store package:"
ls -lh dist/snapframe-chrome-store.zip
