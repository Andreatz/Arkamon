import { MAPPE } from '@/data'
import { isRouteLocation } from '@/data/routeLocation'
import type { StatoAlterato } from '@/types'

export const SHOP_ITEM_IDS = [
  'potion', 'super-potion', 'hyper-potion', 'max-potion', 'revive',
  'antidote', 'paralysis-heal', 'awakening', 'full-heal',
  'sacchettino', 'mega-sacchettino', 'ultra-sacchettino', 'masterball',
  'boost-speed', 'boost-damage', 'special-scent', 'bicycle', 'scooter',
  'volantino', 'volantino-consegnato',
  // 1° dicembre 2026: meccanismi del documento INTERAZIONI.
  'abbonamento-spostamenti', 'verbale-bicicletta', 'verbale-monopattino',
  'cornetto-capobranco', 'maglia-lazio', 'libro-chrollo',
  // 7 dicembre 2026: il biglietto del traghetto di Civitavecchia vale per sempre.
  'biglietto-traghetto',
  // 7 dicembre 2026 (sera): chi perde all'Arena di Pescara è l'unico che Poggio aspetta sul Percorso 15.
  'sfida-poggio',
] as const
export type ShopItemId = typeof SHOP_ITEM_IDS[number]
export type ShopInventory = Partial<Record<ShopItemId, number>>
export type ShopCart = Partial<Record<ShopItemId, number>>
export type CaptureTier = 'base' | 'mega' | 'ultra' | 'master'

export type ShopItemEffect =
  /** HP: frazione degli HP massimi, valore fisso, oppure base + dadi d6 (es. Pozione 19 + 1d6 = 20–25). */
  | { kind: 'heal'; fraction?: number; fixed?: number; base?: number; dice?: number; cureStatus?: boolean }
  | { kind: 'revive'; fraction: number }
  | { kind: 'status'; status: StatoAlterato | 'tutti' }
  | { kind: 'capture'; tier: CaptureTier }
  | { kind: 'boost'; boost: 'velocita' | 'danno' }
  | { kind: 'scent' }
  | { kind: 'vehicle'; terrain: 'percorso' | 'citta' }
  /** Oggetto di una missione: si riceve e si consegna con le interazioni, non si usa in battaglia. */
  | { kind: 'quest' }
  /** Abbonamento a Vita sugli Spostamenti: teletrasporto verso un luogo già visitato, per un movimento. */
  | { kind: 'teleport' }

export interface ShopItem {
  id: ShopItemId
  name: string
  description: string
  /** null = non in vendita (premi della regia o progressione). */
  price: number | null
  /** Primo Arkastore che lo vende ("Punto di partenza" del Database); quelli successivi lo vendono a loro volta. */
  sinceCity: string | null
  icon: string
  effect: ShopItemEffect
}

