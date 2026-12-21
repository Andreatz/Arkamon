import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { qrServer } from './server.mjs'
import { createAudienceSession, getAudienceHost, openAudienceRound, controlAudienceSession } from '../../src/audience/audienceApi.ts'

test('protocollo host, voto modificabile, canali separati e revoca ospite', async t => {
  const password = randomBytes(32).toString('hex')
  const origin = 'https://voto.example'
  const server = qrServer({ origin, gameOrigin: 'https://game.example', password })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  const local = 'http://127.0.0.1:' + server.address().port
  const send = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (url, opts) => send(String(url).replace(origin, local), opts))
  await assert.rejects(createAudienceSession(origin, 'invalid'))
  const session = { ...await createAudienceSession(origin, password), serviceUrl: origin }
  const viewer = channel => ({ channel, identity: randomBytes(32).toString('hex'),
    token: new URLSearchParams(new URL(session.joinUrls[channel]).hash.slice(1)).get('invito') })
  const post = (cmd, data) => fetch(local + '/api/arkamon-votes/' + session.sessionId + '/' + cmd, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  })
  const npc = viewer('npc'), boss = viewer('boss')
  const watch = async client => {
    const reader = (await post('watch', client)).body.pipeThrough(new TextDecoderStream()).getReader()
    return async () => JSON.parse((await reader.read()).value)
  }
  const publicEvent = await watch(npc), privateEvent = await watch(boss)
  assert.equal(await publicEvent(), null)
  assert.equal(await privateEvent(), null)
  assert.equal((await post('watch', viewer('boss'))).status, 403)
  const request = { turnKey: 'one', channel: 'npc', trainer: { kind: 'NPC', name: 'Allenatore' },
    pokemon: { name: 'Arka', level: 8, speciesId: 1, instanceId: 'test' }, durationSeconds: 30, fallbackIndex: 0,
    options: [0, 1, 2].map(index => ({ index, name: 'Mossa', type: 'Acqua', description: '', moveId: index + 1,
      uses: { remaining: index === 2 ? 0 : 1, max: 1 } })) }
  const { round } = await openAudienceRound(session, request)
  assert.equal((await publicEvent()).id, round.id)
  assert.equal(await privateEvent(), null)
  assert.equal((await post('vote', { ...npc, roundId: round.id, index: 2 })).status, 409)
  for (const index of [0, 1]) assert.equal((await post('vote', { ...npc, roundId: round.id, index })).status, 200)
  const result = await controlAudienceSession(session, 'close', round.id)
  assert.deepEqual(result.round.counts, [0, 1, 0])
  assert.equal(result.round.winnerIndex, 1)
  assert.equal((await openAudienceRound(session, request)).round.status, 'closed')
  assert.equal(await publicEvent(), null)
  assert.equal(await privateEvent(), null)
  const guest = await openAudienceRound(session, { ...request, turnKey: 'two', channel: 'boss', trainer: { name: 'Boss', kind: 'Capopalestra' } })
  assert.equal(await publicEvent(), null)
  assert.equal((await privateEvent()).id, guest.round.id)
  assert.equal((await post('vote', { ...npc, roundId: guest.round.id, index: 0 })).status, 409)
  await post('vote', { ...boss, roundId: guest.round.id, index: 0 })
  assert.equal((await getAudienceHost(session)).round.resolution, 'guest')
  await controlAudienceSession(session, 'revoke-guest')
  assert.equal((await post('watch', boss)).status, 403)
  await controlAudienceSession(session, 'end')
  await assert.rejects(getAudienceHost(session))
})
