#!/bin/bash
# Run from the repository root after tools/macos/build.sh.
set -euo pipefail
base=tmp/mac/WoWSims.app/Contents
work="$PWD/tmp/mac-mini"
mkdir -p "$work"
stage=$(mktemp -d "$work/package.XXXXXXXX")
app="$stage/WoWSims.app"
bin="$app/Contents/MacOS"
mkdir -p "$bin"
cp "$base/Info.plist" "$app/Contents/"
ditto "$base/Resources" "$app/Contents/Resources"
export CLANG_MODULE_CACHE_PATH="$PWD/tmp/mac/clangcache"
GOARCH=arm64 GOARM64=v8.0,lse go build -tags with_db -trimpath \
    -ldflags '-s -w -X main.Version=mac-mini-M4' -o "$bin/Engine" ./sim/web
swiftc -swift-version 6 -O -D MAC_MINI_M4 -target arm64-apple-macosx14.0 tools/macos/main.swift -o "$bin/WoWSims"
codesign --force --sign - "$bin/Engine"
codesign --force --sign - "$app"
codesign --verify --strict --deep "$app"
ditto -c -k --keepParent "$app" "$stage/WoWSims-Mac-mini-M4-16GB.zip"
mv "$stage/WoWSims-Mac-mini-M4-16GB.zip" .
