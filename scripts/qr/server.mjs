import { createServer } from 'node:http'
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { validateAudienceRoundRequest } from '../../src/audience/audienceApi.ts'

const key = () => randomBytes(32).toString('hex')
const equal = (a, b) => typeof a === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b)
  && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const html = readFileSync(new URL('./phone.html', import.meta.url))
const script = readFileSync(new URL('./phone.js', import.meta.url))
const available = (round, i) => round.options.some(o => o.index === i && o.uses?.remaining !== 0)

function finish(session, cancel = false) {
  const r = session.round
  if (r?.status !== 'open') return
  clearTimeout(session.timer)
  r.closedAt = Date.now()
  const top = Math.max(...r.counts)
  if (cancel || (!top && r.channel === 'boss')) r.status = 'cancelled'
  else {
    r.status = 'closed'
    const best = r.options.filter(o => available(r, o.index) && r.counts[o.index] === top)
    r.winnerIndex = top ? best[randomInt(best.length)].index : r.fallbackIndex
    r.resolution = r.channel === 'boss' ? 'guest' : !top ? 'no-votes' : best.length > 1 ? 'tie' : 'majority'
  }
  broadcast(session)
}

function sendTurn(session, stream) {
  const r = session.round
  const turn = r?.channel === stream.channel && r.status === 'open' ? {
    id: r.id, name: r.pokemon.name, options: r.options, remaining: Math.max(0, r.deadlineAt - Date.now()),
    selected: session.votes.get(stream.identity),
  } : null
  if (!stream.res.write(JSON.stringify(turn) + '\n')) stream.res.end()
}
function broadcast(session) {
  for (const stream of session.streams) sendTurn(session, stream)
}
function snapshot(s) {
  return { sessionId: s.sessionId, expiresAt: s.expiresAt, serverNow: Date.now(), round: s.round,
    participants: { npc: new Set([...s.streams].filter(v => v.channel === 'npc').map(v => v.identity)).size, boss: Number(!!s.owner) },
    guest: { protocol: 'private-guest-v1', claimed: !!s.owner, generation: s.generation, revoked: s.revoked, expiresAt: s.expiresAt },
    joinUrls: { npc: s.link + 'npc&invito=' + s.npc, boss: s.link + 'boss&invito=' + s.boss } }
}

