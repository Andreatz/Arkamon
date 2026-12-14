import { readFileSync } from 'node:fs'
const proof = JSON.parse(readFileSync('dist-desktop-hd/media-release.json', 'utf8'))
if (!proof.desktopHD || proof.sample !== false || proof.nativeClips !== 1030 ||
    proof.nativeFrames !== 97829 || proof.externalAssets.length) throw new Error('Run npm run build:desktop-hd with the full catalog first')
