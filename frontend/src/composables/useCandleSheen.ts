/**
 * 极轻量鼠标烛光漫反射坐标追踪（仅桌面鼠标触发，移动端零开销）。
 */
export function onCandleMove(event: PointerEvent): void {
  if (event.pointerType !== 'mouse') return
  const el = event.currentTarget as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const x = Math.round(((event.clientX - rect.left) / rect.width) * 100)
  const y = Math.round(((event.clientY - rect.top) / rect.height) * 100)
  el.style.setProperty('--mx', `${x}%`)
  el.style.setProperty('--my', `${y}%`)
}
