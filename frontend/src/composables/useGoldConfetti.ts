/**
 * 复刻 Magic UI / canvas-confetti 的物理礼花引擎（零依赖、古典炼金鎏金箔片配色）。
 * 仅在当日任务全部清零（首次跃迁至「今日圆满」）时短暂绽放 2 秒并自动销毁画布。
 */

interface FoilParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  vRot: number
  tilt: number
  vTilt: number
  shape: 'foil' | 'diamond'
  life: number
  maxLife: number
}

const PALETTE = ['#fff3c8', '#e6c274', '#c8943c', '#d8b05c', '#6db58e', '#c45862']

export function burstGoldConfetti(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof requestAnimationFrame === 'undefined') return
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '4500'
  })

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  canvas.width = Math.max(1, Math.round(w * dpr))
  canvas.height = Math.max(1, Math.round(h * dpr))

  const ctx = canvas.getContext?.('2d')
  if (!ctx) return
  document.body.appendChild(canvas)

  const originX = w * 0.48
  const originY = Math.min(200, h * 0.24)
  const particles: FoilParticle[] = []

  for (let i = 0; i < 64; i++) {
    const spreadAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.65
    const speed = 260 + Math.random() * 440
    particles.push({
      x: originX + (Math.random() - 0.5) * 140,
      y: originY + (Math.random() - 0.5) * 24,
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed - 60,
      size: 4 + Math.random() * 5.5,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 8,
      tilt: Math.random() * Math.PI,
      vTilt: 4 + Math.random() * 7,
      shape: Math.random() > 0.35 ? 'foil' : 'diamond',
      life: 0,
      maxLife: 1.45 + Math.random() * 0.85
    })
  }

  let last = performance.now()
  const gravity = 560

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
    last = now

    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    let alive = 0
    for (const p of particles) {
      p.life += dt
      if (p.life >= p.maxLife) continue
      alive++

      p.vx *= Math.pow(0.28, dt)
      p.vy = p.vy * Math.pow(0.45, dt) + gravity * dt
      p.x += p.vx * dt + Math.sin(p.tilt) * 18 * dt
      p.y += p.vy * dt
      p.rotation += p.vRot * dt
      p.tilt += p.vTilt * dt

      const ratio = p.life / p.maxLife
      const alpha = ratio < 0.72 ? 1 : Math.max(0, (1 - ratio) / 0.28)
      const flipScale = 0.25 + 0.75 * Math.abs(Math.cos(p.tilt))

      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rotation)
      ctx.scale(1, flipScale)
      ctx.fillStyle = p.color

      if (p.shape === 'diamond') {
        const s = p.size * 0.65
        ctx.beginPath()
        ctx.moveTo(0, -s)
        ctx.lineTo(s, 0)
        ctx.lineTo(0, s)
        ctx.lineTo(-s, 0)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64)
      }
      ctx.restore()
    }
    ctx.restore()

    if (alive > 0 && canvas.isConnected) {
      requestAnimationFrame(tick)
    } else {
      canvas.remove()
    }
  }

  requestAnimationFrame(tick)
}
