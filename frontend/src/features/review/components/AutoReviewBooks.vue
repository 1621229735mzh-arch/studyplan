<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { ElAlert, ElButton, ElMessageBox } from 'element-plus'
import { toApiError } from '@/api/http'
import ReviewFeedbackCorrectionDialog from './ReviewFeedbackCorrectionDialog.vue'
import { reviewDateExplanation } from '../dateExplanation'
import { todayIso } from '@/composables/useFormat'
import { getAutoReviewBooks, getAutoReviewSegments, setAutoReviewPolicy, type AutoReviewBook, type AutoReviewSegment } from '../api/automatic'

const props = defineProps<{ online: boolean; subjectId?: number; workspace: unknown }>()
const emit = defineEmits<{ changed: []; schedule: [date: string, itemId: number] }>()
const books = ref<AutoReviewBook[]>([]); const segments = ref<AutoReviewSegment[]>([])
const loading = ref(false); const writing = ref(false); const error = ref('')
const correction = ref<{ id: number; title: string } | null>(null)
let generation = 0
async function load() {
  const id = ++generation
  books.value = []; segments.value = []; error.value = ''; loading.value = false
  if (!props.online) return
  loading.value = true
  try {
    const [bookList, contentList] = await Promise.all([getAutoReviewBooks(), getAutoReviewSegments()])
    if (id !== generation) return
    books.value = bookList; segments.value = contentList
  } catch (caught) { if (id === generation) error.value = toApiError(caught).message }
  finally { if (id === generation) loading.value = false }
}
function state(segment: AutoReviewSegment) {
  if (segment.status === 'ARCHIVED') return '已归档'
  if (!segment.sourceValid) return '来源未学完 · 已暂停'
  if (!segment.enabled || segment.paused) return '已暂停'
  if (segment.scheduledDate) return `${segment.scheduledDate < todayIso() ? '已逾期 · ' : ''}${segment.scheduledDate} · 第${segment.repetitions + 1}次复习`
  return '待安排'
}
async function toggle(book: AutoReviewBook) {
  if (writing.value || !props.online) return
  try {
    await ElMessageBox.confirm(book.enabled
      ? `暂停“${book.title}”的自动复习？待执行日期将移除，学习和复习历史保留。`
      : `启用“${book.title}”的自动复习？已学完整段将纳入，首轮按实际学完日的次日安排，过去到期的内容保留逾期日期；后续根据实际复习反馈自动安排。已有手动复习项保持原样。`,
    book.enabled ? '暂停自动复习' : '启用自动复习', { confirmButtonText: '确认', cancelButtonText: '取消' })
  } catch { return }
  if (writing.value || !props.online) return
  writing.value = true; error.value = ''
  try { await setAutoReviewPolicy(book, !book.enabled); emit('changed'); await load() }
  catch (caught) { error.value = toApiError(caught).message }
  finally { writing.value = false }
}
watch(() => [props.online, props.subjectId, props.workspace], () => void load(), { immediate: true })
onBeforeUnmount(() => { generation++ })
</script>

