<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElButton } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import { playWaxSeal } from '@/composables/useTactileSound'
import { taskCardId, type QuestPriority } from '../quests'
import { compactMinutes } from '../time'
import type { TodayChecklistTask } from '../types'
let sealUid = 0
const props = defineProps<{ task: TodayChecklistTask; readonly: boolean; showEstimate?: boolean; academic?: boolean; priority?: QuestPriority }>()
const sealGradId = `wax-seal-grad-${++sealUid}`
const sealInnerId = `wax-seal-inner-${sealUid}`
const counted = computed(() => props.task.activity?.mode === 'COUNT_STUDY' || props.task.activity?.mode === 'COUNT_REVIEW')
const numbered = computed(() => props.task.sequence?.mode === 'SELECT_BY_NUMBER')
const sessionActions = computed(() => !!props.task.activity && !props.task.continuation && !props.academic)
const emit = defineEmits<{ action: [task: TodayChecklistTask, complete: boolean] }>()
const justStamped = ref(false)
let stampTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.task.completionPercent,
  (next, prev) => {
    if (next >= 100 && (prev ?? 0) < 100) {
      playWaxSeal()
      justStamped.value = true
      clearTimeout(stampTimer)
      stampTimer = setTimeout(() => { justStamped.value = false }, 700)
    }
  }
)
function triggerAction(task: TodayChecklistTask, complete: boolean) {
  emit('action', task, complete)
}
onBeforeUnmount(() => { clearTimeout(stampTimer) })
</script>
<template>
  <li class="task-row" :id="priority ? taskCardId(task) : undefined" :tabindex="priority ? -1 : undefined"
    :class="{ 'task-row--done': task.completionPercent >= 100, 'task-row--top-priority': priority?.rank === 1 }">
    <span v-if="priority" class="task-priority" :class="{ 'task-priority--first': priority.rank === 1 }">
      <strong>优先级 {{ priority.rank }}</strong><span>{{ task.automaticReview?.dueDate ? '原到期' : '原定' }} {{ priority.date }}</span>
    </span>
    <span v-if="justStamped" class="task-stamp-spark" aria-hidden="true">
      <i class="spark-mote spark-mote--1">✦</i>
      <i class="spark-mote spark-mote--2">✧</i>
      <i class="spark-mote spark-mote--3">✦</i>
    </span>
    <button v-if="task.activity?.mode === 'CHECK_ONLY'" class="task-check" :class="{'task-check--done':task.completionPercent >= 100}" role="checkbox" :aria-checked="task.completionPercent >= 100" :aria-label="task.title" :disabled="readonly || !task.actionable" @click="triggerAction(task,task.completionPercent < 100)">{{ task.completionPercent >= 100 ? '✓' : '' }}</button>
    <button v-else-if="task.completionPercent < 100" class="task-check" :disabled="readonly || !task.actionable"
      :class="{ 'task-check--partial': task.completionPercent > 0 || task.academicCarry?.started }"
      :aria-label="`完成：${task.title}`" @click="triggerAction(task, true)"></button>
    <span v-else class="task-check task-check--done" aria-label="已完成">✓</span>
    <div class="task-main">
      <div class="task-title">{{ task.title }}</div>
      <p v-if="task.activity?.mode === 'CHECK_ONLY'" class="sequence-item">{{ task.activity.description }}<small>只确认是否完成 · 无需数量或时长 · 不增加新学量</small></p>
      <p v-else-if="task.activity && !task.continuation" class="sequence-item">{{ task.activity.description }}<small>{{ task.activity.mode === 'COUNT_REVIEW' ? '复习量单独记录，不增加新词量' : task.activity.mode === 'RECAP' ? '不重复增加完成量' : '完成量据实记录' }}</small></p>
      <p v-if="task.academicCarry?.lastNote && task.completionPercent < 100" class="sequence-item">上次进度：{{ task.academicCarry.lastNote }}</p>
      <p v-if="task.continuation && task.activity?.description" class="sequence-item">{{ task.activity.description }}</p>
      <p v-if="task.sequence" class="sequence-item">
        <a v-if="task.sequence.dayItem && !numbered" :href="task.sequence.dayItem.url" target="_blank" rel="noopener noreferrer">{{ task.sequence.dayItem.title }} ↗</a>
        <span v-else>{{ task.sequence.mode === 'SELECT_BY_NUMBER' ? '填写今天实际做的题号' : '题目清单已全部完成' }}</span>
        <small>{{ numbered ? '自选题号 · 每天不限题数 · 可分次填写' : '每天 1 题 · 完成后推进 · 漏做不积压' }}</small>
      </p>
      <div class="task-meta">
        <span class="task-kind" :class="{ 'task-kind--review': task.kind === 'REVIEW' || task.activity?.mode === 'COUNT_REVIEW' || task.activity?.mode === 'RECAP' || task.activity?.mode === 'CHECK_ONLY' }">{{ task.activity?.mode === 'COUNT_REVIEW' ? '复习' : task.activity?.mode === 'CHECK_ONLY' ? '完成确认' : task.activity?.mode === 'RECAP' ? '复盘' : task.kind === 'REVIEW' ? '复习' : '学习' }}</span>
        <span v-if="counted">{{ task.activity?.mode === 'COUNT_REVIEW' ? '今日已复习' : '今日新学' }} {{ task.recordedAmount == null && task.completionPercent >= 100 ? '数量未记录' : `${task.recordedAmount ?? 0} ${task.unitName}` }}</span>
        <span v-if="numbered">今日已完成 {{ task.recordedAmount ?? 0 }} 题</span>
        <span v-if="task.completionPercent > 0 && !numbered">{{ counted ? '已记录' : task.activity?.mode === 'CHECK_ONLY' ? '已完成' : sessionActions ? '本次已结束' : `已完成 ${Math.round(task.completionPercent * 10) / 10}%` }}</span>
        <span v-if="(showEstimate || academic) && task.kind === 'LEARNING' && task.activity?.mode !== 'CHECK_ONLY' && task.completionPercent < 100 && task.remainingMinutes != null" class="task-estimate">预计剩余 {{ compactMinutes(task.remainingMinutes) }}</span>
        <span v-if="!task.actionable && task.completionPercent < 100">{{ task.sequence ? '当前题目已完成或不在计划日期内' : '安排已取消或调整' }}</span>
      </div>
      <div v-if="!counted && (!task.activity || task.continuation) && !task.sequence && task.completionPercent > 0 && task.completionPercent < 100" class="task-progress" role="progressbar" :aria-label="`${task.title}完成进度`" :aria-valuenow="task.completionPercent" :aria-valuemin="0" :aria-valuemax="100"><span :style="{ width: `${Math.max(0, Math.min(100, task.completionPercent))}%` }"></span></div>
    </div>
    <div v-if="task.activity?.mode === 'CHECK_ONLY'" class="task-actions"><ElButton size="small" :disabled="readonly || !task.actionable" @click="$emit('action',task,task.completionPercent < 100)">{{ task.completionPercent >= 100 ? '取消完成' : '确认完成' }}</ElButton></div>
    <div v-else-if="counted" class="task-actions"><ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action',task,true)"><AppIcon name="edit" :size="16" />{{ task.completionPercent >= 100 ? '再记一笔' : '填写数量' }}</ElButton></div>
    <div v-else-if="numbered" class="task-actions"><ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action',task,true)"><AppIcon name="edit" :size="16" />{{ task.completionPercent >= 100 ? '继续填写' : '填写完成题号' }}</ElButton></div>
    <div v-else-if="task.completionPercent < 100" class="task-actions">
      <ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action', task, true)"><AppIcon name="check" :size="16" />{{ sessionActions ? '结束本次' : '完成' }}</ElButton>
      <ElButton size="small" :disabled="readonly || !task.actionable" @click="$emit('action', task, false)"><AppIcon name="list" :size="15" />{{ sessionActions ? '记一笔' : task.sequence ? '记尝试' : '剩余' }}</ElButton>
    </div>
    <div v-else class="task-wax-seal" :class="{ 'task-wax-seal--stamp': justStamped }" aria-hidden="true">
      <svg viewBox="0 0 64 64" class="task-wax-seal__svg" focusable="false">
        <defs>
          <radialGradient :id="sealGradId" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#c43a47" />
            <stop offset="42%" stop-color="#8b1b26" />
            <stop offset="82%" stop-color="#580e16" />
            <stop offset="100%" stop-color="#38070c" />
          </radialGradient>
          <radialGradient :id="sealInnerId" cx="62%" cy="68%" r="74%">
            <stop offset="0%" stop-color="#9e2430" />
            <stop offset="68%" stop-color="#69121c" />
            <stop offset="100%" stop-color="#3e080e" />
          </radialGradient>
        </defs>
        <path
          d="M32 3.4 C36.2 2.8 40.1 4.6 43.2 6.8 C46.8 6.4 51.2 8.7 53.3 12.1 C56.7 14.3 59.1 18.2 58.6 22.1 C61.3 25.3 61.9 30.2 59.8 34.1 C61.2 38.2 59.6 43.1 56.3 45.8 C55.6 50.1 52.3 54.0 48.0 55.1 C45.2 58.6 40.4 60.4 36.2 59.3 C32.5 61.6 27.3 61.2 24.0 58.7 C19.6 59.4 15.1 57.1 13.0 53.5 C9.1 51.6 6.2 47.6 6.5 43.2 C3.5 39.8 2.8 34.7 4.9 30.5 C3.4 26.2 5.0 21.1 8.5 18.4 C9.3 14.0 12.8 10.2 17.2 9.2 C20.1 5.6 25.0 3.8 29.2 4.8 C30.1 4.1 31.1 3.6 32 3.4 Z"
          :fill="`url(#${sealGradId})`"
          stroke="#2c060a"
          stroke-width="1.2"
        />
        <path
          d="M14.5 15.5 C21 8.5 34 6.5 44 10.5"
          fill="none"
          stroke="rgba(255, 196, 198, 0.36)"
          stroke-width="1.4"
          stroke-linecap="round"
        />
        <circle cx="32" cy="32" r="20.5" :fill="`url(#${sealInnerId})`" stroke="#32060b" stroke-width="1.6" />
        <circle cx="32" cy="32" r="19.1" fill="none" stroke="rgba(244, 168, 174, 0.24)" stroke-width="0.8" />
        <circle cx="32" cy="32" r="16.4" fill="none" stroke="rgba(236, 200, 128, 0.58)" stroke-width="0.9" stroke-dasharray="2.2 1.8" />
        <text x="32" y="34.5" text-anchor="middle" class="task-wax-seal__cn">已毕</text>
        <text x="32" y="44.2" text-anchor="middle" class="task-wax-seal__en">SEALED</text>
      </svg>
    </div>
  </li>
