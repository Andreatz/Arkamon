import { useEffect, useRef } from 'react'
import { useNodePositionStore } from '@/settings/nodePositionStore'
import { useAdminStore } from '@store/adminStore'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false

  const tagName = target.tagName.toLowerCase()
  return (
    tagName === 'input' ||
    tagName === 'textarea' ||
    tagName === 'select' ||
    target.isContentEditable
  )
}

export function useAdminHotkey(): void {
  const enabled = useAdminStore((state) => state.enabled)
  const panelOpen = useAdminStore((state) => state.panelOpen)
  // In sviluppo i comandi sono già visibili all'avvio, prima della prima apertura.
  const initialDevPanel = useRef(import.meta.env.DEV && enabled && !panelOpen)
  const layoutEditing = useAdminStore((state) => state.layoutEditing)
  const layoutUndoCount = useAdminStore((state) => state.layoutUndoStack.length)
  const toggleEnabled = useAdminStore((state) => state.toggleEnabled)
  const setPanelOpen = useAdminStore((state) => state.setPanelOpen)
  const undoLayoutChange = useAdminStore((state) => state.undoLayoutChange)

  useEffect(() => {
    if (panelOpen) initialDevPanel.current = false
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const primaryModifier = event.ctrlKey || event.metaKey

      if (primaryModifier && event.shiftKey && key === 'a') {
        event.preventDefault()

        if (event.repeat) return
        if (initialDevPanel.current) {
          initialDevPanel.current = false
          setPanelOpen(true)
        } else {
          if (enabled) useNodePositionStore.getState().setEditing(false)
          toggleEnabled()
        }
        return
      }

      if (
        primaryModifier &&
        !event.shiftKey &&
        key === 'z' &&
        enabled &&
        layoutEditing &&
        layoutUndoCount > 0 &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault()
        undoLayoutChange()
        return
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    enabled,
    layoutEditing,
    layoutUndoCount,
    panelOpen,
    setPanelOpen,
    toggleEnabled,
    undoLayoutChange,
  ])
}
