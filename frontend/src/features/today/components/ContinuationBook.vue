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
.book-task {
  margin: 4px 0;
  padding: 14px 16px;
  border: 1px solid rgba(154, 128, 86, 0.30);
  border-left: 3px solid var(--kaoyan-ochre);
  border-radius: 4px;
  background: var(--kaoyan-lattice-svg), rgba(18, 16, 14, 0.46);
  box-shadow: inset 0 0 18px rgba(4, 5, 5, 0.50), 0 4px 12px rgba(0, 0, 0, 0.44);
}

.book-task h3 {
  font-family: var(--kaoyan-display-font);
  font-size: 14px;
  margin: 0 0 8px;
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
  letter-spacing: 0.4px;
  line-height: 1.5;
  text-shadow: var(--kaoyan-chisel-text);
  overflow-wrap: anywhere;
}

ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.book-content {
  margin-top: 10px;
}

.content-origin {
  display: inline-block;
  margin-bottom: 6px;
  padding: 2px 9px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 3px;
  background: #241e17;
  font-size: 11px;
  font-weight: 500;
  color: #cbbda4;
}

summary {
  font-size: 13px;
  color: var(--kaoyan-text-secondary);
  cursor: pointer;
  padding: 10px 0 6px;
}

.book-content :deep(.task-row) {
  padding: 13px 18px;
}

.book-content:nth-of-type(even) :deep(.task-row) {
  background-image: url('../../../assets/theme/parchment-scroll-alt.webp');
}

.continue-learning {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--kaoyan-border);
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
  color: var(--kaoyan-warning);
  margin: 0 0 10px;
}

@media (max-width: 760px) {
  .book-task {
    padding: 14px;
  }

  .continue-learning {
    flex-direction: column;
    align-items: stretch;
  }

  .continue-learning :deep(.el-button) {
    width: 100%;
  }
}
</style>
