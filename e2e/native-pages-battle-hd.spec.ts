import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const darklaw = { istanzaId: 'pescara-a', specieId: 8, nome: 'Darklaw', livello: 100, hp: 154, xp: 0 }
    const player = (id: number) => ({ id, nome: 'G' + id, squadra: id === 1 ? [darklaw] : [], deposito: {},
      cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {} })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Pescara' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      posizioniLocali1: { Pescara: 'n48' }, posizioniLocali2: {}, audioMuted: true,
      scenaCorrente: { scena: 'citta', payload: { luogo: 'Pescara' } }, scenaPrecedente: { scena: 'mappa-principale' },
      interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: {
      graphicsMemory: 'full', animationSpeed: 'fast', reducedMotion: 'off',
    } }))
  })
  await page.goto('/')
  const supported = await page.evaluate(async () => typeof VideoDecoder !== 'undefined'
    && (await VideoDecoder.isConfigSupported({ codec: 'avc1.640028' })).supported)
  test.skip(!supported, 'Requires AVC decoding through WebCodecs')
  await expect(page.locator('[data-presented-scene="citta:Pescara"]')).toHaveAttribute('aria-busy', 'false')
})

test('Piox retains HD across a 2× NPC battle, impact and return to idle', async ({ page }) => {
  await page.getByRole('button', { name: 'Interagisci sul punto' }).click()
  await page.getByRole('button', { name: 'Avvia incontro' }).click()
  const idle = page.locator('canvas[data-sprite-draw-src*="/65/front/idle/"]')
  await expect(idle).toHaveAttribute('data-sprite-detail', 'video')

  // Observe actual draws, including transient downgrades between two assertions.
  const history = await page.evaluateHandle(() => {
    const result = { hit: false, idleAfterHit: new Set<string>(), lostDetail: false }
    let previous = '', sharp = false
    new MutationObserver(records => {
      for (const { target } of records) {
        if (!(target instanceof HTMLCanvasElement)) continue
        const { spriteDrawSrc, spriteDetail, spriteFrame } = target.dataset
        if (!spriteDrawSrc?.includes('/65/front/')) continue
        const action = spriteDrawSrc.split('/').at(-2)!
        if (previous !== action) { previous = action; sharp = false }
        if (spriteDetail !== 'video') {
          if (sharp) result.lostDetail = true
          continue
        }
        sharp = true
        if (action === 'hit') result.hit = true
        if (result.hit && action === 'idle') result.idleAfterHit.add(spriteFrame!)
      }
    }).observe(document.body, { subtree: true, attributeFilter: ['data-sprite-detail'] })
    return result
  })
  await page.getByRole('button', { name: /Abisso tenebroso/i }).click()
  await expect(page.getByRole('button', { name: /^Avversario$/i })).toBeVisible({ timeout: 30000 })
  await expect.poll(() => history.evaluate(h => h.idleAfterHit.size)).toBeGreaterThan(2)
  await expect(idle).toHaveAttribute('data-sprite-detail', 'video')
  expect(await history.evaluate(h => h.lostDetail)).toBe(false)
})

test('Leafrex plays Forza della natura while the HD attack download is stalled', async ({ page }) => {
  // Start at the second opponent in Rob McQuack's real team, after Piox's KO.
  let requested = false
  let release!: () => void
  const blocked = new Promise<void>(resolve => { release = resolve })
  await page.route('**/animation-source/raw/54/front/attack.mp4', async route => {
    requested = true
    await blocked
    await route.abort()
  })
  try {
    await page.evaluate(async () => {
      const { useGameStore } = await import('/src/store/gameStore.ts')
      const store = useGameStore.getState()
      store.iniziaBattagliaNPC(307, 'Pescara')
      const battle = useGameStore.getState().battaglia!
      const team = battle.squadraB!.map((p, i) => ({ ...p, hp: i === 0 ? 0 : i === 1 ? 41 : p.hp }))
      const darklaw = { ...battle.pokemonA, hp: 71 }
      useGameStore.setState({ battaglia: { ...battle, squadraA: [darklaw], pokemonA: darklaw,
        pokemonB: team[1], squadraB: team, turnoCorrente: 'B' } })
      store.vaiAScena('battaglia')
    })
    await expect.poll(() => requested).toBe(true)
    const idle = page.locator('canvas[data-sprite-draw-src*="/54/front/idle/"]')
    await expect(idle).toHaveAttribute('data-sprite-detail', 'video')
    await page.getByRole('button', { name: /^Avversario$/i }).click()
    await expect(page.getByText(/Leafrex usa Forza della natura/i).first()).toBeVisible({ timeout: 30000 })
    await expect(idle).toHaveAttribute('data-sprite-detail', 'video')
    await expect(page.getByRole('button', { name: /Abisso tenebroso/i })).toBeEnabled()
  } finally { release() }
})
