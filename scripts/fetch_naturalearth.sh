#!/usr/bin/env bash
# Natural Earth(パブリックドメイン)のうち、このリポジトリで使うファイルだけを取得する。
# 取得先: data/naturalearth/geojson/  (容量が大きいので .gitignore で除外している)
set -euo pipefail
cd "$(dirname "$0")/.."
DEST=data/naturalearth
if [ ! -d "$DEST/.git" ]; then
  git clone --depth 1 --filter=blob:none --sparse https://github.com/nvkelso/natural-earth-vector.git "$DEST"
fi
cd "$DEST"
git sparse-checkout set --no-cone \
  /geojson/ne_50m_land.geojson \
  /geojson/ne_50m_lakes.geojson \
  /geojson/ne_50m_rivers_lake_centerlines.geojson \
  /geojson/ne_50m_admin_0_countries.geojson \
  /geojson/ne_10m_land.geojson \
  /geojson/ne_10m_admin_0_countries.geojson \
  /geojson/ne_10m_admin_1_states_provinces.geojson
ls -la geojson
