import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BattleAudienceOverlay } from './BattleAudienceOverlay'
import { request, invitation, round } from '@/audience/__tests__/fixtures'
import type { AudienceTurnStatus } from '@/audience/types'

const actions = { onRetry: () => {}, onCloseEarly: () => {}, onFallback: () => {} }
function guest(status: AudienceTurnStatus, remainingMs: number) {
  return renderToStaticMarkup(<BattleAudienceOverlay {...actions} request={{ ...request, channel: 'boss', trainer: { kind: 'Superquattro', name: 'Ospite' } }}
    round={null} status={status} remainingMs={remainingMs} error={null} joinUrl={invitation('boss')} />)
}

describe('battle audience presentation', () => {
  it.each([[100001, '101 s'], [1, '1 s'], [0, '0 s']])('only shows the time left for a private command (%i ms)', (ms, time) => {
    const markup = guest('open', ms)
    expect(markup).toContain('role="timer"')
    expect(markup.replace(/<[^>]+>/g, '')).toBe(time)
    expect(markup).toContain('aria-expanded="false"')
  })

  it.each(['idle', 'opening', 'open', 'closing', 'closed', 'error'] as const)('keeps guest options and invitation private when %s', status => {
    const markup = guest(status, 1000)
    for (const option of request.options) {
      expect(markup).not.toContain(option.name)
      expect(markup).not.toContain(option.description)
    }
    expect(markup).not.toContain('canale=boss')
    expect(markup).not.toContain('Inquadra per votare')
    expect(markup).not.toContain('Chiudi votazione')
  })

  it('keeps recovery commands available when the guest connection fails', () => {
    const markup = guest('error', 0)
    expect(markup).toContain('Riprova collegamento')
    expect(markup).toContain('Regia: usa la scelta automatica')
  })

  it('retains the public NPC ballot and vote counts', () => {
    const markup = renderToStaticMarkup(<BattleAudienceOverlay {...actions} request={request} round={round}
      status="open" remainingMs={5000} error={null} joinUrl="" />)
    for (const option of request.options) expect(markup).toContain(option.name)
    expect(markup).toContain('4 voti ricevuti')
    expect(markup).toContain('Chiudi votazione')
  })
})
