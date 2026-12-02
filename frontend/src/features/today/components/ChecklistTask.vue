<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ElButton } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import { playWaxSeal } from '@/composables/useTactileSound'
import { taskCardId, type QuestPriority } from '../quests'
import { compactMinutes } from '../time'
import type { TodayChecklistTask } from '../types'
const props = defineProps<{ task: TodayChecklistTask; readonly: boolean; showEstimate?: boolean; priority?: QuestPriority }>()
const counted = computed(() => props.task.activity?.mode === 'COUNT_STUDY' || props.task.activity?.mode === 'COUNT_REVIEW')
const numbered = computed(() => props.task.sequence?.mode === 'SELECT_BY_NUMBER')
const emit = defineEmits<{ action: [task: TodayChecklistTask, complete: boolean] }>()
const justStamped = ref(false)
let stampTimer: ReturnType<typeof setTimeout> | undefined
function triggerAction(task: TodayChecklistTask, complete: boolean) {
  if (complete) {
    playWaxSeal()
    justStamped.value = true
    clearTimeout(stampTimer)
    stampTimer = setTimeout(() => { justStamped.value = false }, 700)
  }
  emit('action', task, complete)
}
onBeforeUnmount(() => { clearTimeout(stampTimer) })
</script>
<template>
  <li class="task-row" :id="priority ? taskCardId(task) : undefined" :tabindex="priority ? -1 : undefined"
    :class="{ 'task-row--done': task.completionPercent >= 100 }">
    <span v-if="priority" class="task-priority">
      <strong>优先级 {{ priority.rank }}</strong><span>{{ task.automaticReview?.dueDate ? '原到期' : '原定' }} {{ priority.date }}</span>
    </span>
    <span v-if="justStamped" class="task-stamp-spark" aria-hidden="true">✦</span>
    <button v-if="task.activity?.mode === 'CHECK_ONLY'" class="task-check" :class="{'task-check--done':task.completionPercent >= 100}" role="checkbox" :aria-checked="task.completionPercent >= 100" :aria-label="task.title" :disabled="readonly || !task.actionable" @click="triggerAction(task,task.completionPercent < 100)">{{ task.completionPercent >= 100 ? '✓' : '' }}</button>
    <button v-else-if="task.completionPercent < 100" class="task-check" :disabled="readonly || !task.actionable"
      :class="{ 'task-check--partial': task.completionPercent > 0 }"
      :aria-label="`完成：${task.title}`" @click="triggerAction(task, true)"></button>
    <span v-else class="task-check task-check--done" aria-label="已完成">✓</span>
    <div class="task-main">
      <div class="task-title">{{ task.title }}</div>
      <p v-if="task.activity?.mode === 'CHECK_ONLY'" class="sequence-item">{{ task.activity.description }}<small>只确认是否完成 · 无需数量或时长 · 不增加新学量</small></p>
      <p v-else-if="task.activity && !task.continuation" class="sequence-item">{{ task.activity.description }}<small>{{ task.activity.mode === 'COUNT_REVIEW' ? '复习量单独记录，不增加新词量' : task.activity.mode === 'RECAP' ? '不重复增加完成量' : '完成量据实记录' }}</small></p>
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
        <span v-if="task.completionPercent > 0 && !numbered">{{ counted ? '已记录' : task.activity?.mode === 'CHECK_ONLY' ? '已完成' : task.activity && !task.continuation ? '本次已结束' : `已完成 ${Math.round(task.completionPercent * 10) / 10}%` }}</span>
        <span v-if="showEstimate && task.kind === 'LEARNING' && task.activity?.mode !== 'CHECK_ONLY' && task.completionPercent < 100 && task.remainingMinutes != null" class="task-estimate">预计剩余 {{ compactMinutes(task.remainingMinutes) }}</span>
        <span v-if="!task.actionable && task.completionPercent < 100">{{ task.sequence ? '当前题目已完成或不在计划日期内' : '安排已取消或调整' }}</span>
      </div>
      <div v-if="!counted && (!task.activity || task.continuation) && !task.sequence && task.completionPercent > 0 && task.completionPercent < 100" class="task-progress" role="progressbar" :aria-label="`${task.title}完成进度`" :aria-valuenow="task.completionPercent" :aria-valuemin="0" :aria-valuemax="100"><span :style="{ width: `${Math.max(0, Math.min(100, task.completionPercent))}%` }"></span></div>
    </div>
    <div v-if="task.activity?.mode === 'CHECK_ONLY'" class="task-actions"><ElButton size="small" :disabled="readonly || !task.actionable" @click="$emit('action',task,task.completionPercent < 100)">{{ task.completionPercent >= 100 ? '取消完成' : '确认完成' }}</ElButton></div>
    <div v-else-if="counted" class="task-actions"><ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action',task,true)"><AppIcon name="edit" :size="16" />{{ task.completionPercent >= 100 ? '再记一笔' : '填写数量' }}</ElButton></div>
    <div v-else-if="numbered" class="task-actions"><ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action',task,true)"><AppIcon name="edit" :size="16" />{{ task.completionPercent >= 100 ? '继续填写' : '填写完成题号' }}</ElButton></div>
    <div v-else-if="task.completionPercent < 100" class="task-actions">
      <ElButton size="small" type="primary" plain :disabled="readonly || !task.actionable" @click="$emit('action', task, true)"><AppIcon name="check" :size="16" />{{ task.activity && !task.continuation ? '结束本次' : task.sequence?.mode === 'SELECT_BY_NUMBER' ? '填写题号' : '完成' }}</ElButton>
      <ElButton size="small" :disabled="readonly || !task.actionable" @click="$emit('action', task, false)"><AppIcon name="list" :size="15" />{{ task.activity && !task.continuation ? '记一笔' : task.sequence ? '记尝试' : '剩余' }}</ElButton>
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

