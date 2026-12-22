import { GameDialog } from '@/components/ui/GameDialog'
import { RpgCommand } from '@/components/rpg'
import { useEffect, useState } from 'react'
import { useGameStore } from '@/store/gameStore'
import { cpuPending, playCpuTurn } from './cpuTurn'

export default function CpuController() {
  const pending = useGameStore(cpuPending)
  const [recap, setRecap] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!pending || failed || recap.length) return
    const timer = window.setTimeout(() => {
      try {
        const result = playCpuTurn()
        if (result !== null) setRecap(result)
        else setFailed(cpuPending(useGameStore.getState()))
      } catch (error) {
        console.error(error)
        setFailed(true)
      }
    }, 100)
    return () => window.clearTimeout(timer)
  }, [pending, failed, recap])
  if (recap.length) {
    const dismiss = () => setRecap([])
    return <GameDialog title="Resoconto del turno CPU" onClose={dismiss} showCloseButton={false}>
      <ul className="mb-5 grid gap-2 text-lg text-white">
        {recap.map(line => <li key={line} className="rounded-lg border-l-4 border-amber-300 bg-slate-950/60 px-4 py-3">{line}</li>)}
      </ul>
      <RpgCommand tone="primary" className="w-full text-lg" onClick={dismiss}>Continua</RpgCommand>
    </GameDialog>
  }
  if (!pending) return null
  return <div className="absolute inset-0 z-[120] flex items-end justify-center bg-black/30 pb-16">
    <div role="status" className="rounded-xl border-2 border-amber-300 bg-slate-950 px-6 py-3 text-lg font-bold text-white shadow-xl">
      {failed ? <button onClick={() => setFailed(false)}>Turno CPU non salvato · Riprova</button> : 'Turno CPU…'}
    </div>
  </div>
}