/** Oggetti, prezzi e città del foglio "Oggetti e Tassi cattura" del Database. Rianimatore: oggetto storico del gioco. */
export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'potion', name: 'Pozione', description: 'Recupera 20 HP di un Arkamon vivo. Non cura gli status.', price: 60, sinceCity: 'Venezia', icon: '🧪', effect: { kind: 'heal', fixed: 20 } },
  { id: 'super-potion', name: 'Superpozione', description: 'Recupera 45 HP di un Arkamon vivo. Non cura gli status.', price: 180, sinceCity: 'Milano', icon: '⚗️', effect: { kind: 'heal', fixed: 45 } },
  { id: 'hyper-potion', name: 'Iperpozione', description: 'Recupera 90 HP di un Arkamon vivo. Non cura gli status.', price: 400, sinceCity: 'Grosseto', icon: '🧴', effect: { kind: 'heal', fixed: 90 } },
  { id: 'max-potion', name: 'Pozione Max', description: 'Recupera tutti gli HP di un Arkamon vivo. Non cura gli status.', price: 800, sinceCity: 'Foggia', icon: '🍯', effect: { kind: 'heal', fraction: 1 } },
  { id: 'revive', name: 'Rianimatore', description: 'Rianima un Arkamon KO con il 50% degli HP massimi. Gli status restano.', price: 3000, sinceCity: 'Venezia', icon: '💎', effect: { kind: 'revive', fraction: .5 } },
  { id: 'antidote', name: 'Antidoto', description: 'Rimuove lo status Avvelenato da un Arkamon vivo.', price: 100, sinceCity: 'Piacenza', icon: '🌿', effect: { kind: 'status', status: 'Avvelenato' } },
  { id: 'paralysis-heal', name: 'Antiparalisi', description: 'Rimuove lo status Paralizzato da un Arkamon vivo.', price: 100, sinceCity: 'Piacenza', icon: '⚡', effect: { kind: 'status', status: 'Paralizzato' } },
  { id: 'awakening', name: 'Sveglia', description: 'Rimuove lo status Addormentato da un Arkamon vivo.', price: 100, sinceCity: 'Piacenza', icon: '☀️', effect: { kind: 'status', status: 'Addormentato' } },
  { id: 'full-heal', name: 'Cura totale', description: 'Rimuove qualunque status da un Arkamon vivo.', price: 300, sinceCity: 'Torino', icon: '✨', effect: { kind: 'status', status: 'tutti' } },
  { id: 'sacchettino', name: 'Sacchettino', description: 'Borsa conservante per catturare un Arkamon selvatico: tiro d20 secondo la tabella di cattura.', price: 50, sinceCity: 'Venezia', icon: '👝', effect: { kind: 'capture', tier: 'base' } },
  { id: 'mega-sacchettino', name: 'Mega Sacchettino', description: 'Sacchettino più capiente: soglie di cattura più basse.', price: 150, sinceCity: 'Torino', icon: '👝', effect: { kind: 'capture', tier: 'mega' } },
  { id: 'ultra-sacchettino', name: 'Ultra Sacchettino', description: 'Il Sacchettino più potente in vendita: soglie di cattura molto basse.', price: 300, sinceCity: 'Cagliari', icon: '👝', effect: { kind: 'capture', tier: 'ultra' } },
  { id: 'masterball', name: 'Sacchettino Supremo', description: 'Cattura garantita di un Arkamon selvatico. Non è in vendita: arriva dopo la Lega o come premio.', price: null, sinceCity: null, icon: '🔮', effect: { kind: 'capture', tier: 'master' } },
  { id: 'boost-speed', name: 'Boost velocità', description: 'In battaglia, al posto della mossa: per il resto della sfida i tuoi Arkamon agiscono per primi (non contro la paralisi). Non vale contro capipalestra, rivale, Superquattro e Mascherati.', price: 300, sinceCity: 'Torino', icon: '🪽', effect: { kind: 'boost', boost: 'velocita' } },
  { id: 'boost-damage', name: 'Boost danno', description: 'In battaglia, al posto della mossa: per il resto della sfida i tuoi Arkamon fanno il 25% di danni in più. Non vale contro capipalestra, rivale, Superquattro e Mascherati.', price: 400, sinceCity: 'Cagliari', icon: '🔥', effect: { kind: 'boost', boost: 'danno' } },
  { id: 'special-scent', name: 'Profumo speciale', description: 'Permette di esplorare di nuovo un cespuglio già visitato. Non è in vendita.', price: null, sinceCity: null, icon: '🌸', effect: { kind: 'scent' } },
  { id: 'bicycle', name: 'Bicicletta', description: 'Oggetto chiave: nei percorsi un movimento può superare fino a due pallini.', price: 100000, sinceCity: 'Milano', icon: '🚲', effect: { kind: 'vehicle', terrain: 'percorso' } },
  // Missione dei volantini (documento INTERAZIONI, 1° dicembre 2026): Eleonora a Piacenza ne dà 5, ogni
  // cittadino interessato ne prende uno e lascia una ricevuta; 5 ricevute valgono Bicicletta o Monopattino.
  { id: 'volantino', name: 'Volantino', description: 'Volantino del negozio di bici, da consegnare a un cittadino.', price: null, sinceCity: null, icon: '📄', effect: { kind: 'quest' } },
  { id: 'volantino-consegnato', name: 'Ricevuta del volantino', description: 'Ricevuta di un volantino consegnato: 5 valgono una Bicicletta o un Monopattino.', price: null, sinceCity: null, icon: '🧾', effect: { kind: 'quest' } },
  { id: 'scooter', name: 'Monopattino', description: 'Oggetto chiave: nelle città un movimento può superare fino a due pallini.', price: 100000, sinceCity: 'Milano', icon: '🛴', effect: { kind: 'vehicle', terrain: 'citta' } },
  // 1° dicembre 2026: oggetti dei meccanismi del documento INTERAZIONI (venduti dai personaggi, non dagli Arkastore).
  { id: 'abbonamento-spostamenti', name: 'Abbonamento a Vita sugli Spostamenti', description: 'Teletrasporto nei luoghi già visitati.', price: null, sinceCity: null, icon: '🎫', effect: { kind: 'teleport' } },
  { id: 'verbale-bicicletta', name: 'Verbale della Bicicletta', description: 'Denuncia del furto a Foggia.', price: null, sinceCity: null, icon: '📋', effect: { kind: 'quest' } },
  { id: 'verbale-monopattino', name: 'Verbale del Monopattino', description: 'Denuncia del furto a Foggia.', price: null, sinceCity: null, icon: '📋', effect: { kind: 'quest' } },
  { id: 'cornetto-capobranco', name: 'Cornetto del Capobranco', description: 'Pozione Max e Cura totale insieme.', price: null, sinceCity: null, icon: '🥐', effect: { kind: 'heal', fraction: 1, cureStatus: true } },
  { id: 'maglia-lazio', name: 'Maglia della Lazio', description: 'Pezzo unico di Moda e Meme.', price: null, sinceCity: null, icon: '👕', effect: { kind: 'quest' } },
  { id: 'libro-chrollo', name: 'Libro di Chrollo', description: 'Pezzo unico di Moda e Meme.', price: null, sinceCity: null, icon: '📕', effect: { kind: 'quest' } },
  { id: 'biglietto-traghetto', name: 'Biglietto del traghetto', description: 'Abbonamento al traghetto di Civitavecchia: si viaggia gratis per sempre.', price: null, sinceCity: null, icon: '⛴️', effect: { kind: 'quest' } },
  { id: 'sfida-poggio', name: 'Appuntamento con Poggio', description: 'Hai perso all’Arena di Pescara: Poggio ti aspetta all’inizio del Percorso 15.', price: null, sinceCity: null, icon: '🥊', effect: { kind: 'quest' } },
]

