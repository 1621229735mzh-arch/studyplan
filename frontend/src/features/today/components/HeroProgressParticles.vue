<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  percent: number
  allDone?: boolean
}>()

interface Streamer {
  u: number
  yJitter: number
  speedMul: number
  warmth: number
  width: number
}

interface Ember {
  x: number
  y: number
  vx: number
  vy: number
  ax: number
  life: number
  maxLife: number
  warmth: number
  size: number
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
let rafId: number | null = null
let resizeObserver: ResizeObserver | null = null
let intersectionObserver: IntersectionObserver | undefined
let motionPreference: MediaQueryList | undefined
let inView = false
let width = 0
let height = 42
let dpr = 1
let lastTime = 0
let displayPercent = Math.max(0, Math.min(100, props.percent))
let prevTargetPercent = displayPercent
let reducedMotion = false
const frameInterval = 1000 / 30

const streamers: Streamer[] = []
const embers: Ember[] = []

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function initParticles(): void {
  streamers.length = 0
  for (let i = 0; i < 14; i++) {
    streamers.push({
      u: i / 14 + rand(0, 0.06),
      yJitter: rand(-1.0, 1.0),
      speedMul: rand(0.75, 1.35),
      warmth: rand(0, 1),
      width: rand(1.1, 2.0)
    })
  }
  embers.length = 0
}

function spawnEmber(tipX: number, barY: number, burst = false): void {
  if (tipX < 6) return
  const fromTip = burst || Math.random() < 0.72
  const spawnX = fromTip
    ? tipX - rand(0, Math.min(46, tipX * 0.34)) + rand(-4, 6)
    : rand(tipX * 0.14, tipX)
  embers.push({
    x: Math.max(2, Math.min(width - 2, spawnX)),
    y: barY - rand(1.0, 4.5),
    vx: burst ? rand(48, 108) : rand(26, 68),
    vy: burst ? rand(-28, -12) : rand(-24, -8),
    ax: burst ? rand(85, 165) : rand(55, 130),
    life: 0,
    maxLife: burst ? rand(0.55, 0.95) : rand(0.65, 1.18),
    warmth: fromTip || props.allDone ? rand(0.55, 1) : rand(0.18, 0.95),
    size: rand(1.0, 1.75)
  })
}

function resizeCanvas(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  width = rect.width
  height = rect.height
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.max(1, Math.round(width * dpr))
  canvas.height = Math.max(1, Math.round(height * dpr))
}

function drawFrame(now: number, dt: number): void {
  const canvas = canvasRef.value
  if (!canvas || width <= 0 || height <= 0) return
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return

  const target = Math.max(0, Math.min(100, props.percent))
  if (reducedMotion) {
    displayPercent = target
  } else {
    displayPercent += (target - displayPercent) * Math.min(1, dt * 6.5)
    if (Math.abs(target - displayPercent) < 0.08) displayPercent = target
  }

  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const tipX = (width * displayPercent) / 100
  const barY = height - 7.75

  if (tipX < 2) {
    ctx.restore()
    return
  }

  ctx.globalCompositeOperation = 'lighter'

  const speedFactor = 0.85 + (displayPercent / 100) * 0.55 + (props.allDone ? 0.25 : 0)

  // 1. Accelerated light streamers flowing along the ribbon (slow left -> rapid stretched gold right)
  for (const s of streamers) {
    if (!reducedMotion) {
      const accel = 0.24 + 2.35 * s.u * s.u
      s.u += dt * 0.34 * s.speedMul * speedFactor * accel
      if (s.u >= 1.02) {
        s.u = rand(-0.08, 0.04)
        s.yJitter = rand(-1.0, 1.0)
        s.speedMul = rand(0.75, 1.35)
        s.warmth = rand(0, 1)
      }
    }
    if (s.u <= 0.01) continue
    const clampedU = Math.min(1, s.u)
    const headX = clampedU * tipX
    const len = Math.min(headX, (10 + Math.pow(clampedU, 1.65) * 48) * (0.75 + 0.35 * s.speedMul))
    const tailX = headX - len
    const y = barY + s.yJitter

    const isGold = props.allDone || clampedU > 0.42 || s.warmth > 0.65
    const r = isGold ? 255 : 138
    const g = isGold ? Math.round(212 + 30 * clampedU) : 232
    const b = isGold ? Math.round(118 + 64 * clampedU) : 184
    const alpha = Math.min(0.92, (0.28 + 0.68 * clampedU) * (1 - Math.max(0, s.u - 0.96) * 14))

    const grad = ctx.createLinearGradient(tailX, y, headX, y)
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`)
    grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.55).toFixed(3)})`)
    grad.addColorStop(1, `rgba(255, 246, 214, ${alpha.toFixed(3)})`)

    ctx.strokeStyle = grad
    ctx.lineWidth = s.width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tailX, y)
    ctx.lineTo(headX, y)
    ctx.stroke()
  }

  // 2. Comet head star core at the leading edge
  const pulse = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(now * 0.0055)
  const haloRadius = (props.allDone ? 16 : 22) * pulse
  const halo = ctx.createRadialGradient(tipX, barY, 0.5, tipX, barY, haloRadius)
  halo.addColorStop(0, 'rgba(255, 252, 232, 1)')
  halo.addColorStop(0.22, 'rgba(255, 224, 138, 0.86)')
  halo.addColorStop(0.52, 'rgba(232, 168, 66, 0.42)')
  halo.addColorStop(1, 'rgba(218, 148, 48, 0)')

  ctx.save()
  ctx.translate(tipX, barY)
  ctx.scale(1.65, 0.62)
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, haloRadius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Crisp horizontal flare spike + bright center pearl right at the comet tip
  const flareLeft = Math.max(0, tipX - 36)
  const flareRight = Math.min(width, tipX + 18)
  const flareGrad = ctx.createLinearGradient(flareLeft, barY, flareRight, barY)
  flareGrad.addColorStop(0, 'rgba(255, 218, 128, 0)')
  flareGrad.addColorStop(0.66, 'rgba(255, 250, 224, 0.98)')
  flareGrad.addColorStop(1, 'rgba(255, 218, 128, 0)')
  ctx.strokeStyle = flareGrad
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(flareLeft, barY)
  ctx.lineTo(flareRight, barY)
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 252, 236, 0.98)'
  ctx.beginPath()
  ctx.ellipse(tipX, barY, 4.2, 2.1, 0, 0, Math.PI * 2)
  ctx.fill()

  // 3. Accelerated ember sparks rising & trailing above the bar
  const desiredEmbers = props.allDone ? 30 : 26
  if (!reducedMotion && embers.length < desiredEmbers && Math.random() < Math.min(0.92, dt * 34)) {
    spawnEmber(tipX, barY, false)
  }

  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i]
    if (!reducedMotion) {
      e.life += dt
      e.vx += e.ax * dt
      e.x += e.vx * dt
      e.y += e.vy * dt
      e.vy *= Math.pow(0.45, dt)
    }

    if (e.life >= e.maxLife || e.x > width + 22 || e.y < 3) {
      embers.splice(i, 1)
      continue
    }

    const lifeRatio = e.life / e.maxLife
    const fadeIn = Math.min(1, lifeRatio * 6)
    const fadeOut = Math.pow(1 - lifeRatio, 1.45)
    const heightFade = Math.min(1, Math.max(0, (e.y - 3) / 10))
    const alpha = fadeIn * fadeOut * heightFade * 0.96
    if (alpha <= 0.02) continue

    const streakLen = Math.min(28, 7 + e.vx * 0.14)
    const speedMag = Math.hypot(e.vx, e.vy) || 1
    const tailX = e.x - (e.vx / speedMag) * streakLen
    const tailY = e.y - (e.vy / speedMag) * streakLen

    const isGold = props.allDone || e.warmth > 0.28
    const r = isGold ? 255 : 142
    const g = isGold ? 212 : 235
    const b = isGold ? 116 : 184

    // Soft outer glow pass for visible radiance
    const glowGrad = ctx.createLinearGradient(tailX, tailY, e.x, e.y)
    glowGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`)
    glowGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.45).toFixed(3)})`)
    ctx.strokeStyle = glowGrad
    ctx.lineWidth = e.size * 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tailX, tailY)
    ctx.lineTo(e.x, e.y)
    ctx.stroke()

    const grad = ctx.createLinearGradient(tailX, tailY, e.x, e.y)
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`)
    grad.addColorStop(1, `rgba(255, 248, 220, ${alpha.toFixed(3)})`)
    ctx.strokeStyle = grad
    ctx.lineWidth = e.size
    ctx.beginPath()
    ctx.moveTo(tailX, tailY)
    ctx.lineTo(e.x, e.y)
    ctx.stroke()

    ctx.fillStyle = `rgba(255, 252, 232, ${alpha.toFixed(3)})`
    ctx.beginPath()
    ctx.arc(e.x, e.y, e.size * 0.8, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

function isVisible(): boolean {
  return inView && !document.hidden && width > 0
}

function shouldAnimate(): boolean {
  return isVisible() && !reducedMotion && (props.percent > 0 || displayPercent > 0)
}

function tick(now: number): void {
  rafId = null
  if (!shouldAnimate()) return
  const elapsed = lastTime ? now - lastTime : frameInterval
  if (elapsed >= frameInterval - 1) {
    lastTime = now
    drawFrame(now, Math.min(0.05, elapsed / 1000))
  }
  if (shouldAnimate()) rafId = requestAnimationFrame(tick)
}

function startLoop(): void {
  if (typeof requestAnimationFrame === 'undefined') return
  if (rafId !== null) return
  lastTime = 0
  rafId = requestAnimationFrame(tick)
}

function stopLoop(): void {
  if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(rafId)
  }
  rafId = null
}

function syncLoop(): void {
  if (shouldAnimate()) startLoop()
  else {
    stopLoop()
    if (isVisible() && reducedMotion) drawFrame(performance.now(), 0)
  }
}

function onMotionChange(): void {
  reducedMotion = motionPreference?.matches ?? false
  if (reducedMotion) embers.length = 0
  syncLoop()
}

watch(
  () => props.percent,
  (next) => {
    const clamped = Math.max(0, Math.min(100, next))
    if (clamped > prevTargetPercent && isVisible() && !reducedMotion) {
      const tipX = (width * clamped) / 100
      const barY = height - 7.75
      for (let i = 0; i < 12; i++) spawnEmber(tipX, barY, true)
    }
    prevTargetPercent = clamped
    syncLoop()
  }
)

watch(
  () => props.allDone,
  syncLoop
)

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion = motionPreference.matches
  motionPreference.addEventListener('change', onMotionChange)
  initParticles()
  resizeCanvas()
  // Seed a few initial embers so the ribbon looks alive immediately on first paint
  const initTip = (width * displayPercent) / 100
  if (initTip > 6 && !reducedMotion) {
    for (let i = 0; i < 18; i++) {
      spawnEmber(initTip, height - 7.75, false)
      const e = embers[embers.length - 1]
      if (e) {
        const pre = rand(0.08, e.maxLife * 0.72)
        e.life = pre
        e.x += e.vx * pre + 0.5 * e.ax * pre * pre
        e.vx += e.ax * pre
        e.y += e.vy * pre * 0.78
      }
    }
  }
  if (typeof ResizeObserver !== 'undefined' && canvasRef.value) {
    resizeObserver = new ResizeObserver(() => {
      resizeCanvas()
      syncLoop()
    })
    resizeObserver.observe(canvasRef.value)
  }
  if (typeof IntersectionObserver !== 'undefined' && canvasRef.value) {
    intersectionObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      syncLoop()
    })
    intersectionObserver.observe(canvasRef.value)
  } else {
    inView = true
    syncLoop()
  }
  document.addEventListener('visibilitychange', syncLoop)
})

onUnmounted(() => {
  stopLoop()
  resizeObserver?.disconnect()
  resizeObserver = null
  intersectionObserver?.disconnect()
  motionPreference?.removeEventListener('change', onMotionChange)
  document.removeEventListener('visibilitychange', syncLoop)
})
</script>

<template>
  <canvas ref="canvasRef" class="today-hero__particles" aria-hidden="true" />
</template>

<style scoped>
.today-hero__particles {
  position: absolute;
  left: 22px;
  right: 22px;
  bottom: 0;
  width: calc(100% - 44px);
  height: 42px;
  z-index: 2;
  pointer-events: none;
}
</style>
