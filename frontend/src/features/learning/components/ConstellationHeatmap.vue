<script setup lang="ts">
import { computed, ref } from 'vue'
import { addDays, todayIso, weekStartOf } from '@/composables/useFormat'
import type { ArchiveMonth } from '../types'

interface DaySignal {
  date: string
  study: number
  review: number
  total: number
  level: 0 | 1 | 2 | 3
  isToday: boolean
  isFuture: boolean
}

const props = defineProps<{ months: ArchiveMonth[] }>()
const activeDate = ref<string | null>(null)

const dayMap = computed(() => {
  const map = new Map<string, { study: number; review: number }>()
  for (const month of props.months) {
    for (const week of month.weeks) {
      for (const day of week.days) {
        const study = day.groups.reduce((sum, g) => sum + g.records.length, 0)
        const review = day.reviews?.length ?? 0
        const prev = map.get(day.date)
        map.set(day.date, {
          study: (prev?.study ?? 0) + study,
          review: (prev?.review ?? 0) + review
        })
      }
    }
  }
  return map
})

const weeks = computed<DaySignal[][]>(() => {
  const today = todayIso()
  const currentWeekStart = weekStartOf(today)
  const firstWeekStart = addDays(currentWeekStart, -11 * 7)
  const grid: DaySignal[][] = []
  for (let w = 0; w < 12; w++) {
    const col: DaySignal[] = []
    for (let d = 0; d < 7; d++) {
      const date = addDays(firstWeekStart, w * 7 + d)
      const hit = dayMap.value.get(date)
      const study = hit?.study ?? 0
      const review = hit?.review ?? 0
      const total = study + review
      const level: 0 | 1 | 2 | 3 = total === 0 ? 0 : total === 1 ? 1 : total <= 3 ? 2 : 3
      col.push({ date, study, review, total, level, isToday: date === today, isFuture: date > today })
    }
    grid.push(col)
  }
  return grid
})

const litDays = computed(() => weeks.value.flat().filter((cell) => cell.total > 0).length)

const focusedCell = computed<DaySignal | null>(() => {
  const all = weeks.value.flat()
  if (activeDate.value) {
    return all.find((c) => c.date === activeDate.value) ?? null
  }
  for (let i = all.length - 1; i >= 0; i--) {
    if (all[i].total > 0) return all[i]
  }
  return null
})

function cellLabel(cell: DaySignal): string {
  if (cell.total === 0) return `${cell.date} · 无记录`
  const parts: string[] = []
  if (cell.study > 0) parts.push(`${cell.study} 次学习`)
  if (cell.review > 0) parts.push(`${cell.review} 次复习`)
  return `${cell.date} · ${parts.join(' · ')}`
}
</script>

<template>
  <details class="constellation-board" open>
    <summary class="constellation-head">
      <div class="constellation-title">
        <span class="constellation-eyebrow">CONSTELLATION LOG</span>
        <h3>近 12 周星灯足迹</h3>
      </div>
      <div class="constellation-summary">
        <span class="constellation-count"><strong>{{ litDays }}</strong> 天点亮</span>
        <span class="constellation-legend" aria-hidden="true">
          <small>静</small>
          <i class="lamp lamp--0" />
          <i class="lamp lamp--1" />
          <i class="lamp lamp--2" />
          <i class="lamp lamp--3" />
          <small>明</small>
        </span>
      </div>
    </summary>
    <div class="constellation-body">
      <div class="constellation-grid" role="grid" aria-label="近十二周学习与复习足迹">
        <div class="constellation-weekdays" aria-hidden="true">
          <span>一</span>
          <span />
          <span>三</span>
          <span />
          <span>五</span>
          <span />
          <span>日</span>
        </div>
        <div class="constellation-columns">
          <div v-for="(week, wi) in weeks" :key="wi" class="constellation-week">
            <button
              v-for="cell in week"
              :key="cell.date"
              type="button"
              class="lamp"
              :class="[
                `lamp--${cell.level}`,
                { 'lamp--today': cell.isToday, 'lamp--future': cell.isFuture, 'lamp--selected': activeDate === cell.date }
              ]"
              :title="cellLabel(cell)"
              :aria-label="cellLabel(cell)"
              @mouseenter="activeDate = cell.date"
              @focus="activeDate = cell.date"
              @click="activeDate = cell.date"
            />
          </div>
        </div>
      </div>
      <p class="constellation-caption">
        <span v-if="focusedCell">{{ cellLabel(focusedCell) }}</span>
        <span v-else>近 12 周内暂无点亮的星灯</span>
      </p>
    </div>
  </details>
