import { useGameStore } from '@/store/gameStore'

export function usePlayerSprite(player: 1 | 2): 1 | 2 {
  const sprite = useGameStore(state => state.soloSprite)
  return sprite === 2 ? (player === 1 ? 2 : 1) : player
}
