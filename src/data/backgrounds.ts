import { assetUrl } from '@/utils/assetUrl'

/**
 * Mapping: nome del luogo (chiave dei MAPPE) → path del background asset.
 * I file vivono in public/backgrounds/. I path nelle costanti sotto sono relativi
 * alla root del dominio; `getBackground()` e gli `export` finali li passano per
 * `assetUrl()` per rispettare la `base` di Vite (`/` in dev, `/Arkamon/` su GH Pages).
 */
const MAP_BG: Record<string, string> = {
  // 10 dicembre 2026: sfondi nuovi dell'utente (8K in `data-source/backgrounds-8k`, WebP 1920 px da
  // `scripts/assets/build-battle-backgrounds.py`). Milano tiene il vecchio sfondo finché non arriva il nuovo.
  Pordenone: '/backgrounds/Pordenone.webp',
  Venezia: '/backgrounds/Venezia.webp',
  Piacenza: '/backgrounds/Piacenza.webp',
  Milano: '/backgrounds/milano.jpg',
  Torino: '/backgrounds/Torino.webp',
  Grosseto: '/backgrounds/Grosseto.webp',
  Civitavecchia: '/backgrounds/Civitavecchia.webp',
  Cagliari: '/backgrounds/Cagliari.webp',
  Palermo: '/backgrounds/Palermo.webp',
  ReggioCalabria: '/backgrounds/Reggio_Calabria.webp',
  Foggia: '/backgrounds/Foggia.webp',
  Napoli: '/backgrounds/Napoli.webp',
  Pescara: '/backgrounds/Pescara.webp',
  Roma: '/backgrounds/Roma.webp',
  ...Object.fromEntries(Array.from({ length: 15 }, (_, index) => [`Percorso_${index + 1}`, `/backgrounds/Percorso_${index + 1}.webp`])),
  // Luoghi nascosti con uno sfondo proprio.
  Lega_Roma: '/backgrounds/Lega.webp',
  Lega_2: '/backgrounds/Lega.webp',
  Nascondiglio_Team_Towers: '/backgrounds/Nascondiglio.webp',
  Leggendario_Percorso_11: '/backgrounds/Leggendario_Percorso_11.webp',
  Leggendario_Percorso_12: '/backgrounds/Leggendario_Percorso_12.webp',
}

/** Luogo d'origine dei luoghi nascosti (come in `secretLocation.ts`). */
const HIDDEN_ORIGINS: Record<string, string> = {
  Lega_Roma: 'Roma', Leggendario_Percorso_3: 'Percorso_3', Nascondiglio_Team_Towers: 'Percorso_9',
  Leggendario_Percorso_11: 'Percorso_11', Leggendario_Percorso_12: 'Percorso_12', Via_Vittoria_3: 'Percorso_15',
}

/** Background di battaglia di default (foresta). */
// 10 dicembre 2026: la vecchia foresta non c'è più; il bosco del Percorso 1 è lo sfondo di riserva.
export const BATTLE_BG_DEFAULT = assetUrl('/backgrounds/Percorso_1.webp')

/** Background della scena Laboratorio. */
export const LABORATORY_BG = assetUrl('/backgrounds/laboratory.png')

/** Background della scena Deposito. */
export const DEPOSIT_BG = assetUrl('/backgrounds/deposito.png')

/** Background della scena Evoluzione. */
export const EVOLUTION_BG = assetUrl('/backgrounds/evolution.png')

/** Restituisce il background per il luogo, o null se non mappato. */
export function getBackground(nomeLuogo: string): string | null {
  // 7 dicembre 2026: i luoghi nascosti senza sfondo proprio usano quello del luogo da cui si entra (Nascondiglio →
  // Percorso 9), non la foresta generica.
  const raw = MAP_BG[nomeLuogo] ?? MAP_BG[HIDDEN_ORIGINS[nomeLuogo] ?? '']
  return raw ? assetUrl(raw) : null
}

/**
 * Sfondi tolti il 10 dicembre 2026 (sostituiti dalle pitture nuove): un tema dell'Admin o un design salvato che li cita
 * passa al nuovo file dello stesso luogo, così non resta un'immagine vuota.
 */
const RENAMED_BACKGROUNDS: Record<string, string> = {
  battle_forest: 'Percorso_1', venezia: 'Venezia', padova: 'Piacenza', torino: 'Torino', grosseto: 'Grosseto',
  civitavecchia: 'Civitavecchia', cagliari: 'Cagliari', palermo: 'Palermo', reggio_calabria: 'Reggio_Calabria',
  foggia: 'Foggia', napoli: 'Napoli', molise: 'Percorso_13', pescara: 'Pescara', roma: 'Roma',
  ...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`route_${index + 1}`, `Percorso_${index + 1}`])),
  route_13: 'Percorso_14', route_14: 'Percorso_15',
}

export function migratedBackgroundPath(path: string): string {
  const match = /^\/backgrounds\/([A-Za-z0-9_]+)\.(?:png|jpe?g)$/.exec(path)
  const renamed = match && RENAMED_BACKGROUNDS[match[1]]
  return renamed ? `/backgrounds/${renamed}.webp` : path
}