</template>

<style scoped>
.constellation-board {
  position: relative;
  margin: 14px 0 18px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-top: 2px solid rgba(196, 164, 107, 0.46);
  border-radius: 4px;
  background:
    radial-gradient(ellipse at 18% 0%, rgba(196, 164, 107, 0.07) 0%, transparent 56%),
    var(--kaoyan-lattice-svg),
    var(--kaoyan-relief-bg);
  box-shadow: var(--kaoyan-relief-shadow);
  overflow: hidden;
}

.constellation-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 14px 20px;
  cursor: pointer;
  list-style: none;
}

.constellation-head::-webkit-details-marker {
  display: none;
}

.constellation-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.constellation-eyebrow {
  font-family: var(--kaoyan-roman-font);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--kaoyan-gold);
}

.constellation-title h3 {
  margin: 0;
  font-family: var(--kaoyan-display-font);
  font-size: 15px;
  font-weight: 700;
  color: var(--kaoyan-text);
  text-shadow: var(--kaoyan-chisel-text);
}

.constellation-summary {
  display: flex;
  align-items: center;
  gap: 14px;
}

.constellation-count {
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
}

.constellation-count strong {
  font-family: var(--kaoyan-roman-font);
  font-size: 16px;
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
  margin-right: 3px;
}

.constellation-legend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--kaoyan-text-muted);
  font-size: 11px;
}

.constellation-body {
  padding: 0 20px 16px;
}

.constellation-grid {
  display: flex;
  align-items: stretch;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid rgba(148, 126, 92, 0.22);
  border-radius: 4px;
  background: var(--kaoyan-sunken-bg);
  box-shadow: var(--kaoyan-sunken-shadow);
  overflow-x: auto;
}

.constellation-weekdays {
  display: grid;
  grid-template-rows: repeat(7, 13px);
  gap: 5px;
  font-size: 10px;
  line-height: 13px;
  color: var(--kaoyan-text-muted);
  padding-right: 4px;
  flex-shrink: 0;
}

.constellation-columns {
  display: grid;
  grid-template-columns: repeat(12, minmax(13px, 1fr));
  gap: 5px;
  flex: 1;
  min-width: 220px;
}

.constellation-week {
  display: grid;
  grid-template-rows: repeat(7, 13px);
  gap: 5px;
}

.lamp {
  display: block;
  width: 13px;
  height: 13px;
  padding: 0;
  margin: auto;
  border-radius: 2.5px;
  border: 1px solid rgba(148, 126, 92, 0.18);
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}

.lamp--0 {
  background: rgba(24, 22, 20, 0.92);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.85);
}

.lamp--1 {
  background: radial-gradient(circle at 38% 34%, #a87535 0%, #5e3d18 75%, #38230c 100%);
  border-color: rgba(196, 152, 86, 0.48);
  box-shadow: 0 0 6px rgba(194, 135, 56, 0.26);
}

.lamp--2 {
  background: radial-gradient(circle at 38% 34%, #6ab08b 0%, #35664d 72%, #1d3c2c 100%);
  border-color: rgba(132, 198, 162, 0.56);
  box-shadow: 0 0 8px rgba(78, 138, 107, 0.42);
}

.lamp--3 {
  background: radial-gradient(circle at 36% 32%, #fff0c6 0%, #d4b47a 52%, #7d5b28 100%);
  border-color: rgba(242, 218, 162, 0.82);
  box-shadow: 0 0 10px rgba(212, 180, 122, 0.56);
}

.lamp--future {
  opacity: 0.28;
}

.lamp--today {
  outline: 1.5px solid var(--kaoyan-gold-bright);
  outline-offset: 1px;
}

.lamp--selected,
.lamp:hover {
  transform: scale(1.22);
  border-color: #f3e0b2;
}

.constellation-caption {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

@media (max-width: 640px) {
  .constellation-head {
    padding: 12px 14px;
  }

  .constellation-body {
    padding: 0 14px 14px;
  }
}
</style>
