import { expect, test } from '@playwright/test'

// 11 dicembre 2026 (richiesta dell'utente): con l'Admin la regia trascina i pallini e ne esporta le posizioni.
test('the admin drags a local map node and exports the new position', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.addInitScript(() => {
    if (localStorage.getItem('arkamon-save')) return
    const player = (id: 1 | 2) => ({
      id, nome: id === 1 ? 'Allenatore Uno' : 'Allenatore Due',
      squadra: [{ istanzaId: `p${id}`, specieId: 1, nome: 'Vyrath', livello: 5, xp: 0, hp: 12 }],
      deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {},
    })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Venezia' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, battaglia: null, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      posizioniLocali1: { Venezia: 'n56' }, posizioniLocali2: { Venezia: 'n56' },
      scenaCorrente: { scena: 'citta', payload: { luogo: 'Venezia' } }, scenaPrecedente: { scena: 'mappa-principale' },
      audioMuted: true, interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, animationSpeed: 'fast', reducedMotion: 'on' } }))
  })
  await page.goto('/')
  await expect(page.locator('[data-presented-scene]')).toHaveAttribute('aria-busy', 'false')
  await page.keyboard.press('Control+Shift+A')
  // Il pannello dell'Admin si apre a destra: si chiude per lavorare sulla mappa.
  const close = page.getByRole('button', { name: 'Chiudi', exact: true })
  if (await close.isVisible()) await close.click()
  await page.getByRole('button', { name: 'Sposta pallini', exact: true }).click()
  await expect(page.locator('[data-local-map-root][data-editing-nodes="true"]')).toBeVisible()

  const node = page.locator('[data-local-map-node="n56"]')
  const before = (await node.boundingBox())!
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
  await page.mouse.down()
  await page.mouse.move(before.x + before.width / 2 + 40, before.y + before.height / 2 + 30, { steps: 6 })
  await page.mouse.up()

  await expect(page.locator('[data-node-position-count]')).toContainText('1 spostati qui')
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-node-positions-v1')!).state.positions.Venezia.n56)
  expect(stored.x).toBeGreaterThan(0)
  const after = (await node.boundingBox())!
  expect(after.x - before.x).toBeGreaterThan(20)
  // Trascinare un pallino non muove la pedina e non spende azioni.
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state)
  expect(save.posizioniLocali1.Venezia).toBe('n56')
  expect(save.turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Esporta posizioni', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^arkamon-pallini-\d{4}-\d{2}-\d{2}\.json$/)
  const content = JSON.parse(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString('utf8')))
  expect(content).toMatchObject({ format: 'arkamon-node-positions', version: 1, maps: { Venezia: { n56: { x: stored.x, y: stored.y } } } })
  expect(content.maps.Venezia.n56.label).toMatch(/^Punto \d+$/)
  await page.keyboard.press("Control+Shift+A")
  await expect(page.locator("[data-admin-overlay], [data-node-position-count]")).toHaveCount(0)
  await expect(page.locator('[data-local-map-root][data-editing-nodes="true"]')).toHaveCount(0)
  await page.keyboard.press("Control+Shift+A")
  await expect(page.getByRole("region", { name: "Modalità Admin", exact: true })).toBeVisible()
})
