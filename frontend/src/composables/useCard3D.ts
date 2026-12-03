/**
 * 复刻 simeydotme (pokemon-cards-css / hover-tilt) 与 Inspira UI 3DCard 的轻幅 3D 透视倾角追踪。
 * 仅桌面鼠标触发，移动端触控零开销，并遵循 prefers-reduced-motion。
 */
export function onCard3DMove(event: PointerEvent, maxDeg = 5.5): void {
  if (event.pointerType !== 'mouse') return
  const el = event.currentTarget as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const px = (event.clientX - rect.left) / rect.width
  const py = (event.clientY - rect.top) / rect.height
  const rx = ((0.5 - py) * maxDeg * 2).toFixed(2)
  const ry = ((px - 0.5) * maxDeg * 2).toFixed(2)
  el.style.setProperty('--mx', `${Math.round(px * 100)}%`)
  el.style.setProperty('--my', `${Math.round(py * 100)}%`)
  el.style.setProperty('--rx', `${rx}deg`)
  el.style.setProperty('--ry', `${ry}deg`)
}

export function onCard3DLeave(event: PointerEvent): void {
  const el = event.currentTarget as HTMLElement | null
  if (!el) return
  el.style.setProperty('--rx', '0deg')
  el.style.setProperty('--ry', '0deg')
}
