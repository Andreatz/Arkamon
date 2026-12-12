import { expect, it } from 'vitest'
import { build } from 'vite'
import { LOCAL_MAPS } from '../../src/data/localMaps'
import { compactMapsPlugin } from '../pack-local-maps'

it('la build conserva esattamente tutti i pallini, le etichette e i vertici delle strade', async () => {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [compactMapsPlugin()],
    build: { write: false, lib: { entry: 'src/data/localMaps.ts', formats: ['es'] } },
  })
  const bundle = Array.isArray(output) ? output[0] : output
  if (!('output' in bundle)) throw new Error('Build delle mappe senza output')
  const { code } = bundle.output[0]
  expect(code).toContain('packed:')
  const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
  const compiled = await import(/* @vite-ignore */ moduleUrl)
  expect(compiled.LOCAL_MAPS).toStrictEqual(LOCAL_MAPS)
})
