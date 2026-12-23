#!/bin/bash
# Run from repo root after a normal frontend build. See tools/macos/README.md.
set -euo pipefail
work="$PWD/tmp/mac"
mkdir -p "$work"/{AppIcon.iconset,blp,icons}
export CLANG_MODULE_CACHE_PATH="$work/clangcache"
if [ ! -e "$work/icons/classicon_warrior.jpg" ]; then
  if [ ! -s "$work/list.csv" ]; then
    curl -fsSL https://github.com/wowdev/wow-listfile/releases/latest/download/community-listfile.csv -o "$work/list.csv"
  fi
  go run tools/macos/icons.go
  "${PY:-python3}" tools/macos/convert.py
fi
if [ ! -f "$work/node_modules/@fortawesome/fontawesome-free/css/all.min.css" ]; then
  npm install --prefix "$work" --ignore-scripts --no-fund --no-audit @fortawesome/fontawesome-free@6.0.0
fi
make binary_dist/dist.go
go build -tags with_db -trimpath -ldflags '-s -w -X main.Version=macOS-arm64' -o "$work/Engine" ./sim/web
swiftc -swift-version 6 -O -target arm64-apple-macosx14.0 tools/macos/main.swift -o "$work/WoWSims"
node_modules/.bin/vite build --outDir "$work/www" --emptyOutDir
python3 tools/macos/package.py
for n in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=''
    if [ "$scale" = 2 ]; then suffix='@2x'; fi
    sips -Z "$((n*scale))" assets/favicon_io/android-chrome-512x512.png --out "$work/AppIcon.iconset/icon_${n}x${n}${suffix}.png" >/dev/null
  done
done
app="$work/WoWSims.app"
iconutil -c icns "$work/AppIcon.iconset" -o "$app/Contents/Resources/AppIcon.icns"
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app/Contents/MacOS/Engine"
codesign --force --sign - "$app"
codesign --verify --strict --deep "$app"
echo "$app"
