// Contorni HD delle animazioni degli Arkamon (14 dicembre 2026).
//
// La maschera d'autore delle animazioni è grande quanto la cella della pagina
// (circa un terzo del video originale): ingrandita, il contorno diventa a
// scalini e porta con sé l'alone chiaro/verdastro che il video ha attorno alla
// linea nera. Qui la maschera resta la regola (glow, effetti, buchi, corpi
// verdi), ma sui bordi netti fra corpo e fondo l'alpha segue il video HD:
//
// 1. guida = eccesso del colore dello schermo nel video HD (sfocato appena);
// 2. filtro guidato veloce (He & Sun 2015): sulla griglia della maschera si
//    stima alpha ≈ A·guida + B in finestre 5×5, poi A e B si ingrandiscono;
// 3. vale solo dove la finestra 7×7 contiene sia corpo pieno sia fondo vuoto
//    (bordi netti): i bagliori semitrasparenti restano quelli d'autore;
// 4. alone: un pixel di bordo mescolato allo schermo (almeno il 15% del suo
//    eccesso, così i grigi e i bianchi azzurrati del corpo non contano) e più
//    chiaro della linea più scura vicina (entro 3 pixel) è un riflesso del
//    video, non del personaggio; lo schermo puro (eccesso vicino a quello
//    massimo dei dintorni) resta vuoto;
// 5. dove la maschera d'autore è piena anche attorno (3×3) l'alpha non scende:
//    il bordo cambia solo vicino al contorno d'autore, mai dentro il corpo
//    (15 dicembre 2026: le ali e le zampe di Zoorian si bucavano);
// 6. colore dei bordi: il video HD senza la dominante dello schermo.
//
// Le specie con corpo verde su schermo verde (`keepBody`) usano solo i punti
// 1–3 e 5: il loro colore di bordo resta quello della maschera.
//
// Lo stesso algoritmo serve alle pagine precalcolate (scripts/desktop/hd.mjs)
// e alla composizione software del gioco (detailPixels.ts); detailGpu.ts ne è
// la versione per la scheda video.

export const EDGE_REFINE_VERSION = 2
export const GUIDE_SIGMA = 0.8
export const GUIDED_RADIUS = 2
export const GUIDED_EPS = 1e-3
// The hard-edge test looks one pixel further, so the whole authored halo is covered.
export const EDGE_RADIUS = 3
export const CHOKE = /** @type {const} */ ([0.05, 0.95])
export const HALO_RADIUS = 3
export const HALO_THRESHOLD = 40
export const PURE_GUIDE = 0.03
export const SCREEN_MIN = 0.25
export const HALO_MIX = 0.15
export const HALO_AUTHORED = 0.95
export const OPAQUE = 235

const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b

/** Positive screen-colour excess of one RGB pixel, 0..255. */
export function screenExcess(r, g, b, screen) {
  const value = screen === 'green' ? g - Math.max(r, b) : screen === 'blue' ? b - Math.max(r, g) : Math.min(r, b) - g
  return value > 0 ? value : 0
}

/** Remove the screen colour, as the converter does on keyed edges. */
export function despill(r, g, b, screen) {
  if (screen === 'green') return [r, Math.min(g, Math.max(r, b)), b]
  if (screen === 'blue') return [r, g, Math.min(b, Math.max(r, g))]
  const spill = Math.max(Math.min(r, b) - g, 0)
  return [r - spill, g, b - spill]
}

function gaussian(src, w, h, sigma) {
  const radius = Math.ceil(sigma * 2.5)
  const kernel = new Float32Array(2 * radius + 1)
  let sum = 0
  for (let i = -radius; i <= radius; i++) sum += kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma))
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0
    for (let k = -radius; k <= radius; k++) v += kernel[k + radius] * src[y * w + Math.min(w - 1, Math.max(0, x + k))]
    tmp[y * w + x] = v
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0
    for (let k = -radius; k <= radius; k++) v += kernel[k + radius] * tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]
    out[y * w + x] = v
  }
  return out
}

/** Mean over a (2r+1)² window, replicating the border like OpenCV. */
function box(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0
    for (let k = -r; k <= r; k++) v += src[y * w + Math.min(w - 1, Math.max(0, x + k))]
    tmp[y * w + x] = v / n
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0
    for (let k = -r; k <= r; k++) v += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]
    out[y * w + x] = v / n
  }
  return out
}