</template>
<style scoped>
.sequence-item {
  margin: 3px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-parchment-sub);
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.88);
}

.sequence-item a {
  color: #E2C68D;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-color: rgba(226, 198, 141, 0.52);
}

.sequence-item small {
  display: block;
  margin-top: 2px;
  color: #B9AC94;
  font-size: 11.5px;
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.86);
}

/* Z2 核心物理化载体：无缝手抄棉麻羊皮纸页（告别 100% 拉伸糊图，桌面与手机长卡恒定 4K 锐利） */
.task-row {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 15px 22px 15px 24px;
  border: 1px solid rgba(190, 156, 102, 0.34);
  border-top-color: rgba(222, 190, 132, 0.48);
  border-bottom-color: rgba(24, 17, 10, 0.88);
  border-radius: 3px;
  background-color: #4f4030;
  background-image:
    radial-gradient(ellipse 68% 92% at 14% 12%, rgba(255, 232, 184, 0.17) 0%, transparent 62%),
    linear-gradient(90deg, rgba(16, 10, 6, 0.44) 0%, rgba(22, 14, 8, 0.14) 3.5%, transparent 11%, transparent 92%, rgba(16, 10, 6, 0.28) 100%),
    linear-gradient(180deg, rgba(22, 14, 8, 0.22) 0%, transparent 16%, transparent 82%, rgba(14, 9, 5, 0.34) 100%),
    var(--kaoyan-vellum-tile);
  background-repeat: no-repeat, no-repeat, no-repeat, repeat;
  background-size: 100% 100%, 100% 100%, 100% 100%, 290px 290px;
  box-shadow:
    inset 0 1px 0 rgba(252, 234, 196, 0.24),
    inset 0 0 22px rgba(20, 13, 7, 0.48),
    inset 4px 0 8px rgba(10, 6, 3, 0.38),
    0 2px 0 rgba(36, 27, 19, 0.92),
    0 3px 0 rgba(164, 132, 86, 0.22),
    0 8px 18px rgba(4, 3, 2, 0.78);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, border-color 200ms ease, filter 200ms ease;
}

