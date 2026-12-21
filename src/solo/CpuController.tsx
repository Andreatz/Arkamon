import { useEffect, useState } from 'react'
import { useGameStore } from '@/store/gameStore'
import { cpuPending, playCpuTurn } from './cpuTurn'

export default function CpuController() {
  const pending = useGameStore(cpuPending)
  const [recap, setRecap] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!pending || failed) return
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
  }, [pending, failed])
  useEffect(() => {
    if (!recap) return
    const timer = window.setTimeout(() => setRecap(''), 4500)
    return () => window.clearTimeout(timer)
  }, [recap])
  if (!pending && !recap) return null
  return <div className={`absolute inset-0 z-[120] flex justify-center items-end pb-16 ${pending ? 'bg-black/30' : 'pointer-events-none'}`}>
    <div role="status" className="rounded-xl border-2 border-amber-300 bg-slate-950 px-6 py-3 text-lg font-bold text-white shadow-xl">
      {pending && failed ? <button onClick={() => setFailed(false)}>Turno CPU non salvato · Riprova</button> : pending ? 'Turno CPU…' : 'CPU · ' + recap}
    </div>
  </div>
}
