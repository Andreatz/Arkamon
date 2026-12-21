const statusLine = document.querySelector('p')
const choices = document.querySelector('main')
const clock = document.querySelector('time')
const id = location.pathname.split('/').pop()
const hash = new URLSearchParams(location.hash.slice(1))
const channel = hash.get('canale')
const token = hash.get('invito')
const key = 'arkamon-qr-' + id
const identity = localStorage.getItem(key) || Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
localStorage.setItem(key, identity)
const send = (action, data) => fetch('/api/arkamon-votes/' + id + '/' + action, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ channel, identity, token, ...data }),
})
document.querySelector('header').append(channel === 'boss' ? ' · OSPITE' : ' · PUBBLICO')
let current, countdown, submitting
function render(turn) {
  current = turn
  clearInterval(countdown)
  choices.replaceChildren()
  clock.textContent = ''
  document.querySelector('h1').textContent = turn?.name ?? 'In attesa del turno'
  statusLine.textContent = turn ? (turn.selected !== undefined ? 'Voto registrato' : 'Scegli una mossa') : 'Puoi lasciare aperta questa pagina.'
  if (!turn) return
  const deadline = Date.now() + turn.remaining
  const tick = () => { clock.textContent = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' s' }
  tick()
  countdown = setInterval(tick, 500)
  for (const move of turn.options) {
    const button = document.createElement('button')
    button.disabled = move.uses?.remaining === 0
    button.setAttribute('aria-pressed', String(turn.selected === move.index))
    button.textContent = move.name + (move.uses ? ' · ' + move.uses.remaining + '/' + move.uses.max : '')
    const description = document.createElement('small')
    description.textContent = move.type + ' · ' + move.description
    button.append(description)
    button.onclick = async () => {
      if (submitting) return
      submitting = true
      try {
        const response = await send('vote', { roundId: turn.id, index: move.index })
        if (!response.ok) throw Error()
        if (current !== turn) return
        for (const el of choices.children) el.setAttribute('aria-pressed', String(el === button))
        statusLine.textContent = 'Voto registrato · ' + move.name
      } catch {
        if (current === turn) statusLine.textContent = 'Voto non registrato. Riprova.'
      } finally { submitting = false }
    }
    choices.append(button)
  }
}

async function watch() {
  let retry = 1000
  for (;;) {
    try {
      const response = await send('watch')
      if ([403, 410].includes(response.status)) {
        statusLine.textContent = 'Invito non valido, già assegnato o scaduto.'
        return
      }
      if (!response.ok) throw Error()
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let pending = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        retry = 1000
        const lines = (pending + value).split('\n')
        pending = lines.pop()
        for (const line of lines) if (line) render(JSON.parse(line))
      }
    } catch { /* Il turno corrente viene ripristinato alla riconnessione. */ }
    render(null)
    statusLine.textContent = 'Riconnessione…'
    await new Promise(resolve => setTimeout(resolve, retry))
    retry = Math.min(30000, retry * 2)
  }
}
void watch()