// One live event per process. No database, file writes, public tokens in URLs or spectator polling.
export function qrServer({ origin, gameOrigin, password }) {
  if (!password || password.length < 16 || !origin || new URL(origin).origin !== origin ||
    !gameOrigin || new URL(gameOrigin).origin !== gameOrigin ||
    !(origin.startsWith('https://') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)))
    throw Error('Configura QR_ORIGIN, QR_GAME_ORIGIN e QR_PASSWORD (almeno 16 caratteri).')
  let session
  function end() {
    if (!session) return
    clearTimeout(session.timer)
    for (const { res } of session.streams) res.end()
    session = undefined
  }
  const heartbeat = setInterval(() => {
    if (!session) return
    if (Date.now() >= session.expiresAt) return end()
    for (const { res } of session.streams) if (!res.write('\n')) res.end()
  }, 25000)
  heartbeat.unref()
  const server = createServer(async (req, res) => {
    const reply = (status, obj) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(obj))
    }
    const fail = (status = 400, error = 'Richiesta non valida.') => reply(status, { error })
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    try {
      const caller = req.headers.origin
      if (caller && caller !== origin && caller !== gameOrigin) return fail(403)
      if (caller) res.setHeader('Access-Control-Allow-Origin', caller)
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Max-Age': '600' })
        return res.end()
      }
      if (req.method === 'GET' && (/^\/giochi\/arkamon\/vota\/[a-f0-9]{16}$/.test(req.url) || req.url === '/phone.js')) {
        const js = req.url === '/phone.js'
        res.writeHead(200, { 'Content-Type': (js ? 'text/javascript' : 'text/html') + '; charset=utf-8' })
        return res.end(js ? script : html)
      }
      const match = /^\/api\/arkamon-votes(?:\/([a-f0-9]{16})\/(host|round|watch|vote))?$/.exec(req.url)
      if (!match) return fail(404)
      const [, id, command] = match
      let body = {}
      if (req.method === 'POST') {
        if (!req.headers['content-type']?.startsWith('application/json')) return fail(415)
        req.setEncoding('utf8')
        let data = ''
        for await (const chunk of req) {
          data += chunk
          if (data.length > 24000) return fail(413)
        }
        body = JSON.parse(data)
      } else if (command !== 'host' || req.method !== 'GET') return fail(405)
      if (session && session.expiresAt <= Date.now()) end()
      if (!id) {
        if (!equal(body.password, password)) return fail(403, 'Password errata.')
        if (session) return fail(409, 'Sessione già attiva. Chiudila prima di crearne un’altra.')
        const sessionId = key().slice(0, 16)
        session = { sessionId, expiresAt: Date.now() + 12 * 3600000, streams: new Set(), votes: new Map(),
          host: key(), npc: key(), boss: key(), generation: 1, revoked: false, round: null, turns: new Set(),
          link: origin + '/giochi/arkamon/vota/' + sessionId + '#canale=' }
        return reply(200, { ...snapshot(session), hostToken: session.host })
      }
      const s = session
      if (!s || id !== s.sessionId) return fail(410, 'Sessione terminata.')
      const r = s.round
      if (r?.status === 'open' && Date.now() >= r.deadlineAt) finish(s)
      if (command === 'watch' || command === 'vote') {
        const { channel, token, identity, index } = body
        if (!['npc', 'boss'].includes(channel) || !equal(token, s[channel]) || !/^[a-f0-9]{64}$/.test(identity) || typeof identity !== 'string') return fail(403)
        if (channel === 'boss' && (s.revoked || (s.owner && !equal(identity, s.owner)))) return fail(403)
        if (command === 'watch') {
          if (s.streams.size >= 1000) return fail(429)
          if (channel === 'boss') s.owner = identity
          const stream = { channel, identity, res }
          res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no' })
          s.streams.add(stream)
          res.on('close', () => s.streams.delete(stream))
          return sendTurn(s, stream)
        }
        if (r?.status !== 'open' || r.channel !== channel || r.id !== body.roundId || !available(r, index)
          || ![...s.streams].some(v => v.channel === channel && v.identity === identity)) return fail(409)
        const old = s.votes.get(identity)
        if (old === undefined && s.votes.size >= 2000) return fail(429)
        if (old !== undefined) r.counts[old]--
        s.votes.set(identity, index)
        r.counts[index]++
        if (channel === 'boss') finish(s)
        return reply(200, { index })
      }
      if (!equal(req.headers.authorization, 'Bearer ' + s.host)) return fail(403)
      if (command === 'round') {
        const request = validateAudienceRoundRequest(body)
        if (request.turnKey === r?.turnKey) return reply(200, snapshot(s))
        if (r?.status === 'open' || s.turns.has(request.turnKey) || s.turns.size >= 10000 || (request.channel === 'boss' && s.revoked)) return fail(409)
        s.turns.add(request.turnKey)
        s.votes.clear()
        const openedAt = Date.now(), duration = request.durationSeconds * 1000
        s.round = { ...request, openedAt, deadlineAt: openedAt + duration, id: key().slice(0, 16),
          status: 'open', closedAt: null, counts: [0, 0, 0], winnerIndex: null, resolution: null }
        s.timer = setTimeout(() => finish(s), duration)
        broadcast(s)
      } else if (req.method === 'POST') {
        if (['close', 'cancel'].includes(body.action)) {
          if (!r || body.roundId !== r.id) return fail(409)
          finish(s, body.action === 'cancel')
        } else if (['renew-guest', 'revoke-guest'].includes(body.action)) {
          if (r?.channel === 'boss') finish(s, true)
          for (const v of s.streams) if (v.channel === 'boss') v.res.end()
          s.owner = null
          s.revoked = body.action === 'revoke-guest'
          s.boss = key()
          s.generation++
        } else if (body.action === 'end') {
          finish(s, true)
          end()
        } else return fail()
      }
      reply(200, snapshot(s))
    } catch { if (!res.headersSent) fail(); else res.end() }
  })
  server.on('close', () => { clearInterval(heartbeat); end() })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { QR_ORIGIN: origin, QR_GAME_ORIGIN: gameOrigin, QR_PASSWORD: password } = process.env
  qrServer({ origin, gameOrigin, password }).listen(3070, '127.0.0.1', () => console.log('Servizio QR pronto sulla porta 3070.'))
}
