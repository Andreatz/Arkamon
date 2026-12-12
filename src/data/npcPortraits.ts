/**
 * Ritratti degli NPC (4 dicembre 2026): immagini dell'utente in `public/ui/npc`, collegate alle interazioni del
 * documento e agli allenatori del Database da `scripts/data/interazioni-documento/build.py` (non modificare a mano
 * `npcPortraits.json`). Un'interazione d'allenatore creata dalla regia usa il ritratto dell'allenatore scelto.
 */
import data from './npcPortraits.json'
import { assetUrl } from '@/utils/assetUrl'
import type { InteractionDefinition } from '@/interactions/types'

const byInteraction: Readonly<Record<string, string>> = data.interactions
const byTrainer: Readonly<Record<string, string>> = data.trainers

export function trainerPortrait(trainerId: number): string | undefined {
  return byTrainer[String(trainerId)]
}

export function interactionPortrait(definition: Pick<InteractionDefinition, 'id' | 'action'>): string | undefined {
  return byInteraction[definition.id] ?? (definition.action.kind === 'trainer' ? trainerPortrait(definition.action.trainerId) : undefined)
}

export function portraitUrl(portrait: string): string {
  return assetUrl(`/ui/npc/${portrait}.webp`)
}

/** I personaggi del lotto 5 usano un medaglione finché non hanno una figura intera. */
export function isNpcBust(portrait: string): boolean {
  return data.busts.includes(portrait)
}

/** Versione leggera del personaggio per la mappa. */
export function figureUrl(portrait: string): string {
  return assetUrl(`/ui/npc-figure/${portrait}.webp`)
}

/** Ritratto di un allenatore del Database per la scheda VS, se esiste. */
export function trainerPortraitUrl(trainerId: number) {
  const portrait = trainerPortrait(trainerId)
  return portrait && portraitUrl(portrait)
}