<template>
  <section class="automatic-books" aria-label="按教材自动复习" :aria-busy="loading">
    <div class="automatic-heading"><h2>按教材自动复习</h2><small>学完小段后，自动安排下一次巩固</small></div>
    <p class="automatic-hint">首轮在学完次日检查；之后按回忆和解题表现调整间隔。先独立回忆、做题，再核对答案。不会或需要提示请选择“不会”；能独立完成但吃力请选择“模糊”；顺利完成请选择“掌握”。</p>
    <ElAlert v-if="error" :title="error" type="error" :closable="false"><ElButton text :disabled="!online || loading || writing" @click="load">重新加载自动复习</ElButton></ElAlert>
    <p v-if="!online" class="automatic-hint">联网后查看和调整自动复习。</p>
    <p v-else-if="!loading && !error && !books.length" class="automatic-hint">还没有可接入的按书学习内容。</p>
    <details v-for="book in books.filter(b => !subjectId || b.subjectId === subjectId)" :key="book.streamId" class="automatic-book">
      <summary><strong>{{ book.title }}</strong><span>{{ book.enabled ? '自动复习中' : '未启用' }} · {{ book.reviewCount }} / {{ book.segmentCount }} 段已纳入<span v-if="book.overdueCount"> · {{ book.overdueCount }} 段逾期</span></span></summary>
      <div class="automatic-controls"><ElButton :disabled="writing || loading || !online" @click="toggle(book)">{{ book.enabled ? '暂停自动复习' : '启用自动复习' }}</ElButton><small>暂停与改期保留历史；未学完的内容不提前建复习。</small></div>
      <p v-if="!segments.some(s => s.streamId === book.streamId)" class="automatic-hint">{{ book.enabled ? '等待内容段完整学完；已有手动复习项请在内容库查看。' : '启用后，按实际学完的小段逐步建立复习。' }}</p>
      <ul class="automatic-segments">
        <li v-for="segment in segments.filter(s => s.streamId === book.streamId)" :key="segment.reviewItemId">
          <div><strong>{{ segment.title }}</strong><small>学完于 {{ segment.completedOn }} · 已完整复习 {{ segment.repetitions }} 次</small><span>{{ state(segment) }}</span><small v-if="segment.nextReviewDate">{{ reviewDateExplanation(segment.dateSource) }}</small></div>
          <ElButton v-if="segment.repetitions > 0" text :disabled="writing || !online" @click="correction = { id: segment.reviewItemId, title: segment.title }">更正最近反馈</ElButton>
          <ElButton v-if="book.enabled && segment.sourceValid && segment.status !== 'ARCHIVED'" text :disabled="writing || !online" @click="emit('schedule', todayIso(), segment.reviewItemId)">{{ segment.scheduledDate ? '调整日期' : '恢复安排' }}</ElButton>
        </li>
      </ul>
    </details>
    <ReviewFeedbackCorrectionDialog :model-value="correction !== null" :item-id="correction?.id ?? null" :title="correction?.title ?? ''" @update:model-value="value => { if (!value) correction = null }" @saved="emit('changed'); load()" />
  </section>
</template>

<style scoped>
.automatic-books {
  margin: 18px 0;
  padding: 18px 20px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 4px;
  background: var(--kaoyan-relief-bg);
  box-shadow: var(--kaoyan-relief-shadow);
}

.automatic-heading,
.automatic-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.automatic-heading h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.automatic-hint,
small {
  color: var(--kaoyan-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.automatic-book {
  margin-top: 12px;
  border-top: 1px solid var(--kaoyan-border);
  padding-top: 12px;
}

summary {
  cursor: pointer;
  min-height: 44px;
}

summary strong {
  color: var(--kaoyan-accent-main);
  font-size: 14px;
}

summary span {
  display: block;
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  margin-top: 4px;
}

.automatic-controls {
  margin: 12px 0;
}

.automatic-segments {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  list-style: none;
  margin: 0;
}

.automatic-segments li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 13px 20px;
  border: 0;
  background-color: transparent;
  background-image: url('../../../assets/theme/parchment-scroll.webp');
  background-repeat: no-repeat;
  background-size: 100% 100%;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.70));
}

.automatic-segments li:nth-of-type(even) {
  background-image: url('../../../assets/theme/parchment-scroll-alt.webp');
}

.automatic-segments strong {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-parchment-ink);
  text-shadow: 0 1px 2px rgba(18, 12, 6, 0.92);
  overflow-wrap: anywhere;
}

.automatic-segments small,
.automatic-segments span {
  display: block;
  font-size: 12px;
  margin-top: 4px;
  color: var(--text-parchment-sub);
  text-shadow: 0 1px 2px rgba(18, 12, 6, 0.88);
}

.automatic-segments span {
  color: #E8CA8C;
  font-weight: 600;
}

.automatic-segments li :deep(.el-button) {
  padding: 5px 12px;
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(46, 36, 26, 0.92) 0%, rgba(28, 22, 16, 0.96) 100%);
  border: 1px solid rgba(196, 164, 107, 0.56);
  color: #f3e6ce;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
  box-shadow:
    inset 0 1px 0 rgba(240, 218, 174, 0.24),
    inset 0 -2px 3px rgba(0, 0, 0, 0.65),
    0 2px 6px rgba(0, 0, 0, 0.54);
}

.automatic-segments li :deep(.el-button:not(.is-disabled):hover) {
  background: linear-gradient(180deg, rgba(114, 44, 50, 0.95) 0%, rgba(74, 26, 30, 0.98) 100%);
  border-color: rgba(226, 198, 144, 0.78);
  color: #fff4df;
}

@media (max-width: 600px) {
  .automatic-books {
    padding: 14px;
  }

  .automatic-segments li {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
