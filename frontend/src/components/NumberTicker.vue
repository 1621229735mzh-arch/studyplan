<script setup lang="ts">
/**
 * 复刻 Inspira UI / NumberFlow 丝滑滚动计数数字（零依赖、支持 prefers-reduced-motion 与 jsdom 单测同步落位）。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    value: number
    duration?: number
    decimals?: number
    suffix?: string
  }>(),
  {
    duration: 640,
    decimals: 0,
    suffix: ''
  }
)

function shouldInstant(): boolean {
  if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') return true
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return true
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

const current = ref<number>(shouldInstant() ? props.value : 0)
let rafId: number | null = null

function cancelAnim(): void {
  if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(rafId)
  }
  rafId = null
}

function animateTo(target: number): void {
  cancelAnim()
  const safeTarget = Number.isFinite(target) ? target : 0
  if (shouldInstant() || props.duration <= 0) {
    current.value = safeTarget
    return
  }
  const from = current.value
  const delta = safeTarget - from
  if (Math.abs(delta) < 0.001) {
    current.value = safeTarget
    return
  }
  const start = performance.now()
  const dur = props.duration
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur)
    const eased = 1 - Math.pow(1 - t, 3)
    current.value = from + delta * eased
    if (t < 1) {
      rafId = requestAnimationFrame(step)
    } else {
      current.value = safeTarget
      rafId = null
    }
  }
  rafId = requestAnimationFrame(step)
}

const formatted = computed(() => {
  const num = props.decimals > 0 ? current.value.toFixed(props.decimals) : String(Math.round(current.value))
  return `${num}${props.suffix}`
})

onMounted(() => {
  if (current.value !== props.value) {
    animateTo(props.value)
  }
})

watch(
  () => props.value,
  (next) => {
    animateTo(next)
  }
)

onBeforeUnmount(cancelAnim)
</script>

<template>
  <span class="number-ticker">{{ formatted }}</span>
</template>

<style scoped>
.number-ticker {
  font-variant-numeric: lining-nums tabular-nums;
}
</style>
