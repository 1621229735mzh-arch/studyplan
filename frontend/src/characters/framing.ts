import type { SpinePlayer, SpineViewport } from './runtime'

export interface PixelBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export interface CameraSnapshot {
  x: number
  y: number
  zoom: number
}

export interface FramingPadding {
  left?: number
  right?: number
  top?: number
  bottom?: number
}

const DEFAULT_PADDING: Required<FramingPadding> = {
  left: 0.04,
  right: 0.04,
  top: 0.05,
  bottom: 0.04
}

/**
 * 扫描 WebGL readPixels 返回的 RGBA 像素（原点在画布左下角，Y 向上，与 Spine 世界坐标一致），
 * 提取人物实际可见像素的紧凑包围盒，自动剔除 Spine 骨骼中透明留白与冗余边距。
 */
export function scanOpaquePixelBounds(
  pixels: Uint8Array,
  width: number,
  height: number,
  alphaThreshold = 28
): PixelBounds | null {
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) return null
  const step = Math.max(1, Math.floor(Math.max(width, height) / 360))
  let minX = width
  let maxX = -1
  let minY = height
  let maxY = -1

  for (let y = 0; y < height; y += step) {
    const rowOffset = y * width * 4
    for (let x = 0; x < width; x += step) {
      if (pixels[rowOffset + x * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) return null
  return {
    minX: Math.max(0, minX - step),
    maxX: Math.min(width - 1, maxX + step),
    minY: Math.max(0, minY - step),
    maxY: Math.min(height - 1, maxY + step)
  }
}

/**
 * 根据 Frame 0 实测可见像素包围盒与当前相机投影参数，反算精确居中的 Spine 世界坐标视口。
 */
export function computeFittedViewport(
  bounds: PixelBounds,
  camera: CameraSnapshot,
  canvasWidth: number,
  canvasHeight: number,
  padding: FramingPadding = DEFAULT_PADDING
): SpineViewport | null {
  if (canvasWidth <= 0 || canvasHeight <= 0 || !Number.isFinite(camera.zoom) || camera.zoom <= 0) {
    return null
  }
  const pixelW = bounds.maxX - bounds.minX + 1
  const pixelH = bounds.maxY - bounds.minY + 1
  if (pixelW < 4 || pixelH < 4) return null

  const worldX = camera.x + (bounds.minX - canvasWidth / 2) * camera.zoom
  const worldY = camera.y + (bounds.minY - canvasHeight / 2) * camera.zoom
  const worldW = pixelW * camera.zoom
  const worldH = pixelH * camera.zoom

  const padLeft = worldW * (padding.left ?? DEFAULT_PADDING.left)
  const padRight = worldW * (padding.right ?? DEFAULT_PADDING.right)
  const padTop = worldH * (padding.top ?? DEFAULT_PADDING.top)
  const padBottom = worldH * (padding.bottom ?? DEFAULT_PADDING.bottom)

  return {
    x: worldX,
    y: worldY,
    width: worldW,
    height: worldH,
    padLeft,
    padRight,
    padTop,
    padBottom
  }
}

/**
 * 在 SpinePlayer 首次渲染就绪时，同步执行一次离屏帧测量并将相机精准缩放、居中到人物真实轮廓。
 * 若运行在无 WebGL 环境的单测 Mock 或隐藏容器下则安全跳过。
 */
export function autoFitSpinePlayerViewport(player: SpinePlayer): boolean {
  if (!player.drawFrame || !player.canvas || !player.context?.gl || !player.sceneRenderer?.camera || !player.currentViewport) {
    return false
  }
  try {
    // SpinePlayer 初始 previousViewport 为空对象 {}，首帧过渡插值会让 camera 变成 NaN；
    // 先清空 previousViewport，再用宽容初始视口渲染首帧以读取真实可见像素轮廓。
    player.previousViewport = undefined
    player.drawFrame(false)
    const canvas = player.canvas
    const width = canvas.width
    const height = canvas.height
    if (width < 16 || height < 16) return false

    const gl = player.context.gl
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)

    const bounds = scanOpaquePixelBounds(pixels, width, height)
    if (!bounds) return false

    const cam = player.sceneRenderer.camera
    const fitted = computeFittedViewport(
      bounds,
      { x: cam.position.x, y: cam.position.y, zoom: cam.zoom },
      width,
      height
    )
    if (!fitted) return false

    // 同步写入当前视口并清空旧视口，避免首帧出现缩放缓动跳变
    Object.assign(player.currentViewport, fitted)
    player.previousViewport = undefined
    if (player.config?.viewport) {
      Object.assign(player.config.viewport, fitted)
    }
    // 立即按居中适配后的视口重绘首帧，用户直接看到精准居中的最终画面
    player.drawFrame(false)
    return true
  } catch {
    return false
  }
}
