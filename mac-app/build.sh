#!/bin/sh
# Builds "Claude Coat.app" (universal) and a zip to share.
set -e
# The version people see, and what the update check compares with the latest release.
VERSION="${VERSION:-0.2.1}"
cd "$(dirname "$0")"
APP="build/Claude Coat.app"
python3 build-page.py
rm -rf build && mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -target arm64-apple-macos12 main.swift -o build/arm64
swiftc -O -target x86_64-apple-macos12 main.swift -o build/x86_64
lipo -create build/arm64 build/x86_64 -output "$APP/Contents/MacOS/ClaudeCoat"
rm build/arm64 build/x86_64
cp ../theme-picker/index.html "$APP/Contents/Resources/"
[ -f AppIcon.icns ] && cp AppIcon.icns "$APP/Contents/Resources/"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Claude Coat</string>
  <key>CFBundleDisplayName</key><string>Claude Coat</string>
  <key>CFBundleIdentifier</key><string>local.coat.app</string>
  <key>CFBundleExecutable</key><string>ClaudeCoat</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
codesign --force --deep -s - "$APP"
ditto -c -k --keepParent "$APP" "build/Claude Coat.zip"
echo "Built: $APP"
