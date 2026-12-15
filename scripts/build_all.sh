#!/usr/bin/env bash
# 4ページ分のデータを生成し、site/ にHTMLを組み立てる。
# 事前に scripts/fetch_naturalearth.sh で地図データを取得しておくこと。
set -euo pipefail
cd "$(dirname "$0")/.."
for p in china france colonial japan; do
  echo "== $p"
  python3 "$p/build.py"
done
python3 scripts/assemble.py
