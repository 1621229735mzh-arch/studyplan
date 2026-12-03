<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { playBronzeTap, playWaxSeal } from '@/composables/useTactileSound'

type ChronoMode = 'pomodoro' | 'stopwatch'

const POMODORO_MS = 25 * 60 * 1000
const STOPWATCH_CYCLE_MS = 60 * 60 * 1000
const RING_RADIUS = 43
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const mode = ref<ChronoMode>('pomodoro')
const running = ref(false)
const finished = ref(false)
const elapsedMs = ref(0)

let baseElapsedMs = 0
let startedAtMs: number | null = null
let timerId: ReturnType<typeof setInterval> | null = null

function clearTick(): void {
  if (timerId !== null) {
    clearInterval(timerId)
    timerId = null
  }
}

function syncElapsed(): void {
  const nowElapsed = startedAtMs === null ? baseElapsedMs : baseElapsedMs + Math.max(0, Date.now() - startedAtMs)
  if (mode.value === 'pomodoro' && nowElapsed >= POMODORO_MS) {
    elapsedMs.value = POMODORO_MS
    baseElapsedMs = POMODORO_MS
    startedAtMs = null
    running.value = false
    finished.value = true
    clearTick()
    playWaxSeal()
    return
  }
  elapsedMs.value = nowElapsed
}

function start(): void {
  if (running.value) return
  if (mode.value === 'pomodoro' && finished.value) {
    baseElapsedMs = 0
    elapsedMs.value = 0
    finished.value = false
  }
  startedAtMs = Date.now()
  running.value = true
  clearTick()
  timerId = setInterval(syncElapsed, 250)
  playBronzeTap()
}

function pause(): void {
  if (!running.value) return
  syncElapsed()
  baseElapsedMs = elapsedMs.value
  startedAtMs = null
  running.value = false
  clearTick()
  playBronzeTap()
}

function toggleRun(): void {
  if (running.value) pause()
  else start()
}

function reset(): void {
  clearTick()
  running.value = false
  finished.value = false
  baseElapsedMs = 0
  startedAtMs = null
  elapsedMs.value = 0
  playBronzeTap()
}

function toggleMode(): void {
  clearTick()
  running.value = false
  finished.value = false
  baseElapsedMs = 0
  startedAtMs = null
  elapsedMs.value = 0
  mode.value = mode.value === 'pomodoro' ? 'stopwatch' : 'pomodoro'
  playBronzeTap()
}

const displaySeconds = computed(() => {
  if (mode.value === 'pomodoro') {
    return Math.max(0, Math.ceil((POMODORO_MS - elapsedMs.value) / 1000))
  }
  return Math.floor(elapsedMs.value / 1000)
})

const timeText = computed(() => {
  const total = displaySeconds.value
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
})

const isLongTime = computed(() => displaySeconds.value >= 3600)

const statusLabel = computed(() => {
  if (finished.value) return '专注圆满'
  if (running.value) return mode.value === 'pomodoro' ? '专注进行中' : '正计时中'
  return mode.value === 'pomodoro' ? '番茄专注' : '正向计时'
})

const progressRatio = computed(() => {
  if (mode.value === 'pomodoro') {
    return Math.min(1, Math.max(0, elapsedMs.value / POMODORO_MS))
  }
  if (elapsedMs.value <= 0) return 0
  return (elapsedMs.value % STOPWATCH_CYCLE_MS) / STOPWATCH_CYCLE_MS
})

const arcDasharray = computed(() => {
  const filled = progressRatio.value * RING_CIRCUMFERENCE
  return `${filled.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`
})

const nextModeLabel = computed(() => (mode.value === 'pomodoro' ? '正计时' : '25m 番茄'))

onBeforeUnmount(() => {
  clearTick()
})
</script>

