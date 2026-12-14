import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'no-preference', viewport: { width: 2048, height: 1145 } })

const cases = [[54, 'Leafrex'], [65, 'Piox'], [88, 'Teslat'], [126, 'Frostpaw']] as const

for (const [id, name] of cases) test(`${name} attacks offline in a real battle at 2×`, async ({ page, baseURL }) => {
  const issues: string[] = []
  page.on('pageerror', error => issues.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400 && response.url().includes('/sprites/arkamon-hd/')) issues.push(response.url())
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== new URL(baseURL!).origin || /animation-source|arkamon-paged/.test(url.pathname)) {
      issues.push(url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  await page.addInitScript(({ id, name }) => {
    // Desktop animation playback cannot depend on WebCodecs availability.
    Object.defineProperty(window, 'VideoDecoder', { value: undefined, configurable: true })
    const darklaw = { istanzaId: 'pescara-a', specieId: 8, nome: 'Darklaw', livello: 100, hp: 71, xp: 0 }
    const enemy = { istanzaId: 'pescara-b', specieId: id, nome: name, livello: 64, hp: 41, xp: 0 }
    const piox = { ...enemy, istanzaId: 'piox', specieId: 65, nome: 'Piox', hp: 0 }
    const player = (id: number) => ({ id, nome: 'G' + id, squadra: id === 1 ? [darklaw] : [], deposito: {},
      cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {} })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Pescara' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      posizioniLocali1: { Pescara: 'n48' }, posizioniLocali2: {}, audioMuted: true,
      scenaCorrente: { scena: 'battaglia' }, battaglia: {tipo: id === 54 ? 'NPC' : 'Selvatico', allenatoreId: id === 54 ? 307 : undefined,pokemonA:darklaw,pokemonB:enemy,hpMaxA:154,hpMaxB:130,squadraA:[darklaw],squadraB:id === 54 ? [piox, enemy] : [enemy],turnoCorrente:'B',luogoRitorno:'Pescara',log:[],evoluzioneInAttesa:null}, scenaPrecedente: { scena: 'mappa-principale' },
      interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: {
      graphicsMemory: 'full', animationSpeed: 'fast', reducedMotion: 'off',
    } }))
  }, { id, name })
  await page.goto('./')
  const prefix = `/sprites/arkamon-hd/${id}/`
  const idle = page.locator(`canvas[data-sprite-draw-src*="${prefix}idle/"]`)
  await expect(idle).toHaveAttribute('data-sprite-detail', 'local-hd')
  const history = await page.evaluateHandle(prefix => {
    const samples: Array<{ frame: number, time: number, width: number, height: number }> = []
    new MutationObserver(records => {
      for (const { target } of records) {
        if (!(target instanceof HTMLCanvasElement) || !target.dataset.spriteDrawSrc?.includes(prefix + 'attack/')) continue
        samples.push({ frame: Number(target.dataset.spriteFrame), time: Math.round(performance.now()), width: target.width, height: target.height })
      }
    }).observe(document.body, { subtree: true, attributeFilter: ['data-sprite-frame'] })
    return samples
  }, prefix)
  await page.getByRole('button', { name: /^Avversario$/i }).click()
  if (id === 54) await expect(page.getByText(/Leafrex usa Forza della natura/i).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: /Abisso tenebroso/i })).toBeEnabled({ timeout: 30_000 })
  await expect(idle).toHaveAttribute('data-sprite-detail', 'local-hd')
  const samples = await history.evaluate(entries => entries)
  const distinct = new Set(samples.map(sample => sample.frame)).size
  console.log(name, distinct, 'unique attack frames', samples[0], samples.at(-1))
  expect(distinct).toBeGreaterThan(4)
  expect(samples[0].width).toBeGreaterThanOrEqual(1700)
  expect(samples[0].height).toBeGreaterThanOrEqual(810)
  expect(issues).toEqual([])
})