.task-row:nth-of-type(even) {
  background-color: #483a2c;
  background-image:
    radial-gradient(ellipse 64% 90% at 18% 14%, rgba(255, 228, 178, 0.14) 0%, transparent 60%),
    linear-gradient(90deg, rgba(16, 10, 6, 0.44) 0%, rgba(22, 14, 8, 0.14) 3.5%, transparent 11%, transparent 92%, rgba(16, 10, 6, 0.28) 100%),
    linear-gradient(180deg, rgba(22, 14, 8, 0.24) 0%, transparent 16%, transparent 82%, rgba(14, 9, 5, 0.36) 100%),
    var(--kaoyan-vellum-tile-alt);
}

/* 泥金手抄本双细线页框与四角小卷草（矢量缩放，永不发糊） */
.task-row::before {
  content: '';
  position: absolute;
  inset: 5px;
  z-index: 0;
  pointer-events: none;
  border: 1px solid rgba(214, 182, 122, 0.20);
  border-radius: 2px;
  background-image:
    var(--kaoyan-vellum-corner-tl),
    var(--kaoyan-vellum-corner-tr),
    var(--kaoyan-vellum-corner-bl),
    var(--kaoyan-vellum-corner-br);
  background-repeat: no-repeat;
  background-position: left top, right top, left bottom, right bottom;
  background-size: 14px 14px;
}