<template>
  <section class="sidebar-chrono" aria-label="书房专注计时器">
    <div class="sidebar-chrono__stage">
      <button
        type="button"
        class="sidebar-chrono__dial"
        :class="{ 'is-running': running, 'is-finished': finished }"
        :aria-label="running ? `暂停计时，当前 ${timeText}` : `开始计时，当前 ${timeText}`"
        title="点击表盘开始或暂停（纯本地辅助计时，不改动学习记录）"
        @click="toggleRun"
      >
        <svg class="sidebar-chrono__arc" viewBox="0 0 110 110" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="sidebarChronoArc" x1="55" y1="8" x2="96" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#f2d698" />
              <stop offset="55%" stop-color="#c4784a" />
              <stop offset="100%" stop-color="#8a242c" />
            </linearGradient>
          </defs>
          <circle
            cx="55"
            cy="55"
            :r="RING_RADIUS"
            stroke="rgba(206, 172, 114, 0.16)"
            stroke-width="1.4"
          />
          <circle
            v-if="progressRatio > 0"
            cx="55"
            cy="55"
            :r="RING_RADIUS"
            stroke="url(#sidebarChronoArc)"
            stroke-width="2.1"
            stroke-linecap="round"
            :stroke-dasharray="arcDasharray"
            transform="rotate(-90 55 55)"
          />
        </svg>
        <span class="sidebar-chrono__eyebrow">CHRONO</span>
        <strong class="sidebar-chrono__time" :class="{ 'is-long': isLongTime }">{{ timeText }}</strong>
        <span class="sidebar-chrono__mode">{{ statusLabel }}</span>
      </button>
    </div>
    <div class="sidebar-chrono__controls" role="group" aria-label="计时器操作">
      <button
        type="button"
        class="sidebar-chrono__btn sidebar-chrono__btn--primary"
        :aria-pressed="running"
        @click="toggleRun"
      >
        {{ running ? '❚❚ 暂停' : '▶ 开始' }}
      </button>
      <span class="sidebar-chrono__sep" aria-hidden="true">·</span>
      <button type="button" class="sidebar-chrono__btn" @click="reset">重置</button>
      <span class="sidebar-chrono__sep" aria-hidden="true">·</span>
      <button type="button" class="sidebar-chrono__btn" @click="toggleMode">{{ nextModeLabel }}</button>
    </div>
  </section>
</template>

<style scoped>
.sidebar-chrono {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-block: auto;
  padding: 6px 0 8px;
}

.sidebar-chrono__stage {
  position: relative;
  width: calc(100% + 36px);
  margin-inline: -18px;
  aspect-ratio: 420 / 460;
  background: url('../assets/theme/sidebar-astrolabe-relief.webp') center / 100% 100% no-repeat;
  pointer-events: none;
}

.sidebar-chrono__dial {
  position: absolute;
  left: 50%;
  top: 45.98%;
  transform: translate(-50%, -50%);
  width: 52.5%;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  transition: filter 0.18s ease, transform 0.18s ease;
}

.sidebar-chrono__dial:hover {
  filter: brightness(1.08);
}

.sidebar-chrono__dial:focus-visible {
  outline: 2px solid var(--kaoyan-gold-bright);
  outline-offset: 2px;
}

.sidebar-chrono__arc {
  position: absolute;
  inset: 2px;
  width: calc(100% - 4px);
  height: calc(100% - 4px);
  pointer-events: none;
}

.sidebar-chrono__eyebrow {
  font-family: var(--kaoyan-roman-font);
  font-size: 7.5px;
  font-weight: 700;
  letter-spacing: 1.8px;
  color: rgba(208, 174, 114, 0.78);
  margin-bottom: 1px;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.96);
}

.sidebar-chrono__time {
  font-family: var(--kaoyan-roman-font), Georgia, serif;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: 1.1px;
  font-variant-numeric: tabular-nums;
  color: #f3e4c4;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.98), 0 0 14px rgba(212, 168, 92, 0.24);
}

.sidebar-chrono__time.is-long {
  font-size: 16.5px;
  letter-spacing: 0.6px;
}

.sidebar-chrono__dial.is-running .sidebar-chrono__time {
  color: #fff2d4;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.98), 0 0 18px rgba(232, 188, 108, 0.42);
}

.sidebar-chrono__dial.is-finished .sidebar-chrono__time {
  color: #f2cf88;
}

.sidebar-chrono__mode {
  margin-top: 2px;
  font-size: 9px;
  letter-spacing: 1px;
  color: rgba(190, 168, 132, 0.76);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.96);
}

.sidebar-chrono__controls {
  margin-top: 4px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(36, 26, 18, 0.92) 0%, rgba(16, 12, 9, 0.96) 100%);
  border: 1px solid rgba(190, 154, 96, 0.42);
  box-shadow:
    inset 0 1px 0 rgba(240, 214, 164, 0.16),
    0 6px 14px rgba(0, 0, 0, 0.82);
  white-space: nowrap;
}

.sidebar-chrono__btn {
  padding: 0 2px;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 10.5px;
  letter-spacing: 0.4px;
  color: #cbb896;
  cursor: pointer;
  transition: color 0.15s ease;
}

.sidebar-chrono__btn:hover {
  color: #f4e2bc;
}

.sidebar-chrono__btn--primary {
  color: #f0d7a0;
  font-weight: 600;
}

.sidebar-chrono__sep {
  color: rgba(180, 148, 96, 0.34);
  font-size: 10px;
  user-select: none;
}
</style>