/* Z2 核心物理化载体：陈年折痕手撕羊皮纸卷轴（奇偶交错两张独立纸张折痕，避免重复单调色块） */
.task-row {
  position: relative;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: 13px;
  padding: 14px 22px;
  border: 0;
  border-radius: 0;
  background-color: transparent;
  background-image: url('../../../assets/theme/parchment-scroll.webp');
  background-repeat: no-repeat;
  background-size: 100% 100%;
  filter: drop-shadow(0 5px 12px rgba(0, 0, 0, 0.76));
  transition: transform 200ms ease, filter 200ms ease;
}

.task-row:nth-of-type(even) {
  background-image: url('../../../assets/theme/parchment-scroll-alt.webp');
}

.task-row:not(.task-row--done):hover {
  transform: translateY(-1px);
  filter: brightness(1.07) drop-shadow(0 7px 16px rgba(0, 0, 0, 0.84));
}

.task-row > * {
  position: relative;
  z-index: 1;
}

.task-priority {
  grid-column: 1 / -1;
  justify-self: start;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  margin-bottom: -5px;
  padding: 2px 8px;
  border: 1px solid #998052;
  border-radius: 3px;
  background: #352719;
  color: #e9d8b7;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.task-priority strong {
  color: #ffdc99;
}

.task-row[tabindex] {
  scroll-margin-block-start: 72px;
}

.task-row[tabindex]:focus {
  outline: 2px solid #eac488;
  outline-offset: 3px;
}

@keyframes kaoyanSparkRise {
  0% {
    opacity: 0;
    transform: translate(-50%, 4px) scale(0.65);
  }
  25% {
    opacity: 1;
    transform: translate(-50%, -8px) scale(1.12);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -28px) scale(0.85);
  }
}