/** Ordine dei comandi di cattura in battaglia. */
export const CAPTURE_ITEM_IDS = ['sacchettino', 'mega-sacchettino', 'ultra-sacchettino', 'masterball'] as const
export type CaptureItemId = typeof CAPTURE_ITEM_IDS[number]

export const MAX_SHOP_QUANTITY = 99
/** Mantiene il limite già usato dai vecchi salvataggi e dalle ricompense della regia. */
export const MAX_ITEM_QUANTITY = 999_999
export const SHOP_LOCATIONS = MAPPE.filter((place) => !place.nome.startsWith('Percorso_')).map((place) => place.nome)
const shopLocations = new Set(SHOP_LOCATIONS)

export function hasArkaStore(location: string): boolean { return shopLocations.has(location) }
export function isShopItemId(value: unknown): value is ShopItemId {
  return typeof value === 'string' && SHOP_ITEM_IDS.includes(value as ShopItemId)
}
export function getShopItem(id: unknown): ShopItem | undefined { return SHOP_ITEMS.find((item) => item.id === id) }

/** Ordine delle città nel viaggio: un oggetto "da Milano" si trova a Milano e negli Arkastore successivi. */
const CITY_ORDER = MAPPE.filter((place) => !place.nome.startsWith('Percorso_')).map((place) => place.nome)

/** Articoli in vendita in un Arkastore. */
export function shopItemsAt(location: string): ShopItem[] {
  const here = CITY_ORDER.indexOf(location)
  return SHOP_ITEMS.filter((item) => item.price !== null && item.sinceCity !== null
    && here >= 0 && here >= CITY_ORDER.indexOf(item.sinceCity))
}

export function isSoldAt(itemId: ShopItemId, location: string): boolean {
  return shopItemsAt(location).some((item) => item.id === itemId)
}

/** Oggetti chiave: si possiedono, non si consumano e non si comprano due volte. */
export function isKeyItem(itemId: ShopItemId): boolean {
  const kind = getShopItem(itemId)?.effect.kind
  return kind === 'vehicle' || kind === 'teleport'
}

/** Salvataggi vecchi e inventari parziali restano validi; nessun oggetto nuovo viene regalato. */
export function normalizeShopInventory(value: unknown, warn?: (message: string) => void): ShopInventory {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (value !== undefined) warn?.('Inventario non valido: oggetti non recuperabili rimossi.')
    return {}
  }
  const inventory: ShopInventory = {}
  for (const [key, quantity] of Object.entries(value)) {
    if (!isShopItemId(key)) { warn?.(`Oggetto sconosciuto rimosso dall’inventario: ${key}.`); continue }
    if (typeof quantity !== 'number' || !Number.isFinite(quantity)) {
      warn?.(`Quantità non valida per ${getShopItem(key)!.name}: rimossa.`); continue
    }
    const clean = Math.max(0, Math.min(MAX_ITEM_QUANTITY, Math.floor(quantity)))
    if (clean !== quantity) warn?.(`Quantità di ${getShopItem(key)!.name} corretta entro i limiti.`)
    inventory[key] = clean
  }
  return inventory
}

/** Pallini per movimento nelle mappe locali: 2 con la Bicicletta nei percorsi o il Monopattino nelle città. */
export function localMoveRange(inventory: ShopInventory, location: string): number {
  const route = isRouteLocation(location)
  return (route ? inventory.bicycle ?? 0 : inventory.scooter ?? 0) > 0 ? 2 : 1
}