/* 书页左缘微缝与暗金装订高光线 */
.task-row::after {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  bottom: 7px;
  width: 2.5px;
  z-index: 1;
  border-radius: 0 2px 2px 0;
  background: linear-gradient(180deg, rgba(214, 180, 118, 0.16) 0%, rgba(214, 180, 118, 0.56) 50%, rgba(214, 180, 118, 0.16) 100%);
  opacity: 0.72;
  pointer-events: none;
  transition: opacity 200ms ease, background 200ms ease;
}

.task-row:not(.task-row--done):hover {
  transform: translateY(-1.5px);
  border-color: rgba(224, 192, 132, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(255, 240, 204, 0.32),
    inset 0 0 22px rgba(24, 15, 8, 0.42),
    inset 4px 0 8px rgba(10, 6, 3, 0.36),
    0 2px 0 rgba(42, 31, 22, 0.94),
    0 3px 0 rgba(204, 168, 108, 0.34),
    0 12px 24px rgba(3, 2, 2, 0.86);
}

.task-row:not(.task-row--done):hover::after {
  opacity: 1;
}

/* 优先级 1：魂系暗金呼吸边光 + 朱砂泥金书签 */
@keyframes kaoyanTopPriorityEmber {
  0%,
  100% {
    box-shadow:
      inset 0 1px 0 rgba(255, 238, 194, 0.30),
      inset 0 0 22px rgba(24, 15, 8, 0.44),
      0 2px 0 rgba(36, 27, 19, 0.92),
      0 0 0 1px rgba(218, 174, 96, 0.28),
      0 10px 22px rgba(4, 3, 2, 0.82);
  }
  50% {
    box-shadow:
      inset 0 1px 0 rgba(255, 242, 206, 0.42),
      inset 0 0 22px rgba(36, 22, 10, 0.38),
      0 2px 0 rgba(36, 27, 19, 0.92),
      0 0 14px rgba(224, 178, 92, 0.26),
      0 10px 24px rgba(4, 3, 2, 0.86);
  }
}

.task-row--top-priority:not(.task-row--done) {
  border-color: rgba(224, 186, 114, 0.56);
  animation: kaoyanTopPriorityEmber 5.8s ease-in-out infinite;
}

.task-row--top-priority:not(.task-row--done)::after {
  width: 3px;
  background: linear-gradient(180deg, rgba(168, 52, 64, 0.4) 0%, #e8c376 50%, rgba(168, 52, 64, 0.4) 100%);
  opacity: 1;
}

.task-row > * {
  position: relative;
  z-index: 1;
}

/* 泥金朱砂封签（中世纪手抄本 Rubrication 风格） */
.task-priority {
  grid-column: 1 / -1;
  justify-self: start;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 9px;
  margin-bottom: -4px;
  padding: 2px 10px 2px 8px;
  border: 1px solid rgba(198, 162, 102, 0.56);
  border-left: 3px solid #c99c4e;
  border-radius: 2px;
  background: linear-gradient(180deg, rgba(48, 34, 22, 0.94) 0%, rgba(28, 20, 14, 0.96) 100%);
  box-shadow: inset 0 1px 0 rgba(246, 224, 178, 0.20), 0 2px 6px rgba(0, 0, 0, 0.54);
  color: #e9d9ba;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.task-priority strong {
  font-family: var(--kaoyan-display-font);
  letter-spacing: 0.4px;
  color: #fce0a4;
}

.task-priority--first {
  border-color: rgba(224, 178, 102, 0.72);
  border-left-color: #d4525e;
  background: linear-gradient(180deg, rgba(96, 28, 36, 0.94) 0%, rgba(56, 16, 22, 0.96) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 228, 198, 0.24), 0 0 10px rgba(176, 52, 64, 0.28), 0 2px 6px rgba(0, 0, 0, 0.62);
}

.task-priority--first strong {
  color: #fff0c8;
}

@keyframes kaoyanPriorityPulse {
  0% {
    box-shadow: 0 0 0 0 rgba(236, 198, 122, 0.78), 0 10px 24px rgba(0, 0, 0, 0.85);
  }
  100% {
    box-shadow: 0 0 0 10px rgba(236, 198, 122, 0), 0 10px 24px rgba(0, 0, 0, 0.85);
  }
}

.task-row[tabindex] {
  scroll-margin-block-start: 72px;
}

.task-row[tabindex]:focus {
  outline: 2px solid #f0cb84;
  outline-offset: 3px;
  animation: kaoyanPriorityPulse 0.75s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes kaoyanSparkRise {
  0% {
    opacity: 0;
    transform: translate(-50%, 4px) scale(0.6);
  }
  26% {
    opacity: 1;
    transform: translate(calc(-50% + var(--sx, 0px)), -10px) scale(1.12);
  }
  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--sx, 0px) * 1.8), -32px) scale(0.75);
  }
}