.task-stamp-spark {
  position: absolute;
  left: 38px;
  top: 12px;
  z-index: 4;
  font-size: 14px;
  line-height: 1;
  color: #fae6b4;
  text-shadow: 0 0 10px rgba(232, 198, 124, 0.92), 0 1px 3px rgba(0, 0, 0, 0.85);
  pointer-events: none;
  animation: kaoyanSparkRise 0.68s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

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
  color: #f0e3c8;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.task-check::before {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1.5px solid #4e3f2d;
  border-radius: 2px;
  background: rgba(34, 26, 18, 0.82);
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.78),
    0 1px 0 rgba(232, 214, 178, 0.42);
  z-index: -1;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.task-check:hover:not(:disabled)::before {
  border-color: #2b2014;
  background: #472025;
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
  color: var(--text-parchment-ink);
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.92);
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
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.88);
  font-variant-numeric: tabular-nums;
}

.task-kind {
  font-size: 11px;
  font-weight: 600;
  border-radius: 2px;
  padding: 1px 7px;
  background: rgba(34, 24, 15, 0.82);
  border: 1px solid rgba(164, 134, 88, 0.45);
  color: #D8BE86;
  text-shadow: none;
}

.task-kind--review {
  background: rgba(82, 26, 33, 0.88);
  border-color: rgba(196, 164, 107, 0.52);
  color: #F2E4C8;
}

.task-estimate {
  color: #E6C17D;
  font-weight: 700;
}

/* 已完成任务：与进行中任务保持完全一致的羊皮纸色泽与明度，仅通过左侧孔雀石绿勾选印章区分完成状态 */
.task-row--done {
  filter: drop-shadow(0 5px 12px rgba(0, 0, 0, 0.76));
}

.task-row--done:hover {
  transform: translateY(-1px);
  filter: brightness(1.07) drop-shadow(0 7px 16px rgba(0, 0, 0, 0.84));
}

.task-row--done .task-title {
  color: var(--text-parchment-ink);
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.92);
  text-decoration: line-through;
  text-decoration-color: rgba(216, 184, 124, 0.56);
  text-decoration-thickness: 1.5px;
}

.task-row--done .sequence-item,
.task-row--done .sequence-item small,
.task-row--done .task-meta {
  color: var(--text-parchment-sub);
  text-shadow: 0 1px 2px rgba(20, 14, 8, 0.88);
}

.task-row--done .sequence-item a {
  color: #E2C68D;
}

.task-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
  max-width: 240px;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.76));
}

.task-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

/* 羊皮纸上的凿刻古铜暗铁小铭牌按钮（4px 锐利倒角 + 内嵌暗金细线 + 烛光悬停提亮） */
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
    linear-gradient(180deg, #4b4032 0%, #312a22 48%, #1f1b16 100%) !important;
  border: 1.5px solid rgba(192, 164, 114, 0.62) !important;
  border-bottom-color: rgba(94, 76, 48, 0.72) !important;
  color: #f3e8d2 !important;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.90);
  box-shadow:
    inset 0 0 0 1px rgba(14, 11, 8, 0.82),
    inset 0 2px 2px rgba(242, 224, 188, 0.24),
    inset 0 -3px 5px rgba(0, 0, 0, 0.80),
    0 0 0 1px rgba(12, 10, 8, 0.88) !important;
}

.task-actions :deep(.el-button:hover:not(:disabled)) {
  background:
    var(--kaoyan-paper-grain),
    linear-gradient(180deg, #644b31 0%, #453321 50%, #2d2014 100%) !important;
  border-color: rgba(224, 194, 136, 0.88) !important;
  color: #fcf2de !important;
  transform: translateY(-1px);
}

.task-progress {
  height: 6px;
  max-width: 340px;
  margin-top: 9px;
  border-radius: 2px;
  background: rgba(34, 26, 18, 0.72);
  border: 1px solid rgba(72, 56, 36, 0.65);
  overflow: hidden;
}

.task-progress span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #5e242b 0%, #9c6f32 100%);
}

@media (max-width: 760px) {
  .task-row {
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 10px;
    padding: 13px 14px;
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
    margin-top: 2px;
    gap: 8px;
  }

  .task-actions :deep(.el-button) {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 10px 12px;
    font-size: 14px;
  }

  .task-progress {
    max-width: none;
  }
}
</style>
