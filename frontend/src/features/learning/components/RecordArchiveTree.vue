<script setup lang="ts">
import { ref } from 'vue'
import { ElButton } from 'element-plus'
import { amountText, formatIsoDate, formatMinutes, masteryLabel, todayIso, weekStartOf } from '@/composables/useFormat'
import type { ArchiveMonth, LearningRecord } from '../types'
defineProps<{ months: ArchiveMonth[]; readonly?: boolean }>()
defineEmits<{ edit: [record: LearningRecord]; delete: [record: LearningRecord]; classify: [record: LearningRecord] }>()
const openMonths = ref(new Set([todayIso().slice(0, 7)]))
const openWeeks = ref(new Set([weekStartOf(todayIso())]))
function remember(event: Event, set: Set<string>, key: string) {
  if ((event.target as HTMLDetailsElement).open) set.add(key)
  else set.delete(key)
}
function monthTitle(value: string) { return `${value.slice(0,4)} 年 ${Number(value.slice(5))} 月` }
</script>
<template>
  <div class="record-archive">
    <details v-for="month in months" :key="month.month" class="archive-month" :open="openMonths.has(month.month)" @toggle="remember($event, openMonths, month.month)">
      <summary class="archive-heading"><strong>{{ monthTitle(month.month) }}</strong><span>{{ month.stats.learningDays }} 天学习<template v-if="month.stats.reviewRecordCount">与复习 · {{ month.stats.reviewRecordCount }} 次复习记录</template></span></summary>
      <div class="month-content">
        <details v-for="week in month.weeks" :key="week.weekStart" class="archive-week" :open="openWeeks.has(week.weekStart)" @toggle="remember($event, openWeeks, week.weekStart)">
          <summary class="archive-heading"><strong>{{ week.from.slice(5) }} — {{ week.to.slice(5) }}</strong><span>{{ week.stats.learningDays }} 天</span></summary>
          <div class="week-content">
            <details v-for="day in week.days" :key="day.date" class="archive-day">
              <summary><div class="day-heading"><strong>{{ formatIsoDate(day.date) }}</strong></div><div class="day-amounts"><span v-for="amount in day.stats.amounts" :key="amount.subjectId + ':' + amount.unitId">{{ amount.subjectName }} · {{ amountText(amount.amount, amount.unitName) }}</span><span v-if="day.reviews?.length">复习记录 {{ day.reviews.length }} 次</span></div></summary>
              <div class="day-content">
                <details v-for="group in day.groups" :key="group.key" class="archive-group">
                  <summary><span class="group-subject">{{ group.subjectName || '自主学习' }}</span><strong>{{ group.title }}</strong><span><template v-if="group.records.every(r => r.activityMode === 'CHECK_ONLY')">已确认完成</template><template v-else-if="group.records.every(r => r.activityMode === 'COUNT_REVIEW')">复习 {{ group.reviewAmount == null ? '数量未记录' : amountText(group.reviewAmount, group.unitName) }}</template><template v-else>{{ amountText(group.amount, group.unitName) }} · {{ group.records.length }} 次</template></span></summary>
                  <article v-for="record in group.records" :key="record.id" class="archive-record">
                    <div><p v-if="record.sequenceTitle"><a :href="record.sequenceUrl || undefined" target="_blank" rel="noopener noreferrer">{{ record.sequenceTitle }} ↗</a></p><h4>{{ record.content || record.taskTitle || '学习记录' }}</h4><p>{{ record.activityMode === 'COUNT_REVIEW' ? (record.reviewAmount == null ? '历史复习已确认 · 未记录词数' : `复习 ${amountText(record.reviewAmount, record.unitName)} · 不增加新词量`) : record.activityMode === 'CHECK_ONLY' ? '已确认完成 · 无需数量或时长' : record.activityMode === 'CONTINUED_STUDY' ? `${record.continuationDelta == null ? '本次未增加进度' : `本次完成 ${record.continuationDelta}%`}` : `${amountText(record.amount, record.unitName)}` }}</p><p v-if="record.durationMinutes != null">本次用时：{{ formatMinutes(record.durationMinutes) }}</p><p v-if="record.note" class="record-note">{{ record.note }}</p></div>
                    <div class="record-actions"><ElButton v-if="record.amount != null" text :disabled="readonly" @click="$emit('classify', record)">课程归属</ElButton><ElButton v-if="record.activityMode !== 'CHECK_ONLY'" text :disabled="readonly" @click="$emit('edit', record)">修改</ElButton><ElButton text type="danger" :disabled="readonly" @click="$emit('delete', record)">删除</ElButton></div>
                  </article>
                </details>
                <section v-if="day.reviews?.length" class="archive-reviews" aria-label="当日复习痕迹">
                  <h3>复习痕迹</h3>
                  <article v-for="review in day.reviews" :key="review.id" class="archive-record">
                    <div><span class="group-subject">{{ review.subjectName }} · 复习</span><h4>{{ review.title }}</h4><p>{{ review.result ? `完成复习 · ${masteryLabel(review.result)}` : `部分复习 · 本次增加 ${review.progressDelta}%` }}</p><p v-if="review.durationMinutes != null">历史用时：{{ formatMinutes(review.durationMinutes) }}</p><p v-if="review.note" class="record-note">{{ review.note }}</p></div>
                  </article>
                </section>
              </div>
            </details>
          </div>
        </details>
      </div>
    </details>
  </div>