.task-stamp-spark {
  position: absolute;
  left: 42px;
  top: 14px;
  z-index: 4;
  pointer-events: none;
}

.spark-mote {
  position: absolute;
  font-style: normal;
  line-height: 1;
  color: #fce6b2;
  text-shadow: 0 0 10px rgba(238, 198, 118, 0.94), 0 1px 3px rgba(0, 0, 0, 0.85);
  animation: kaoyanSparkRise 0.68s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.spark-mote--1 { font-size: 14px; --sx: 0px; animation-delay: 0ms; }
.spark-mote--2 { font-size: 10px; --sx: -13px; animation-delay: 50ms; }
.spark-mote--3 { font-size: 11px; --sx: 14px; animation-delay: 90ms; }

/* 暗黑 4 式凹陷锻铁镶边勾框 */
.task-check {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #f4e8ce;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.task-check::before {
  content: '';
  position: absolute;
  inset: 4px;
  border: 1.5px solid #8a724e;
  border-right-color: #463724;
  border-bottom-color: #362a1b;
  border-radius: 3px;
  background: linear-gradient(160deg, #1b1510 0%, #2b2118 100%);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.88),
    inset 0 0 0 1px rgba(10, 8, 6, 0.82),
    0 1px 0 rgba(242, 222, 184, 0.32);
  z-index: -1;
  transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
}

.task-check:hover:not(:disabled)::before {
  border-color: #d6b472;
  background: linear-gradient(160deg, #4b1d23 0%, #2a1014 100%);
  box-shadow:
    inset 0 1px 3px rgba(0, 0, 0, 0.72),
    0 0 8px rgba(212, 168, 92, 0.30);
}

.task-check:disabled {
  cursor: default;
  opacity: 0.48;
}

@keyframes kaoyanWaxStamp {
  0% {
    transform: scale(1.22);
  }
  55% {
    transform: scale(0.94);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes kaoyanSealHalo {
  0% {
    transform: scale(0.72);
    opacity: 0.72;
  }
  100% {
    transform: scale(1.55);
    opacity: 0;
  }
}

.task-check--done {
  animation: kaoyanWaxStamp 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.task-check--done::before {
  background: radial-gradient(circle at 38% 32%, #447c5f 0%, #274a38 72%, #183024 100%);
  border-color: #b89860;
  box-shadow:
    inset 0 1px 2px rgba(218, 246, 230, 0.34),
    0 0 8px rgba(78, 138, 107, 0.34),
    0 1px 3px rgba(0, 0, 0, 0.78);
}

.task-check--done::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 3px;
  border: 1.5px solid rgba(134, 212, 166, 0.72);
  pointer-events: none;
  opacity: 0;
  animation: kaoyanSealHalo 0.48s ease-out forwards;
}

.task-check--partial::before {
  border-color: #9e7840;
  background: radial-gradient(circle at 38% 32%, #4e371c 0%, #2d1f10 75%, #1c1309 100%);
}

.task-check--partial::after {
  content: '';
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: #d4b472;
}

.task-main {
  min-width: 0;
}

.task-title {
  font-family: var(--kaoyan-display-font);
  font-size: 15.5px;
  line-height: 1.44;
  font-weight: 700;
  letter-spacing: 0.3px;
  color: var(--text-parchment-ink);
  text-shadow: 0 1px 2px rgba(14, 9, 5, 0.78);
  overflow-wrap: anywhere;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-top: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-parchment-sub);
  text-shadow: 0 1px 1.5px rgba(14, 9, 5, 0.72);
  font-variant-numeric: tabular-nums;
}

.task-kind {
  font-size: 11px;
  font-weight: 600;
  border-radius: 2px;
  padding: 1px 7px;
  background: rgba(28, 19, 12, 0.86);
  border: 1px solid rgba(186, 152, 98, 0.48);
  color: #e4c98f;
  text-shadow: none;
  box-shadow: inset 0 1px 0 rgba(250, 232, 194, 0.14);
}

.task-kind--review {
  background: linear-gradient(180deg, rgba(102, 30, 38, 0.92) 0%, rgba(68, 18, 24, 0.94) 100%);
  border-color: rgba(212, 174, 114, 0.56);
  color: #f7ebd2;
}

.task-estimate {
  color: #f3ce88;
  font-weight: 700;
}

/* 已完成任务：羊皮纸温润微沉，左侧孔雀石绿印章与右侧朱红火漆形成古籍归档对照 */
.task-row--done {
  border-color: rgba(164, 136, 92, 0.28);
  filter: saturate(0.92);
}

.task-row--done::after {
  background: linear-gradient(180deg, rgba(78, 138, 107, 0.22) 0%, rgba(104, 178, 138, 0.72) 50%, rgba(78, 138, 107, 0.22) 100%);
}

.task-row--done:hover {
  transform: translateY(-1px);
  filter: saturate(0.98) brightness(1.04);
}

.task-row--done .task-title {
  color: var(--text-parchment-ink);
  text-shadow: 0 1px 2px rgba(14, 9, 5, 0.78);
  text-decoration: line-through;
  text-decoration-color: rgba(224, 192, 130, 0.62);
  text-decoration-thickness: 1.5px;
}

.task-row--done .sequence-item,
.task-row--done .sequence-item small,
.task-row--done .task-meta {
  color: var(--text-parchment-sub);
  text-shadow: 0 1px 1.5px rgba(14, 9, 5, 0.72);
}

.task-row--done .sequence-item a {
  color: #e8cc92;
}

.task-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
  max-width: 240px;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.68));
}

.task-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

/* 羊皮纸上的凿刻古铜铭牌按钮（柔和金属斜边 + 暖象牙铭文） */
.task-actions :deep(.el-button) {
  min-height: 35px;
  min-width: 88px;
  padding: 7px 14px;
  font-family: var(--kaoyan-display-font);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.6px;
  border-radius: 4px;
  background:
    var(--kaoyan-paper-grain),
    linear-gradient(180deg, #564532 0%, #392d21 50%, #261e16 100%) !important;
  border: 1.5px solid rgba(204, 174, 118, 0.66) !important;
  border-bottom-color: rgba(94, 74, 44, 0.78) !important;
  color: #f7ecd6 !important;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.88);
  box-shadow:
    inset 0 0 0 1px rgba(14, 11, 8, 0.78),
    inset 0 1.5px 2px rgba(248, 230, 192, 0.28),
    inset 0 -3px 5px rgba(0, 0, 0, 0.74),
    0 0 0 1px rgba(12, 10, 8, 0.84) !important;
}

.task-actions :deep(.el-button--primary.is-plain) {
  background:
    var(--kaoyan-paper-grain),
    linear-gradient(180deg, #6e4e2e 0%, #4d351e 52%, #352312 100%) !important;
  border-color: rgba(224, 192, 132, 0.78) !important;
}

.task-actions :deep(.el-button:hover:not(:disabled)) {
  background:
    var(--kaoyan-paper-grain),
    linear-gradient(180deg, #7c353d 0%, #582229 52%, #3d161b 100%) !important;
  border-color: rgba(236, 206, 146, 0.90) !important;
  color: #fff6e4 !important;
  transform: translateY(-1px);
}

.task-progress {
  position: relative;
  height: 7px;
  max-width: 340px;
  margin-top: 9px;
  border-radius: 2px;
  background: rgba(24, 17, 11, 0.82);
  border: 1px solid rgba(154, 124, 78, 0.45);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.88);
  overflow: hidden;
}

.task-progress span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #742630 0%, #c89444 76%, #fae2a6 100%);
  box-shadow: 0 0 8px rgba(232, 186, 98, 0.56);
}

@keyframes kaoyanWaxSealImpact {
  0% {
    opacity: 0;
    transform: rotate(-22deg) scale(1.56);
    filter: drop-shadow(0 12px 16px rgba(0, 0, 0, 0.72));
  }
  58% {
    opacity: 1;
    transform: rotate(-10deg) scale(0.92);
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.85));
  }
  100% {
    opacity: 0.96;
    transform: rotate(-12deg) scale(1);
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.62));
  }
}

