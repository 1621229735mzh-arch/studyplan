<script setup lang="ts">
import { computed } from 'vue'
import NumberTicker from '@/components/NumberTicker.vue'
import { amountText } from '@/composables/useFormat'
const props = defineProps<{ completed: number; total: number; unit: string }>()
const fraction = computed(() => props.total > 0 ? Math.max(0, Math.min(1, props.completed / props.total)) : 0)
const percent = computed(() => Math.round(fraction.value * 100))
const circumference = 2 * Math.PI * 46
const gradId = `ring-grad-${Math.random().toString(36).slice(2, 8)}`
</script>
<template>
  <figure class="course-ring" :aria-label="`已完成 ${amountText(completed, unit)}，总量 ${amountText(total, unit)}`">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient :id="gradId" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e8c47a" />
          <stop offset="50%" stop-color="#b46a40" />
          <stop offset="100%" stop-color="#589b79" />
        </linearGradient>
      </defs>
      <!-- 外圈古铜星盘刻度环与四向方位菱标 -->
      <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(196, 164, 107, 0.24)" stroke-width="1" />
      <circle cx="60" cy="60" r="52.5" fill="none" stroke="rgba(196, 164, 107, 0.34)" stroke-width="2" stroke-dasharray="1.5 5.4" />
      <polygon points="60,2 62.5,5.5 60,9 57.5,5.5" fill="#c4a46b" opacity="0.72" />
      <polygon points="60,111 62.5,114.5 60,118 57.5,114.5" fill="#c4a46b" opacity="0.72" />
      <polygon points="2,60 5.5,57.5 9,60 5.5,62.5" fill="#c4a46b" opacity="0.72" />
      <polygon points="111,60 114.5,57.5 118,60 114.5,62.5" fill="#c4a46b" opacity="0.72" />
      <!-- 内凹古铜进度轨道与渐变弧 -->
      <circle cx="60" cy="60" r="46" fill="rgba(14, 13, 12, 0.55)" stroke="rgba(168, 140, 92, 0.18)" stroke-width="7" />
      <circle class="course-ring__arc" cx="60" cy="60" r="46" fill="none" :stroke="`url(#${gradId})`" stroke-width="7" stroke-linecap="round" :stroke-dasharray="circumference" :stroke-dashoffset="circumference * (1 - fraction)" transform="rotate(-90 60 60)" />
    </svg>
    <figcaption><strong><NumberTicker :value="percent" suffix="%" /></strong><span>已完成</span></figcaption>
  </figure>
</template>
<style scoped>
.course-ring {
  width: 104px;
  height: 104px;
  margin: 0;
  position: relative;
  flex-shrink: 0;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.72));
}

.course-ring svg {
  width: 100%;
  height: 100%;
}

.course-ring__arc {
  transition: stroke-dashoffset 0.72s cubic-bezier(0.22, 1, 0.36, 1);
}

.course-ring figcaption {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.course-ring strong {
  font-family: var(--kaoyan-roman-font);
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: lining-nums tabular-nums;
  background: linear-gradient(180deg, #fff6de 0%, #dfc084 56%, #9b7a42 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.92));
}

.course-ring figcaption > span {
  margin-top: 2px;
  font-family: var(--kaoyan-display-font);
  font-size: 10.5px;
  letter-spacing: 0.8px;
  color: var(--kaoyan-text-secondary);
}
</style>