function extreme(src, w, h, r, pick) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = src[y * w + x]
    for (let k = -r; k <= r; k++) { const s = src[y * w + Math.min(w - 1, Math.max(0, x + k))]; v = pick(v, s) }
    tmp[y * w + x] = v
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = tmp[y * w + x]
    for (let k = -r; k <= r; k++) { const s = tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]; v = pick(v, s) }
    out[y * w + x] = v
  }
  return out
}

/** Sample a low-resolution plane at the centre of a high-resolution pixel. */
function bilinear(plane, lw, lh, u, v) {
  const x = Math.min(lw - 1, Math.max(0, u)), y = Math.min(lh - 1, Math.max(0, v))
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(lw - 1, x0 + 1), y1 = Math.min(lh - 1, y0 + 1)
  const fx = x - x0, fy = y - y0
  const a = plane[y0 * lw + x0] + (plane[y0 * lw + x1] - plane[y0 * lw + x0]) * fx
  const b = plane[y1 * lw + x0] + (plane[y1 * lw + x1] - plane[y1 * lw + x0]) * fx
  return a + (b - a) * fy
}

/**
 * Refine the outline of an upscaled matte in place.
 * @param {Uint8Array|Uint8ClampedArray} base RGBA, straight alpha, width×height: the upscaled
 *   matte, whose opaque interior has already received the video colour.
 * @param {Uint8Array|Uint8ClampedArray} video RGB (3 channels) or RGBA (4), width×height, the
 *   same area of the original video.
 * @param {Uint8Array|Uint8ClampedArray} low RGBA, straight alpha, lowWidth×lowHeight: the
 *   authored matte cell at its native size.
 */
