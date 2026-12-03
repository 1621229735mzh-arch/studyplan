<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ date: string }>()

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const WEEKDAYS_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const parsed = computed(() => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(props.date)
  if (!match) {
    return { year: '----', month: '---', day: '--', weekdayCn: '', weekdayEn: '' }
  }
  const yearNum = Number(match[1])
  const monthNum = Number(match[2])
  const dayNum = Number(match[3])
  const utc = new Date(Date.UTC(yearNum, monthNum - 1, dayNum))
  const dow = utc.getUTCDay()
  return {
    year: match[1],
    month: MONTHS[monthNum - 1] ?? '---',
    day: match[3],
    weekdayCn: WEEKDAYS_CN[dow] ?? '',
    weekdayEn: WEEKDAYS_EN[dow] ?? ''
  }
})
</script>

<template>
  <div class="desk-calendar" aria-hidden="true">
    <span class="desk-calendar__ring desk-calendar__ring--left" />
    <span class="desk-calendar__ring desk-calendar__ring--right" />
    <div class="desk-calendar__stack">
      <Transition name="desk-leaf-flip" mode="out-in">
        <div :key="date" class="desk-calendar__leaf">
          <div class="desk-calendar__head">
            <span class="desk-calendar__hole desk-calendar__hole--left" />
            <span class="desk-calendar__month">{{ parsed.month }} · {{ parsed.year }}</span>
            <span class="desk-calendar__hole desk-calendar__hole--right" />
          </div>
          <div class="desk-calendar__body">
            <strong class="desk-calendar__day">{{ parsed.day }}</strong>
            <span class="desk-calendar__week">{{ parsed.weekdayCn }} · {{ parsed.weekdayEn }}</span>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.desk-calendar {
  position: relative;
  width: 82px;
  flex-shrink: 0;
  padding-top: 6px;
  perspective: 420px;
  user-select: none;
}

.desk-calendar__ring {
  position: absolute;
  top: 0;
  z-index: 4;
  width: 6px;
  height: 12px;
  border-radius: 4px;
  background: linear-gradient(90deg, #5c431f 0%, #f0d290 42%, #b68a44 76%, #453115 100%);
  border: 1px solid rgba(20, 14, 8, 0.9);
  box-shadow:
    inset 0 1px 1px rgba(255, 245, 214, 0.65),
    0 2px 4px rgba(0, 0, 0, 0.82);
}

.desk-calendar__ring--left {
  left: 16px;
}

.desk-calendar__ring--right {
  right: 16px;
}

.desk-calendar__stack {
  position: relative;
  border-radius: 5px;
}

.desk-calendar__stack::before,
.desk-calendar__stack::after {
  content: '';
  position: absolute;
  left: 3px;
  right: 3px;
  bottom: -3px;
  height: 10px;
  border-radius: 0 0 4px 4px;
  background: #1d1814;
  border: 1px solid rgba(154, 126, 82, 0.42);
  border-top: 0;
  z-index: 0;
}

.desk-calendar__stack::after {
  left: 6px;
  right: 6px;
  bottom: -6px;
  background: #14110e;
  border-color: rgba(132, 108, 70, 0.34);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.78);
}

.desk-calendar__leaf {
  position: relative;
  z-index: 2;
  border-radius: 5px;
  overflow: hidden;
  border: 1.5px solid rgba(188, 156, 102, 0.68);
  background: radial-gradient(ellipse at 50% 24%, #2e271f 0%, #1c1814 74%, #13100d 100%);
  box-shadow:
    inset 0 0 0 1px rgba(10, 8, 6, 0.88),
    inset 0 1px 2px rgba(242, 220, 174, 0.16),
    0 6px 14px rgba(0, 0, 0, 0.72);
  transform-origin: center top;
}

.desk-calendar__head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 13px 6px 5px;
  background: linear-gradient(180deg, #6e222b 0%, #4e161d 68%, #3b1015 100%);
  border-bottom: 1px solid rgba(212, 180, 120, 0.56);
  box-shadow: inset 0 1px 0 rgba(255, 214, 210, 0.22);
}

.desk-calendar__hole {
  position: absolute;
  top: 3px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #0d0908;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(218, 186, 124, 0.34);
}

.desk-calendar__hole--left {
  left: 15px;
}

.desk-calendar__hole--right {
  right: 15px;
}

.desk-calendar__month {
  font-family: var(--kaoyan-roman-font);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.9px;
  color: #f3e0b8;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.92);
  line-height: 1;
}

.desk-calendar__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 4px 7px;
  gap: 3px;
}

.desk-calendar__day {
  font-family: var(--kaoyan-roman-font);
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.5px;
  font-variant-numeric: tabular-nums;
  background: linear-gradient(180deg, #fff8e4 0%, #edd092 52%, #b98e46 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.92));
}

.desk-calendar__week {
  width: 100%;
  text-align: center;
  padding-top: 4px;
  border-top: 1px solid rgba(196, 164, 107, 0.22);
  font-family: var(--kaoyan-roman-font);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.6px;
  color: #cfc0a2;
  line-height: 1.1;
}

.desk-leaf-flip-enter-active {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease-out;
}

.desk-leaf-flip-leave-active {
  transition: transform 0.16s ease-in, opacity 0.14s ease-in;
}

.desk-leaf-flip-enter-from {
  opacity: 0;
  transform: rotateX(-52deg) translateY(-2px);
}

.desk-leaf-flip-leave-to {
  opacity: 0;
  transform: rotateX(42deg);
}

@media (max-width: 760px) {
  .desk-calendar {
    width: 72px;
  }

  .desk-calendar__day {
    font-size: 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .desk-leaf-flip-enter-from,
  .desk-leaf-flip-leave-to {
    transform: none;
  }
}
</style>
