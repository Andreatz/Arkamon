import { getAllenatore } from '@/data'
import type { StatoBattaglia } from '@/types'
import { getShopItem } from './catalog'

/**
 * Limiti delle sfide importanti (15 dicembre 2026, richiesta dell'utente): contro capipalestra, rivale
 * (Edo, Percorso 15 e Lega) e Superquattro il giocatore usa una sola Mossa Suprema in tutta la battaglia
 * e una sola pozione per ciascun Arkamon. Le pozioni sono gli oggetti che ridanno HP (Pozione,
 * Superpozione, Iperpozione, Pozione Max, Cornetto del Capobranco); cure degli status, Rianimatore e
 * Boost restano con le loro regole. Gli usi si salvano nella battaglia (`limitiSfida`).
 */
export function isBossBattle(battle: StatoBattaglia | null | undefined): boolean {
  if (!battle || battle.tipo === 'Selvatico' || battle.duello) return false
  if (battle.leagueBattle || battle.leagueOpponent) return true
  const trainer = battle.allenatoreId !== undefined ? getAllenatore(battle.allenatoreId) : undefined
  return !!trainer && (trainer.tipo === 'Capopalestra' || trainer.tipo === 'Superquattro' || !!trainer.rivale)
}

export const SUPREMA_GIA_USATA = 'Contro capipalestra, rivale e Superquattro la Mossa Suprema si usa una sola volta per battaglia.'
export const POZIONE_GIA_USATA = 'Contro capipalestra, rivale e Superquattro ogni Arkamon può ricevere una sola pozione per battaglia.'

/** Motivo per cui il giocatore non può più usare la Suprema in questa battaglia (null = consentita). */
export function supremaBlockedReason(battle: StatoBattaglia | null | undefined): string | null {
  return isBossBattle(battle) && battle?.limitiSfida?.suprema ? SUPREMA_GIA_USATA : null
}

/** True per gli oggetti che ridanno HP: sono le «pozioni» del limite. */
export function isPotion(itemId: string): boolean {
  return getShopItem(itemId)?.effect.kind === 'heal'
}

/** Motivo per cui questo Arkamon non può ricevere un'altra pozione (null = consentita). */
export function potionBlockedReason(battle: StatoBattaglia | null | undefined, itemId: string, instanceId: string): string | null {
  return isBossBattle(battle) && isPotion(itemId) && battle?.limitiSfida?.pozioni?.includes(instanceId) ? POZIONE_GIA_USATA : null
}

/** Limiti aggiornati dopo una Suprema del giocatore (solo nelle sfide importanti). */
export function limitsAfterSuprema(battle: StatoBattaglia | null | undefined): Pick<StatoBattaglia, 'limitiSfida'> {
  if (!battle || !isBossBattle(battle)) return {}
  return { limitiSfida: { ...battle.limitiSfida, suprema: true } }
}

/** Limiti aggiornati dopo un oggetto del giocatore su un suo Arkamon (solo pozioni e sfide importanti). */
export function limitsAfterItem(battle: StatoBattaglia | null | undefined, itemId: string, instanceId: string): Pick<StatoBattaglia, 'limitiSfida'> {
  if (!battle || !isBossBattle(battle) || !isPotion(itemId)) return {}
  const pozioni = battle.limitiSfida?.pozioni ?? []
  return { limitiSfida: { ...battle.limitiSfida, pozioni: pozioni.includes(instanceId) ? pozioni : [...pozioni, instanceId] } }
}