export function refineEdges({ base, video, videoChannels = 3, low, width: w, height: h, lowWidth: lw, lowHeight: lh, screen, keepBody = false }) {
  const n = w * h
  const raw = new Float32Array(n)
  for (let i = 0, j = 0; i < n; i++, j += videoChannels) raw[i] = screenExcess(video[j], video[j + 1], video[j + 2], screen) / 255
  const guide = gaussian(raw, w, h, GUIDE_SIGMA)

  // Guide averaged over the footprint of every matte pixel (area resampling).
  const sx = w / lw, sy = h / lh
  const integral = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += guide[y * w + x]
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row
    }
  }
  const lowGuide = new Float32Array(lw * lh), alpha = new Float32Array(lw * lh)
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.min(w, Math.round((x + 1) * sx)))
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.min(h, Math.round((y + 1) * sy)))
    const s = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0]
    lowGuide[y * lw + x] = s / ((x1 - x0) * (y1 - y0))
    alpha[y * lw + x] = low[(y * lw + x) * 4 + 3] / 255
  }

  const r = GUIDED_RADIUS
  const products = new Float32Array(lw * lh), squares = new Float32Array(lw * lh)
  for (let i = 0; i < lw * lh; i++) { products[i] = lowGuide[i] * alpha[i]; squares[i] = lowGuide[i] * lowGuide[i] }
  const mI = box(lowGuide, lw, lh, r), mp = box(alpha, lw, lh, r), mIp = box(products, lw, lh, r), mII = box(squares, lw, lh, r)
  const slope = new Float32Array(lw * lh), offset = new Float32Array(lw * lh), weight = new Float32Array(lw * lh)
  for (let i = 0; i < lw * lh; i++) {
    slope[i] = (mIp[i] - mI[i] * mp[i]) / (mII[i] - mI[i] * mI[i] + GUIDED_EPS)
    offset[i] = mp[i] - slope[i] * mI[i]
  }
  const A = box(slope, lw, lh, 1), B = box(offset, lw, lh, 1)
  const high = extreme(alpha, lw, lh, EDGE_RADIUS, Math.max), floor = extreme(alpha, lw, lh, EDGE_RADIUS, Math.min)
  for (let i = 0; i < lw * lh; i++) {
    weight[i] = Math.min(1, Math.max(0, (high[i] - 0.85) / 0.1)) * Math.min(1, Math.max(0, (0.15 - floor[i]) / 0.1))
  }

  // Interno pieno della maschera d'autore (3×3 pieni): il bordo HD non ci apre buchi.
  const solid = extreme(alpha, lw, lh, 1, Math.min)
  const floorAt = new Float32Array(n)
  const refined = new Float32Array(n), authored = new Float32Array(n), zone = new Uint8Array(n)
  const [lo, hi] = CHOKE
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / sy - 0.5
    for (let x = 0; x < w; x++) {
      const i = y * w + x, u = (x + 0.5) / sx - 0.5
      const original = base[i * 4 + 3] / 255
      authored[i] = original
      const wt = bilinear(weight, lw, lh, u, v)
      if (wt <= 0) { refined[i] = original; continue }
      let a = bilinear(A, lw, lh, u, v) * guide[i] + bilinear(B, lw, lh, u, v)
      a = Math.min(1, Math.max(0, (a - lo) / (hi - lo)))
      a = a * a * (3 - 2 * a)
      floorAt[i] = Math.min(1, Math.max(0, (bilinear(solid, lw, lh, u, v) - 0.9) / 0.1))
      refined[i] = Math.max(floorAt[i], original + wt * (a - original))
      zone[i] = 1
    }
  }

  if (keepBody) {
    // Green bodies: alpha only. New edge pixels borrow the nearest matte colour.
    for (let i = 0; i < n; i++) {
      if (!zone[i]) continue
      const value = Math.round(refined[i] * 255)
      if (value > 0 && base[i * 4 + 3] === 0) {
        const x = i % w, y = (i - x) / w
        let sr = 0, sg = 0, sb = 0, sa = 0
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx, yy = y + dy
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
          const k = (yy * w + xx) * 4, wa = base[k + 3]
          sr += base[k] * wa; sg += base[k + 1] * wa; sb += base[k + 2] * wa; sa += wa
        }
        if (sa) { base[i * 4] = sr / sa; base[i * 4 + 1] = sg / sa; base[i * 4 + 2] = sb / sa }
      }
      base[i * 4 + 3] = value
    }
    return
  }

  // Darkest pure foreground pixel nearby: the outline that a halo must not outshine.
  const darkest = new Float32Array(n)
  for (let i = 0, j = 0; i < n; i++, j += videoChannels) {
    darkest[i] = guide[i] < PURE_GUIDE && base[i * 4 + 3] / 255 > 0.9 ? luma(video[j], video[j + 1], video[j + 2]) : 1e4
  }
  const outline = extreme(darkest, w, h, HALO_RADIUS, Math.min)
  // Pure screen stays transparent: the screen excess nearby is the keyer's reference.
  const screenNear = extreme(raw, w, h, HALO_RADIUS, Math.max)
  for (let i = 0, j = 0; i < n; i++, j += videoChannels) {
    if (!zone[i]) continue
    const [dr, dg, db] = despill(video[j], video[j + 1], video[j + 2], screen)
    let a = refined[i]
    const mixed = screenNear[i] > SCREEN_MIN ? raw[i] / screenNear[i] : 0
    // L'alone sta dalla parte del fondo: dove la maschera d'autore era già piena è corpo.
    if (mixed >= HALO_MIX && authored[i] < HALO_AUTHORED) a *= 1 - Math.min(1, Math.max(0, (luma(dr, dg, db) - outline[i] - HALO_THRESHOLD) / 40))
    if (screenNear[i] > SCREEN_MIN) a *= Math.min(1, Math.max(0, (0.9 * screenNear[i] - raw[i]) / (0.15 * screenNear[i])))
    a = Math.max(a, floorAt[i])
    const value = Math.round(a * 255)
    base[i * 4 + 3] = value
    const vr = video[j], vg = video[j + 1], vb = video[j + 2]
    const spill = screenSpill(vr, vg, vb, screen)
    const known = screenSpill(base[i * 4], base[i * 4 + 1], base[i * 4 + 2], screen)
    const spilled = spill > 12 && spill > Math.max(0, known) + 12
    if (value >= OPAQUE && !spilled) { base[i * 4] = vr; base[i * 4 + 1] = vg; base[i * 4 + 2] = vb }
    else { base[i * 4] = dr; base[i * 4 + 1] = dg; base[i * 4 + 2] = db }
  }
}

/** Signed spill, as in the existing interior rule. */
function screenSpill(r, g, b, screen) {
  return screen === 'green' ? g - Math.max(r, b) : screen === 'blue' ? b - Math.max(r, g) : Math.min(r, b) - g
}
