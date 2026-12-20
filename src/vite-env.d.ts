/// <reference types="vite/client" />

declare module 'virtual:desktop-hd' {
  export type HdLayout = [width: number, height: number, columns: number, capacity: number,
    left: number, top: number, logicalWidth: number, logicalHeight: number, cropWidth: number, cropHeight: number, dir: string]
  const layouts: Record<string, HdLayout | undefined> | null
  export default layouts
}

interface ImportMetaEnv {
  /** Tiny generated build constant; the full game and asset catalogs stay out of assetUrl. */
  readonly VITE_LOCAL_FRONT_SPRITE_IDS: readonly number[]
}

declare module 'virtual:arkamon-runtime-pages' {
  export const battleFits: Readonly<Record<number, readonly [zoom: number, shiftPercent: number] | undefined>>
  type PackedNativePage = [fileToken: string, frameCount: number, columns: number]
  /** Comma-separated legacy tokens, or ! followed by eight-byte hashes in base64url. */
  type PackedNativeGrid = [capacity: number, columns: number, fileTokens: string]
  export type PackedNativeClip = [frameWidth: number, frameHeight: number, frameCount: number, fps: number, pages: PackedNativePage[] | PackedNativeGrid]
  export type PackedNativeUniformView = [grid: [frameWidth: number, frameHeight: number, frameCount: number, fps: number, capacity: number, columns: number], fileTokens: string]
  type PackedNativeView = (PackedNativeClip | null)[] | PackedNativeUniformView
  const sets: Record<string, [front: PackedNativeView | null, back?: PackedNativeView | null] | undefined>
  export default sets
}

declare module 'virtual:arkamon-detail' {
  export interface DetailGeometry {
    // Crop in video pixels and its exact destination inside the padded page cell.
    crop: [number, number, number, number]
    rect: [number, number, number, number]
    screen: 'green' | 'blue' | 'magenta'
    hash: string
    /** Green body on a green screen: refine the outline alpha, keep the matte colour. */
    keepBody?: boolean
  }
  const clips: Record<string, DetailGeometry | undefined>
  export default clips
}
