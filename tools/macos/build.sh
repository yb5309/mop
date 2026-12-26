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
# A prior web release can leave the entire web tree in Go's embed directory.
if [ -n "$(find binary_dist/mop -type f ! -name embedded ! -name .DS_Store -print -quit)" ]; then
  echo "请先移走 binary_dist/mop 中上一次网页构建的资源，避免嵌入桌面引擎。" >&2
  exit 1
fi
for arch in arm64 amd64; do
  GOARCH="$arch" GOAMD64=v1 GOARM64=v8.0 CGO_ENABLED=0 go build -tags with_db -trimpath \
    -ldflags '-s -w -X main.Version=desktop-mac-1.1' -o "$work/Engine-$arch" ./sim/web
  target="$arch"
  if [ "$arch" = amd64 ]; then target=x86_64; fi
  swiftc -swift-version 6 -O -target "$target-apple-macosx14.0" tools/macos/main.swift -o "$work/WoWSims-$arch"
done
for file in Engine WoWSims; do
  lipo -create "$work/$file-arm64" "$work/$file-amd64" -output "$work/$file"
done
node_modules/.bin/vite build --mode desktop --outDir "$work/desktop-www" --emptyOutDir
python3 tools/macos/package.py
app="$work/desktop/WoWSims.app"
for n in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=''
    if [ "$scale" = 2 ]; then suffix='@2x'; fi
    sips -Z "$((n*scale))" assets/favicon_io/android-chrome-512x512.png --out "$work/AppIcon.iconset/icon_${n}x${n}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$work/AppIcon.iconset" -o "$app/Contents/Resources/AppIcon.icns"
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app/Contents/MacOS/Engine"
codesign --force --sign - "$app"
codesign --verify --strict --deep "$app"
echo "$app"
