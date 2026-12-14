#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node scripts/desktop/require-hd.mjs
npx --no-install tauri build --config src-tauri/tauri.hd.conf.json --target universal-apple-darwin --bundles app
stage=$(mktemp -d "$PWD/output/hd-stage.XXXXXX")
trap 'rm -rf "$stage"' EXIT
app="$stage/Arkamon HD.app"
cp -R src-tauri/target/universal-apple-darwin/release/bundle/macos/Arkamon.app "$app"
mkdir -p "$app/Contents/Resources/assets"
# Stage assets on the same volume without making a second full copy.
node --input-type=module - "$app/Contents/Resources/assets" <<'NODE'
import fs from 'node:fs'
import path from 'node:path'
const root = 'dist-desktop-hd-resources'
const manifest = JSON.parse(fs.readFileSync(root + '/media-release.json'))
for (const name of ['media-release.json', ...manifest.localAssets.map(asset => asset.path)]) {
  const dst = path.join(process.argv[2], name)
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.linkSync(path.join(root, name), dst)
}
NODE
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict "$app"
ln -s /Applications "$stage/Applicazioni"
mkdir -p output/installers-hd
hdiutil create -volname 'Arkamon HD' -srcfolder "$stage" -fs HFS+ -format UDRO -ov output/installers-hd/Arkamon-HD-Mac.dmg
