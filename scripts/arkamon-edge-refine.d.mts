export const EDGE_REFINE_VERSION: number
export const GUIDE_SIGMA: number
export const GUIDED_RADIUS: number
export const GUIDED_EPS: number
export const EDGE_RADIUS: number
export const CHOKE: readonly [number, number]
export const HALO_RADIUS: number
export const HALO_THRESHOLD: number
export const PURE_GUIDE: number
export const SCREEN_MIN: number
export const HALO_MIX: number
export const HALO_AUTHORED: number
export const OPAQUE: number
export type Screen = 'green' | 'blue' | 'magenta'
export function screenExcess(r: number, g: number, b: number, screen: Screen): number
export function despill(r: number, g: number, b: number, screen: Screen): [number, number, number]
export function refineEdges(options: {
  base: Uint8Array | Uint8ClampedArray
  video: Uint8Array | Uint8ClampedArray
  videoChannels?: 3 | 4
  low: Uint8Array | Uint8ClampedArray
  width: number
  height: number
  lowWidth: number
  lowHeight: number
  screen: Screen
  keepBody?: boolean
}): void
