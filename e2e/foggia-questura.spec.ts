import { expect, test } from '@playwright/test'

for (const theft of ['', 'bicicletta', 'monopattino']) {
  test(`Questura di Foggia, ${theft ? 'furto ' + theft : 'prima del furto'}`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.addInitScript((completedShared) => {
      if (localStorage.getItem('arkamon-save')) return
      const player = (id: 1 | 2) => ({
        id, nome: id === 1 ? 'Allenatore Uno' : 'Allenatore Due',
        squadra: [{ istanzaId: `p${id}`, specieId: 1, nome: 'Vyrath', livello: 5, xp: 0, hp: 12 }],
        deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {},
      })
      const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Foggia' }
      localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
        giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, battaglia: null, rivaleStarterId: 9,
        posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
        posizioniLocali1: { Foggia: 'n15' }, posizioniLocali2: { Foggia: 'n15' },
        scenaCorrente: { scena: 'citta', payload: { luogo: 'Foggia' } }, scenaPrecedente: { scena: 'mappa-principale' },
        audioMuted: true, interactionProgress: { completed1: [], completed2: [], completedShared, log1: [], log2: [], pendingBattle: null },
      } }))
      localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, animationSpeed: 'fast', reducedMotion: 'on' } }))
    }, theft ? [`doc-foggia-furto-${theft}`] : [])
    await page.goto('/')
    await expect(page.locator('[data-presented-scene]')).toHaveAttribute('aria-busy', 'false')

    const node = page.locator('[data-local-map-node="n15"]')
    const title = theft === 'bicicletta' ? 'Questura · denuncia il furto della Bicicletta'
      : theft === 'monopattino' ? 'Questura · denuncia il furto del Monopattino' : 'Questura'
    await expect(node).toHaveAttribute('aria-label', `${title}, posizione attuale; mostra interazione`)
    await node.click()
    const popup = page.getByRole('dialog', { name: 'Interazioni del punto' })
    await expect(popup.getByRole('heading')).toHaveText(title)
    const choices = popup.getByRole('navigation', { name: 'Interazioni sul pallino' })
    if (theft) await expect(choices.getByRole('button')).toHaveText([title, 'Questura'])
    else {
      await expect(choices).toHaveCount(0)
      await expect(popup).not.toContainText(/furto|bicicletta|monopattino/i)
    }
  })
}
