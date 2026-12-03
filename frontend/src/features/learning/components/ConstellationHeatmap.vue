<script setup lang="ts">
import { computed, ref } from 'vue'
import NumberTicker from '@/components/NumberTicker.vue'
import { addDays, todayIso } from '@/composables/useFormat'
import type { ArchiveMonth } from '../types'

interface DaySignal {
  date: string
  study: number
  review: number
  total: number
  level: 0 | 1 | 2 | 3 | 4
  isToday: boolean
}

interface MonthBlock {
  key: string
  label: string
  columns: Array<Array<DaySignal | null>>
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

function weekdayIndex(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  // 0 = 周日 .. 6 = 周六（与 LeetCode 热力图一致的 7 行排布）
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

function levelOf(total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0) return 0
  if (total === 1) return 1
  if (total === 2) return 2
  if (total <= 4) return 3
  return 4
}

const rollingDays = computed<DaySignal[]>(() => {
  const today = todayIso()
  const start = addDays(today, -364)
  const list: DaySignal[] = []
  for (let i = 0; i < 365; i++) {
    const date = addDays(start, i)
    const hit = dayMap.value.get(date)
    const study = hit?.study ?? 0
    const review = hit?.review ?? 0
    const total = study + review
    list.push({ date, study, review, total, level: levelOf(total), isToday: date === today })
  }
  return list
})

const monthBlocks = computed<MonthBlock[]>(() => {
  const grouped = new Map<string, DaySignal[]>()
  for (const day of rollingDays.value) {
    const key = day.date.slice(0, 7)
    const bucket = grouped.get(key)
    if (bucket) bucket.push(day)
    else grouped.set(key, [day])
  }

  const blocks: MonthBlock[] = []
  for (const [key, days] of grouped) {
    const monthNum = Number(key.slice(5, 7))
    const columns: Array<Array<DaySignal | null>> = []
    let col: Array<DaySignal | null> = Array(7).fill(null)

    for (const day of days) {
      const row = weekdayIndex(day.date)
      if (row === 0 && col.some((item) => item !== null)) {
        columns.push(col)
        col = Array(7).fill(null)
      }
      col[row] = day
    }
    if (col.some((item) => item !== null)) {
      columns.push(col)
    }

    blocks.push({
      key,
      label: days.length >= 7 ? `${monthNum}月` : '',
      columns
    })
  }
  return blocks
})

const litDays = computed(() => rollingDays.value.filter((d) => d.total > 0).length)

const maxStreak = computed(() => {
  let best = 0
  let cur = 0
  for (const d of rollingDays.value) {
    if (d.total > 0) {
      cur++
      if (cur > best) best = cur
    } else {
      cur = 0
    }
  }
  return best
})

const focusedCell = computed<DaySignal | null>(() => {
  if (activeDate.value) {
    return rollingDays.value.find((c) => c.date === activeDate.value) ?? null
  }
  for (let i = rollingDays.value.length - 1; i >= 0; i--) {
    if (rollingDays.value[i].total > 0) return rollingDays.value[i]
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
        <h3>近一年星灯足迹</h3>
      </div>
      <div class="constellation-summary">
        <span class="constellation-stat">累计学习天数：<strong><NumberTicker :value="litDays" /></strong></span>
        <span class="constellation-stat">最长连续：<strong><NumberTicker :value="maxStreak" /></strong></span>
        <span class="constellation-legend" aria-hidden="true">
          <small>少</small>
          <i class="lamp lamp--0" />
          <i class="lamp lamp--1" />
          <i class="lamp lamp--2" />
          <i class="lamp lamp--3" />
          <i class="lamp lamp--4" />
          <small>多</small>
        </span>
      </div>
    </summary>
    <div class="constellation-body">
      <div class="constellation-grid" role="grid" aria-label="近一年学习与复习足迹">
        <div class="constellation-months">
          <div v-for="month in monthBlocks" :key="month.key" class="constellation-month">
            <div class="constellation-month-cols">
              <div v-for="(col, ci) in month.columns" :key="`${month.key}-${ci}`" class="constellation-week">
                <template v-for="(cell, ri) in col" :key="`${month.key}-${ci}-${ri}`">
                  <button
                    v-if="cell"
                    type="button"
                    class="lamp"
                    :class="[
                      `lamp--${cell.level}`,
                      { 'lamp--today': cell.isToday, 'lamp--selected': activeDate === cell.date }
                    ]"
                    :title="cellLabel(cell)"
                    :aria-label="cellLabel(cell)"
                    @mouseenter="activeDate = cell.date"
                    @focus="activeDate = cell.date"
                    @click="activeDate = cell.date"
                  />
                  <span v-else class="lamp-spacer" aria-hidden="true" />
                </template>
              </div>
            </div>
            <span class="constellation-month-label">{{ month.label }}</span>
          </div>
        </div>
      </div>
      <p class="constellation-caption">
        <span v-if="focusedCell">{{ cellLabel(focusedCell) }}</span>
        <span v-else>近一年内暂无点亮的星灯</span>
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
  gap: 8px 16px;
  padding: 13px 18px;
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
  flex-wrap: wrap;
  gap: 12px 16px;
}

.constellation-stat {
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
}

.constellation-stat strong {
  font-family: var(--kaoyan-roman-font);
  font-size: 14px;
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
  font-variant-numeric: tabular-nums;
}

.constellation-legend {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--kaoyan-text-muted);
  font-size: 11px;
}

.constellation-body {
  padding: 0 18px 14px;
}

.constellation-grid {
  padding: 12px 12px 10px;
  border: 1px solid rgba(148, 126, 92, 0.22);
  border-radius: 4px;
  background: var(--kaoyan-sunken-bg);
  box-shadow: var(--kaoyan-sunken-shadow);
  overflow-x: auto;
}

.constellation-months {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 5px;
  width: max-content;
  min-width: 100%;
}

.constellation-month {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.constellation-month-cols {
  display: flex;
  gap: 2px;
}

.constellation-week {
  display: grid;
  grid-template-rows: repeat(7, 9px);
  gap: 2px;
}

.lamp,
.lamp-spacer {
  display: block;
  width: 9px;
  height: 9px;
  padding: 0;
  box-sizing: border-box;
}

.lamp {
  border-radius: 2px;
  border: 1px solid rgba(148, 126, 92, 0.14);
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
}

/* 统一古鎏金单色系，按明暗与饱和度区分五阶（无记录 + 四档活跃度） */
.lamp--0 {
  background: rgba(36, 32, 28, 0.88);
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.72);
}

.lamp--1 {
  background: #5c4520;
  border-color: rgba(154, 118, 62, 0.44);
}

.lamp--2 {
  background: #987130;
  border-color: rgba(200, 158, 86, 0.58);
}

.lamp--3 {
  background: #cfa24c;
  border-color: rgba(232, 196, 120, 0.76);
  box-shadow: 0 0 4px rgba(212, 168, 84, 0.34);
}

.lamp--4 {
  background: #fae29c;
  border-color: rgba(255, 240, 194, 0.92);
  box-shadow: 0 0 7px rgba(244, 206, 122, 0.56);
}

.lamp--today {
  outline: 1px solid var(--kaoyan-gold-bright);
  outline-offset: 1px;
}

.lamp--selected,
.lamp:hover {
  transform: scale(1.28);
  border-color: #fff2cc;
  z-index: 2;
}

.constellation-month-label {
  font-size: 10.5px;
  line-height: 1.2;
  color: var(--kaoyan-text-muted);
  white-space: nowrap;
  min-height: 13px;
}

.constellation-caption {
  margin: 8px 0 0;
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
    padding: 0 14px 12px;
  }
}
</style>
