import { characterBase, type Portrait } from './catalog'

export interface SpineViewport {
  x: number
  y: number
  width: number
  height: number
  padLeft: number
  padRight: number
  padTop: number
  padBottom: number
}

export interface SpinePlayer {
  paused: boolean
  play(): void
  pause(): void
  stopRendering?(): void
  dispose(): void
  canvas?: HTMLCanvasElement | null
  context?: { gl: WebGLRenderingContext } | null
  sceneRenderer?: {
    camera: {
      position: { x: number; y: number }
      zoom: number
    }
  } | null
  currentViewport?: Partial<SpineViewport>
  previousViewport?: Partial<SpineViewport>
  config?: { viewport?: Record<string, unknown> }
  drawFrame?(requestNextFrame?: boolean): void
  animationState: {
    setAnimation(track: number, name: string, loop: boolean): void
    addAnimation(track: number, name: string, loop: boolean, delay: number): void
    addListener(listener: { complete(entry: { trackIndex: number; animation: { name: string } }): void }): void
  }
}
export interface SpineRuntime {
  SpinePlayer: new (host: HTMLElement, config: Record<string, unknown>) => SpinePlayer
}

const pending = new Map<string, Promise<SpineRuntime>>()
export function loadSpineRuntime(version: Portrait['runtime']): Promise<SpineRuntime> {
  const existing = pending.get(version)
  if (existing) return existing
  const promise = new Promise<SpineRuntime>((resolve, reject) => {
    const filename = version === '4.2' ? 'spine-player-4.2' : 'spine-player'
    const script = document.createElement('script')
    script.src = `${characterBase}runtime/${filename}.js`
    script.onload = () => {
      const globals = window as unknown as { spine?: SpineRuntime; spine_4_1_54?: SpineRuntime }
      const runtime = version === '4.2' ? globals.spine : globals.spine_4_1_54
      if (runtime?.SpinePlayer) resolve(runtime)
      else { script.remove(); reject(new Error('立绘播放器不可用')) }
    }
    script.onerror = () => { script.remove(); reject(new Error('立绘播放器载入失败')) }
    // Controls and loading overlays are disabled; the stage owns canvas sizing and styles.
    document.head.append(script)
  }).catch(error => { pending.delete(version); throw error })
  pending.set(version, promise)
  return promise
}
