<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import { reviewDateExplanation } from '@/features/review/dateExplanation'
import ChecklistTask from './ChecklistTask.vue'
import { taskCardId, type QuestPriority } from '../quests'
import type { TodayChecklistTask } from '../types'

const props = defineProps<{ title: string; tasks: TodayChecklistTask[]; readonly: boolean; priorities: ReadonlyMap<string, QuestPriority> }>()
defineEmits<{ action: [task: TodayChecklistTask, complete: boolean] }>()
const revealed = ref('')
const current = computed(() => props.tasks.find(t => t.completionPercent < 100))
const key = (task: TodayChecklistTask) => `${task.id}:${task.version}`
const visible = computed(() => current.value && (!current.value.automaticReview?.optional || revealed.value === key(current.value)))
const completed = computed(() => props.tasks.filter(t => t.completionPercent >= 100))
</script>

<template>
  <li class="review-book">
    <h4>{{ title }}</h4>
    <template v-if="current">
      <p class="review-queue-note">待复习 {{ current.automaticReview?.remainingCount }} 段 · 先逾期，再今天到期</p>
      <div v-if="visible" class="review-current">
        <p class="review-due">{{ current.automaticReview!.overdueDays > 0 ? `逾期 ${current.automaticReview!.overdueDays} 天` : '今天到期' }} · 原到期日 {{ current.automaticReview?.dueDate }} · 第{{ current.automaticReview?.round }}次复习</p>
        <p v-if="current.automaticReview?.selectionReason" class="review-queue-note">{{ current.automaticReview.selectionReason }}</p>
        <p class="review-queue-note">{{ reviewDateExplanation(current.automaticReview?.dateSource) }}</p>
        <ul><ChecklistTask :task="current" :priority="priorities.get(taskCardId(current))" :readonly="readonly" @action="(task, complete) => $emit('action', task, complete)" /></ul>
      </div>
      <div v-else class="continue-review">
        <p>这一项已复习完成，还可以继续处理下一项。</p>
        <ElButton :disabled="readonly" @click="revealed = key(current)">继续复习下一项</ElButton>
      </div>
    </template>
    <p v-else class="review-queue-note">今天到期的内容已复习完。</p>
    <details v-if="completed.length" class="review-completed">
      <summary>今日已复习 · {{ completed.length }} 项</summary>
      <ul><ChecklistTask v-for="task in completed" :key="task.id" :task="task" :readonly="readonly" @action="(item, complete) => $emit('action', item, complete)" /></ul>
    </details>
  </li>
</template>

<style scoped>
.review-book {
  margin: 6px 0;
  padding: 14px 16px;
  border: 1px solid rgba(143, 66, 75, 0.38);
  border-left: 3px solid var(--kaoyan-crimson-bright);
  border-radius: 4px;
  background: var(--kaoyan-lattice-svg), rgba(24, 14, 16, 0.46);
  box-shadow: inset 0 0 18px rgba(6, 4, 4, 0.54), 0 4px 12px rgba(0, 0, 0, 0.46);
}

h4 {
  font-family: var(--kaoyan-display-font);
  font-size: 14px;
  font-weight: 700;
  margin: 0 0 6px;
  color: #dcb8b0;
  overflow-wrap: anywhere;
}

ul {
  padding: 0;
  list-style: none;
  margin: 0;
}

.review-queue-note,
.review-due,
.continue-review p {
  font-size: 12px;
  line-height: 1.65;
  color: var(--kaoyan-text-secondary);
  margin: 4px 0;
}

.review-due {
  color: var(--kaoyan-warning);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.review-current :deep(.task-row) {
  margin-top: 8px;
  padding: 13px 16px;
}

.review-completed summary {
  font-size: 13px;
  cursor: pointer;
  padding: 10px 0 4px;
  color: var(--kaoyan-text-secondary);
}

.continue-review {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

@media (max-width: 760px) {
  .review-book {
    padding: 14px;
  }

  .continue-review {
    flex-direction: column;
    align-items: stretch;
  }

  .continue-review :deep(.el-button) {
    width: 100%;
  }
}
</style>
