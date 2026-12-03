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
/* 暗黑哥特猩红丝绒与紫晶记忆夹（《血源》/《猩红山峰》典籍附册） */
.review-book {
  position: relative;
  margin: 8px 0;
  padding: 16px 18px 16px 20px;
  border: 1px solid rgba(186, 102, 112, 0.44);
  border-left: 4px solid #a83c48;
  border-radius: 5px;
  background-color: #201218;
  background-image:
    radial-gradient(ellipse 68% 58% at 14% 0%, rgba(162, 54, 72, 0.22) 0%, rgba(92, 54, 114, 0.10) 48%, transparent 74%),
    linear-gradient(90deg, rgba(10, 4, 6, 0.56) 0%, rgba(18, 8, 12, 0.16) 14px, transparent 28px),
    linear-gradient(180deg, rgba(34, 15, 22, 0.64) 0%, rgba(18, 10, 15, 0.78) 100%),
    var(--kaoyan-leather-tile);
  background-repeat: no-repeat, no-repeat, no-repeat, repeat;
  background-size: 100% 100%, 100% 100%, 100% 100%, 260px 260px;
  box-shadow:
    inset 0 1px 0 rgba(246, 198, 192, 0.16),
    inset 0 0 24px rgba(6, 3, 5, 0.74),
    0 8px 20px rgba(0, 0, 0, 0.64);
}

.review-book::before {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px dashed rgba(196, 134, 138, 0.22);
  border-radius: 3px;
  pointer-events: none;
}

h4 {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--kaoyan-display-font);
  font-size: 14.5px;
  font-weight: 700;
  margin: 0 0 8px;
  padding-bottom: 7px;
  border-bottom: 1px solid transparent;
  border-image: linear-gradient(90deg, rgba(206, 118, 126, 0.52) 0%, rgba(196, 164, 107, 0.16) 72%, transparent 100%) 1;
  color: #f0cfc8;
  text-shadow: var(--kaoyan-chisel-text);
  overflow-wrap: anywhere;
}

h4::before {
  content: '';
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  transform: rotate(45deg);
  background: radial-gradient(circle at 32% 30%, #ffd8d8 0%, #b43c48 64%, #4f121a 100%);
  border: 1px solid #28080c;
  box-shadow: 0 0 8px rgba(196, 68, 82, 0.55);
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
  display: inline-block;
  margin: 6px 0 4px;
  padding: 2px 10px;
  border: 1px solid rgba(212, 138, 88, 0.48);
  border-radius: 2px;
  background: rgba(74, 24, 28, 0.72);
  color: #f6c98e;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.review-current :deep(.task-row) {
  margin-top: 8px;
  padding: 14px 18px 14px 20px;
}

.review-completed summary {
  font-size: 13px;
  cursor: pointer;
  padding: 10px 0 4px;
  color: var(--kaoyan-text-secondary);
}

.continue-review {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed rgba(196, 134, 138, 0.30);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

@media (max-width: 760px) {
  .review-book {
    padding: 14px 13px 14px 14px;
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