.task-wax-seal {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-left: 6px;
  flex-shrink: 0;
  transform: rotate(-12deg);
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.62));
  opacity: 0.96;
  pointer-events: none;
  user-select: none;
}

.task-wax-seal--stamp {
  animation: kaoyanWaxSealImpact 0.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.task-wax-seal__svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.task-wax-seal__cn {
  font-family: var(--kaoyan-display-font);
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 1px;
  fill: #f6dca4;
  filter: drop-shadow(0 1px 1px rgba(24, 3, 6, 0.92));
}

.task-wax-seal__en {
  font-family: var(--kaoyan-roman-font);
  font-size: 5.8px;
  font-weight: 700;
  letter-spacing: 1.3px;
  fill: rgba(243, 212, 152, 0.84);
}

@media (max-width: 760px) {
  .task-row {
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 10px;
    padding: 14px 15px 14px 16px;
    background-size: 100% 100%, 100% 100%, 100% 100%, 240px 240px;
  }

  .task-row::before {
    inset: 4px;
    background-size: 12px 12px;
  }

  .task-row:has(.task-wax-seal) {
    padding-right: 60px;
  }

  .task-wax-seal {
    position: absolute;
    right: 11px;
    top: 50%;
    width: 42px;
    height: 42px;
    margin: 0;
    transform: translateY(-50%) rotate(-12deg);
  }

  .task-wax-seal--stamp {
    animation: none;
  }

  .task-check {
    width: 44px;
    height: 44px;
    margin-left: -6px;
    align-self: start;
  }

  .task-check::before {
    inset: 9px;
  }

  .task-title {
    font-size: 15px;
  }

  .task-actions {
    grid-column: 1 / -1;
    width: 100%;
    max-width: none;
    justify-content: stretch;
    margin-top: 4px;
    gap: 8px;
    filter: none;
  }

  .task-actions :deep(.el-button) {
    flex: 1;
    min-width: 0;
    min-height: 42px;
    padding: 9px 12px;
    font-size: 13.5px;
    letter-spacing: 0.8px;
  }

  .task-progress {
    max-width: none;
  }
}
</style>