</template>
<style scoped>
.archive-reviews {
  border-top: 1px dashed var(--kaoyan-border);
  margin-top: 10px;
  padding-top: 12px;
}

.archive-reviews h3 {
  font-size: 12px;
  font-weight: 600;
  color: var(--kaoyan-primary);
  margin: 0 0 8px;
  letter-spacing: 0.6px;
}

.archive-reviews h4 {
  margin-top: 6px;
}

details {
  min-width: 0;
}

summary {
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

summary::before {
  content: '›';
  float: left;
  margin-right: 9px;
  color: var(--kaoyan-text-muted);
  font-size: 18px;
  line-height: 22px;
  transition: transform 0.15s ease, color 0.15s ease;
}

details[open] > summary::before {
  transform: rotate(90deg);
  color: var(--kaoyan-primary);
}

.archive-month {
  background: var(--kaoyan-relief-bg);
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-top: 2px solid rgba(196, 164, 107, 0.44);
  border-radius: 4px;
  margin: 14px 0;
  overflow: hidden;
  box-shadow: var(--kaoyan-relief-shadow);
}

.archive-heading {
  padding: 18px 22px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.archive-heading strong {
  font-family: var(--kaoyan-display-font);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.4px;
  font-variant-numeric: tabular-nums;
}

.archive-heading span {
  margin-left: auto;
  color: var(--kaoyan-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.month-content {
  padding: 0 22px 18px;
}

.archive-week {
  border-top: 1px solid var(--kaoyan-border);
}

.archive-week > summary {
  padding: 15px 0;
}

.archive-week strong {
  font-size: 14px;
  color: var(--kaoyan-text);
}

.week-content {
  padding-left: 16px;
  border-left: 2px solid var(--kaoyan-gold-line);
  margin-left: 4px;
}

.archive-day {
  position: relative;
  border: 1px solid var(--kaoyan-border);
  border-radius: 4px;
  background: var(--kaoyan-sunken-bg);
  box-shadow: var(--kaoyan-sunken-shadow);
  margin-bottom: 10px;
}

.archive-day::before {
  content: '';
  position: absolute;
  left: -21px;
  top: 19px;
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: radial-gradient(circle at 35% 30%, #e4c688 0%, #8c6e42 68%, #3c2b16 100%);
  border: 1px solid #1a140d;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
  pointer-events: none;
}

.archive-day > summary {
  padding: 14px 16px;
}

.day-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-between;
}

.day-heading strong {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.day-heading span,
.day-amounts {
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
}

.day-amounts {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.day-amounts > span {
  padding: 2px 8px;
  border-radius: 3px;
  background: var(--kaoyan-surface);
  border: 1px solid rgba(168, 144, 122, 0.14);
  font-size: 11px;
}

.day-content {
  padding: 0 16px 12px;
}

.archive-group {
  border-top: 1px solid var(--kaoyan-border);
}

.archive-group > summary {
  padding: 12px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.archive-group strong {
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.archive-group summary > span:last-child {
  margin-left: auto;
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  font-variant-numeric: tabular-nums;
}

.group-subject {
  color: var(--kaoyan-gold-bright);
  font-size: 11px;
  font-weight: 600;
  background: var(--kaoyan-gold-soft);
  border: 1px solid var(--kaoyan-gold-line-subtle);
  padding: 2px 8px;
  border-radius: 3px;
}

.archive-record {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  background: #1f1d1b;
  border: 1px solid var(--kaoyan-border);
  padding: 12px 14px;
  margin: 6px 0;
  border-radius: 4px;
}

.archive-record > div:first-child {
  min-width: 0;
}

.archive-record h4 {
  font-size: 14px;
  margin: 0 0 6px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.archive-record p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  font-variant-numeric: tabular-nums;
}

.record-note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding-top: 4px;
  color: var(--kaoyan-text);
}

.record-actions {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  gap: 2px;
}

.record-actions :deep(.el-button) {
  margin: 0;
  padding: 5px 8px;
  font-size: 12px;
  min-height: 32px;
}

@media (max-width: 640px) {
  .archive-heading {
    flex-wrap: wrap;
    padding: 15px 14px;
  }

  .archive-heading span {
    width: 100%;
    margin: 0 0 0 20px;
    font-size: 12px;
  }

  .month-content {
    padding: 0 12px 12px;
  }

  .archive-week > summary {
    padding: 14px 2px;
  }

  .week-content {
    padding-left: 10px;
    margin-left: 2px;
  }

  .archive-day::before {
    left: -15px;
  }

  .archive-day > summary {
    padding: 12px;
  }

  .day-content {
    padding: 0 12px 10px;
  }

  .day-heading span {
    width: 100%;
  }

  .archive-group summary > span:last-child {
    width: 100%;
    margin: 0;
  }

  .archive-record {
    flex-wrap: wrap;
    padding: 12px;
  }

  .record-actions {
    margin-left: auto;
  }
}
</style>
