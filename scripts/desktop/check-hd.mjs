import { test } from 'node:test'
import assert from 'node:assert/strict'
import { composite, grid, plan, verify } from './hd.mjs'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

test('all HD layouts fit the native memory limits and retain authored framing', async () => {
  const catalog = await plan()
  assert.equal(catalog.length, 1030)
  assert.equal(new Set(catalog.map(x => x.dir)).size, catalog.length)
  assert.equal(catalog.reduce((sum, item) => sum + item.clip.frameCount, 0), 97829)
  for (const { clip, geometry, width, height, capacity, columns } of catalog) {
    const [x, y, w, h] = geometry.rect
    assert.ok(x >= 0 && y >= 0 && x + w <= clip.frameWidth && y + h <= clip.frameHeight)
    assert.equal(clip.fps, 24)
    assert.ok(width >= geometry.crop[2] && height >= geometry.crop[3])
    assert.ok(width * columns <= 4096 && height * Math.ceil(capacity / columns) <= 4096)
    assert.ok(capacity * width * height * 4 <= 16 * 1024 * 1024 && capacity > 0)
  }
  assert.equal(grid(1920, 1080).capacity, 2)
})

test('retain translucent areas and coloured spill repairs while restoring opaque details', () => {
  for (const [screen, key] of [['blue', [0, 0, 255]], ['green', [0, 255, 0]], ['magenta', [255, 0, 255]]]) {
    const matte = Buffer.from([25, 30, 30, 255, 60, 55, 55, 180, 90, 90, 90, 255])
    composite(matte, Buffer.from([200, 190, 185, 140, 80, 90, ...key]), screen)
    assert.deepEqual([...matte], [200, 190, 185, 255, 60, 55, 55, 180, 90, 90, 90, 255])
  }
})

test('a stale or incomplete HD pack cannot enter an installer', async t => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'arkamon-hd-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const sample = { dir: '.', width: 10, height: 6, columns: 1, capacity: 2, clip: { frameCount: 1 } }
  await assert.rejects(verify(sample, folder))
  const bytes = await sharp({ create: { width: 10, height: 6, channels: 4, background: '#11223377' } }).webp().toBuffer()
  await writeFile(path.join(folder, '0.webp'), bytes)
  await writeFile(path.join(folder, 'pages.json'), JSON.stringify([createHash('sha256').update(bytes).digest('hex')]))
  await verify(sample, folder)
  await assert.rejects(verify({ ...sample, width: 8 }, folder))
  await writeFile(path.join(folder, '0.webp'), Buffer.concat([bytes, Buffer.from([0])]))
  await assert.rejects(verify(sample, folder))
})
