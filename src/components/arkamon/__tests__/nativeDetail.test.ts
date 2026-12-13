import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import details from 'virtual:arkamon-detail'
import { detailSize, detailUrl, restoreDetail, videoTrack } from '../nativeDetail'
import { getNativeRuntimeClip } from '../nativeRuntimePages'

describe('HD animation layer', () => {
  it('uses the pinned source tree in releases and the checkout in development', () => {
    const source = '/sprites/arkamon/88/front/hit.webp'
    expect(detailUrl(source)).toBe('/animation-source/raw/88/front/hit.mp4')
    const pin = 'a'.repeat(40)
    expect(detailUrl(source, pin)).toBe(`https://raw.githubusercontent.com/Andreatz/Arkamon-Beta/${pin}/animation-source/raw/88/front/hit.mp4`)
    expect(() => detailUrl('/sprites/arkamon/88/back/hit.webp')).toThrow()
  })

  it('keeps every high-resolution crop inside its own padded cell', () => {
    expect(Object.keys(details)).toHaveLength(206 * 5)
    for (const [source, geometry] of Object.entries(details)) {
      const clip = getNativeRuntimeClip(source)!
      const [x, y, w, h] = geometry!.rect
      expect(x >= 0 && y >= 0 && w > 0 && h > 0).toBe(true)
      expect(x + w).toBeLessThanOrEqual(clip.frameWidth)
      expect(y + h).toBeLessThanOrEqual(clip.frameHeight)
    }
  })

  it('uses the visible size of Piox at battle scale, capped by the source crop', () => {
    const geometry = details['/sprites/arkamon/65/front/idle.webp']!
    expect(detailSize(geometry, 504 / 192)).toEqual([675, 499])
    expect(detailSize(geometry, 8)).toEqual(geometry.crop.slice(2))
  })

  it.each([65, 88, 126, 127, 150, 162, 184])('matches %i to the original video in presentation order', id => {
    const source = `/sprites/arkamon/${id}/front/idle.webp`
    const clip = getNativeRuntimeClip(source)!
    const data = readFileSync('.' + detailUrl(source))
    const { hash, rect, crop } = details[source]!
    expect(createHash('sha256').update(data).digest('hex')).toBe(hash)
    expect(crop[3]).toBeGreaterThan(rect[3] * 2)
    const { samples, config } = videoTrack(new Uint8Array(data).buffer, clip.frameCount)
    expect(config.codec).toMatch(/^avc1\./)
    expect(samples[0].key).toBe(true)
    expect(samples.map(s => s.index).sort((a, b) => a - b)).toEqual(Array.from({ length: clip.frameCount }, (_, i) => i))
  })

  it('restores luminance from video while protecting keyed edges, glow and transparent pixels', () => {
    const base = { width: 4, height: 1, data: new Uint8ClampedArray([
      90, 90, 90, 255, 90, 90, 90, 155, 90, 90, 90, 255, 0, 0, 0, 0,
    ]) } as ImageData
    restoreDetail(base, {
      bytes: new Uint8Array([235, 16, 145, 145, 128, 54, 128, 34]),
      y: { offset: 0, stride: 4 }, u: { offset: 4, stride: 2 }, v: { offset: 6, stride: 2 }, step: 1, bt709: false,
    }, { crop: [0, 0, 4, 1], rect: [0, 0, 4, 1], screen: 'green', hash: '' })
    expect([...base.data]).toEqual([255, 255, 255, 255, 90, 90, 90, 155, 90, 90, 90, 255, 0, 0, 0, 0])
  })
})
