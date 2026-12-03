<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import ChecklistTask from './ChecklistTask.vue'
import { taskCardId, type QuestPriority } from '../quests'
import type { TodayChecklistTask } from '../types'
const props = defineProps<{
  title: string
  tasks: TodayChecklistTask[]
  priorities: ReadonlyMap<string, QuestPriority>
  readonly: boolean
  showEstimate?: boolean
}>()
defineEmits<{ action: [task: TodayChecklistTask, complete: boolean] }>()
const revealed = ref('')
const nextContent = computed(() => props.tasks.find(t => t.continuation?.optional))
const contentKey = (task: TodayChecklistTask) => `${task.id}:${task.revision}`
const offDayCarry = computed(() => props.tasks.some(t => t.continuation?.referenceDay === false &&
  t.continuation.carried && !t.continuation.optional && t.completionPercent < 100))
const pending = computed(() => props.tasks.filter(t => t.completionPercent < 100 &&
  (!t.continuation?.optional || revealed.value === contentKey(t))))
</script>
<template>
  <li class="book-task">
    <h3>{{ title }}</h3>
    <p v-if="offDayCarry" class="carry-note">此前内容未完成，今天继续接续，不因资料轮换跳过。</p>
    <ul>
      <li v-for="task in pending" :key="task.id" class="book-content">
        <span class="content-origin">{{ task.continuation?.optional ? '继续学习 · 自选' : task.continuation?.carried ? '剩余内容' : '新内容' }}</span>
        <ul><ChecklistTask :task="task" :priority="priorities.get(taskCardId(task))" :readonly="readonly" :show-estimate="showEstimate" @action="(item,complete) => $emit('action',item,complete)" /></ul>
      </li>
    </ul>
    <details v-if="tasks.some(t => t.completionPercent >= 100)">
      <summary>已完成 · {{ tasks.filter(t => t.completionPercent >= 100).length }}</summary>
      <ul><ChecklistTask v-for="task in tasks.filter(t => t.completionPercent >= 100)" :key="task.id" :task="task" :readonly="readonly" @action="(item,complete) => $emit('action',item,complete)" /></ul>
    </details>
    <div v-if="nextContent && revealed !== contentKey(nextContent)" class="continue-learning">
      <p>{{ offDayCarry ? '上方保留未完成内容，后续内容可按需要自选。' : nextContent.continuation?.referenceDay === false ? '今天未安排本书，可按需要自选学习。' : '本书当天内容已完成，可以继续往后学。' }}</p>
      <ElButton size="small" :disabled="readonly" @click="revealed = contentKey(nextContent)">{{ nextContent.continuation?.referenceDay === false ? '自选学习本书内容' : '继续学习下一段' }}</ElButton>
    </div>
  </li>
</template>
<style scoped>
/* 博德之门 3 / 霍格沃茨厚书皮封折页护套 */
.book-task {
  position: relative;
  margin: 6px 0;
  padding: 16px 18px 16px 20px;
  border: 1px solid rgba(188, 152, 96, 0.42);
  border-left: 4px solid #b8823c;
  border-radius: 5px;
  background-color: #1c1513;
  background-image:
    radial-gradient(ellipse 65% 50% at 12% 0%, rgba(226, 178, 96, 0.12) 0%, transparent 62%),
    linear-gradient(90deg, rgba(8, 5, 4, 0.56) 0%, rgba(16, 11, 9, 0.16) 14px, transparent 28px),
    linear-gradient(180deg, rgba(24, 17, 15, 0.58) 0%, rgba(15, 11, 10, 0.74) 100%),
    var(--kaoyan-leather-tile);
  background-repeat: no-repeat, no-repeat, no-repeat, repeat;
  background-size: 100% 100%, 100% 100%, 100% 100%, 260px 260px;
  box-shadow:
    inset 0 1px 0 rgba(242, 218, 172, 0.16),
    inset 0 0 24px rgba(4, 3, 3, 0.72),
    0 8px 20px rgba(0, 0, 0, 0.62);
}

.book-task::before {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px dashed rgba(186, 150, 96, 0.22);
  border-radius: 3px;
  pointer-events: none;
}

.book-task h3 {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--kaoyan-display-font);
  font-size: 14.5px;
  margin: 0 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid transparent;
  border-image: linear-gradient(90deg, rgba(212, 174, 108, 0.54) 0%, rgba(212, 174, 108, 0.16) 72%, transparent 100%) 1;
  font-weight: 700;
  color: #f0d294;
  letter-spacing: 0.5px;
  line-height: 1.45;
  text-shadow: var(--kaoyan-chisel-text);
  overflow-wrap: anywhere;
}

.book-task h3::before {
  content: '';
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  transform: rotate(45deg);
  background: radial-gradient(circle at 32% 30%, #fff0c4 0%, #c69648 64%, #5e3e16 100%);
  border: 1px solid #241608;
  box-shadow: 0 0 7px rgba(226, 182, 100, 0.45);
}

ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.book-content {
  margin-top: 10px;
}

/* 中世纪泥金边注签 */
.content-origin {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
  padding: 2px 10px;
  border: 1px solid rgba(196, 160, 102, 0.44);
  border-radius: 2px;
  background: linear-gradient(180deg, rgba(44, 33, 22, 0.92) 0%, rgba(25, 19, 13, 0.96) 100%);
  box-shadow: inset 0 1px 0 rgba(244, 220, 176, 0.16), 0 2px 5px rgba(0, 0, 0, 0.50);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: #dfd0b4;
}

.content-origin::before {
  content: '✦';
  font-size: 8px;
  color: var(--kaoyan-gold-bright);
}

summary {
  font-size: 13px;
  color: var(--kaoyan-text-secondary);
  cursor: pointer;
  padding: 10px 0 6px;
}

.book-content :deep(.task-row) {
  padding: 14px 18px 14px 20px;
}

.book-content:nth-of-type(even) :deep(.task-row) {
  background-image:
    radial-gradient(ellipse 64% 90% at 18% 14%, rgba(255, 228, 178, 0.14) 0%, transparent 60%),
    linear-gradient(90deg, rgba(16, 10, 6, 0.44) 0%, rgba(22, 14, 8, 0.14) 3.5%, transparent 11%, transparent 92%, rgba(16, 10, 6, 0.28) 100%),
    linear-gradient(180deg, rgba(22, 14, 8, 0.24) 0%, transparent 16%, transparent 82%, rgba(14, 9, 5, 0.36) 100%),
    var(--kaoyan-vellum-tile-alt);
}

.continue-learning {
  margin-top: 13px;
  padding: 11px 14px 4px;
  border-top: 1px dashed rgba(196, 160, 102, 0.34);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.continue-learning p {
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  margin: 0;
  line-height: 1.5;
}

.carry-note {
  font-size: 12px;
  line-height: 1.6;
  color: #e6b268;
  margin: 0 0 10px;
  padding: 5px 10px;
  border-left: 2px solid var(--kaoyan-ochre);
  background: rgba(194, 116, 56, 0.10);
  border-radius: 0 3px 3px 0;
}

@media (max-width: 760px) {
  .book-task {
    padding: 14px 13px 14px 14px;
  }

  .continue-learning {
    flex-direction: column;
    align-items: stretch;
    padding-inline: 2px;
  }

  .continue-learning :deep(.el-button) {
    width: 100%;
  }
}
</style>
