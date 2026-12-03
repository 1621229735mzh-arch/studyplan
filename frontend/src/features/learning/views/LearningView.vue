<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElAlert, ElButton, ElDialog, ElMessage, ElMessageBox, ElOption, ElSelect } from 'element-plus'
import { toApiError } from '@/api/http'
import PeriodFilter from '@/components/PeriodFilter.vue'
import { useOnlineStatus } from '@/composables/useOnlineStatus'
import { listPlanTasks } from '@/features/plan/api'
import type { PlanTask } from '@/features/plan/types'
import { isAcademicSubject } from '@/features/settings/academicSubjects'
import { useCatalogStore } from '@/stores/catalog'
import { createLearningRecord, deleteLearningRecord, getRecordArchive, updateLearningRecord } from '../api'
import RecordEditorForm from '../components/RecordEditorForm.vue'
import RecordArchiveTree from '../components/RecordArchiveTree.vue'
import ConstellationHeatmap from '../components/ConstellationHeatmap.vue'
import RecordClassificationDialog from '../components/RecordClassificationDialog.vue'
import type { LearningRecord, LearningRecordFormSubmission, LearningRecordTaskOption, RecordArchive } from '../types'

const catalog = useCatalogStore()
const { online } = useOnlineStatus()
const filters = reactive({ from: '', to: '', taskId: null as number | null, subjectId: null as number | null })
const academicOnly = ref(false)
const academicSubjects = computed(() => catalog.subjects.filter(isAcademicSubject))
const academicSubjectIds = computed(() => academicSubjects.value.map(subject => subject.id))
const filterSubjects = computed(() => academicOnly.value ? academicSubjects.value : catalog.subjects)
const archive = ref<RecordArchive | null>(null)
const planTasks = ref<PlanTask[]>([])
const filterTasks = computed(() => academicOnly.value
  ? planTasks.value.filter(task => academicSubjectIds.value.includes(task.subjectId))
  : planTasks.value)
const loading = ref(false)
const submitting = ref(false)
const error = ref('')
const taskError = ref('')
const tasksLoading = ref(false)
const createVisible = ref(false)
const editVisible = ref(false)
const editing = ref<LearningRecord | null>(null)
const classifying = ref<LearningRecord | null>(null)
const createForm = ref<InstanceType<typeof RecordEditorForm> | null>(null)
const editForm = ref<InstanceType<typeof RecordEditorForm> | null>(null)
const rangeLabel = computed(() => filters.from ? `${filters.from} — ${filters.to}` : '全部日期')
const taskOptions = computed<LearningRecordTaskOption[]>(() => {
  const options: LearningRecordTaskOption[] = planTasks.value.filter(t=>t.activityMode!=='CHECK_ONLY' && t.activityMode!=='CONTINUED_STUDY').map(task => ({ activityMode: task.activityMode, sequential: task.sequential, id: task.id, title: task.title, subjectId: task.subjectId, subjectName: catalog.subjectNameOf(task.subjectId), unitId: task.unitId, unitName: catalog.unitNameOf(task.unitId) }))
  const current = editing.value
  // 已归档任务可能不在候选列表中，编辑时仍保留原来的关联及单位。
  if (current?.taskId && !options.some(task => task.id === current.taskId)) options.push({ activityMode: current.activityMode, sequential: !!current.sequenceItemId, id: current.taskId, title: current.taskTitle || '原关联任务', subjectId: current.subjectId ?? null, subjectName: current.subjectName ?? null, unitId: current.unitId ?? null, unitName: current.unitName ?? null })
  return options
})
let request = 0
async function loadRecords() {
  const id = ++request
  archive.value = null
  error.value = ''
  loading.value = false
  if (!online.value) return
  const subjectIds = academicOnly.value ? academicSubjectIds.value : undefined
  if (subjectIds?.length === 0) return
  loading.value = true
  try {
    const response = await getRecordArchive({
      from: filters.from || undefined,
      to: filters.to || undefined,
      taskId: filters.taskId ?? undefined,
      subjectId: filters.subjectId ?? undefined,
      ...(subjectIds && { subjectIds })
    })
    if (id === request) archive.value = response
  } catch (caught) { if (id === request) error.value = toApiError(caught).message }
  finally { if (id === request) loading.value = false }
}
async function loadTasks() {
  if (!online.value || tasksLoading.value) return
  tasksLoading.value = true
  taskError.value = ''
  try { planTasks.value = await listPlanTasks() }
  catch { taskError.value = '任务列表暂时无法读取，请重试；已填写的内容会保留。' }
  finally { tasksLoading.value = false }
}
function changeRange(range: { from: string; to: string }) { Object.assign(filters, range); void loadRecords() }
function changeScope(academic: boolean) {
  if (academicOnly.value === academic) return
  academicOnly.value = academic
  filters.subjectId = null
  filters.taskId = null
  void loadRecords()
}
async function openCreate() { createVisible.value = true; await loadTasks() }
async function openEdit(record: LearningRecord) {
  if (!online.value || submitting.value) return
  editing.value = record
  editVisible.value = true
  void loadTasks()
  await nextTick()
  editForm.value?.fillFrom({ sequenceItemId: record.sequenceItemId ?? null, recordDate: record.recordDate, taskId: record.taskId ?? null, subjectId: record.subjectId ?? null, unitId: record.unitId ?? null, amount: record.reviewAmount ?? record.amount ?? null, durationMinutes: record.durationMinutes ?? null, content: record.content ?? '', note: record.note ?? '' })
}
async function save(payload: LearningRecordFormSubmission, edit = false) {
  if (!online.value || submitting.value) return
  submitting.value = true
  const form = edit ? editForm.value : createForm.value
  try {
    const model = { ...payload.model, content: payload.model.content?.trim() || null, note: payload.model.note.trim() || null }
    if (edit && editing.value) await updateLearningRecord(editing.value.id, { ...model, version: editing.value.version })
    else await createLearningRecord({ ...model, clientToken: payload.clientToken })
    if (edit) editVisible.value = false
    else { createForm.value?.reset(); createVisible.value = false }
    const outside = (filters.from && (payload.model.recordDate < filters.from || payload.model.recordDate > filters.to))
      || (academicOnly.value && !academicSubjects.value.some(subject => subject.id === model.subjectId))
      || (filters.subjectId && filters.subjectId !== model.subjectId)
      || (filters.taskId && filters.taskId !== model.taskId)
    ElMessage.success(outside ? '已保存；该记录不在当前筛选范围内，可切换日期或清除筛选查看。' : '记录已保存，进度已更新')
    await loadRecords()
  } catch (caught) {
    const apiError = toApiError(caught)
    form?.setServerError(apiError.status === 409 ? '记录或关联任务已发生变化，请关闭窗口并刷新后重新核对。当前输入已保留。' : apiError.message, apiError.fieldErrors)
  } finally { submitting.value = false }
}
async function remove(record: LearningRecord) {
  if (!online.value || submitting.value) return
  try { await ElMessageBox.confirm(`删除 ${record.recordDate} 的“${record.taskTitle || record.content || '学习记录'}”？相关进度会同步更新，此操作无法撤销。`, '删除学习记录', { type: 'warning', confirmButtonText: '删除记录', cancelButtonText: '保留' }) } catch { return }
  if (!online.value || submitting.value) return
  submitting.value = true
  try { await deleteLearningRecord(record.id, record.version); ElMessage.success('记录已删除，进度已更新'); await loadRecords() }
  catch (caught) { error.value = toApiError(caught).message }
  finally { submitting.value = false }
}
watch(online, connected => {
  if (connected) {
    void catalog.load()
    if (filters.taskId || createVisible.value || editVisible.value) void loadTasks()
  }
  void loadRecords()
})
watch(academicSubjectIds, () => { if (academicOnly.value) void loadRecords() })
onMounted(() => { if (online.value) void catalog.load(); void loadRecords() })
onBeforeUnmount(() => { request++ })
</script>

<template>
  <div class="study-workspace" :aria-busy="loading">
    <header class="workspace-header">
      <div><span class="workspace-eyebrow">每一次学习，都留下足迹</span><h1>学习记录</h1><p>从月份到每一天，回看学习内容与复习痕迹。</p></div>
      <div class="workspace-actions"><RouterLink to="/">去今日学习 ↗</RouterLink><ElButton type="primary" :disabled="!online || submitting" @click="openCreate">＋ 补记学习</ElButton></div>
    </header>
    <div class="workspace-toolbar">
      <div class="record-scopes" role="group" aria-label="记录范围">
        <ElButton :type="academicOnly ? 'default' : 'primary'" :aria-pressed="!academicOnly" :disabled="!online" @click="changeScope(false)">全部记录</ElButton>
        <ElButton :type="academicOnly ? 'primary' : 'default'" :aria-pressed="academicOnly" :disabled="!online" @click="changeScope(true)">学科</ElButton>
      </div>
      <PeriodFilter allow-all initial-period="all" :disabled="!online" @change="changeRange" />
      <div class="workspace-filters">
        <ElSelect :model-value="filters.subjectId ?? undefined" @update:model-value="value => { filters.subjectId = typeof value === 'number' ? value : null }" clearable :placeholder="academicOnly ? '期末四科' : '全部科目'" aria-label="筛选科目" :disabled="!online" @change="loadRecords"><ElOption v-for="subject in filterSubjects" :key="subject.id" :label="subject.name" :value="subject.id" /></ElSelect>
        <ElSelect :model-value="filters.taskId ?? undefined" @update:model-value="value => { filters.taskId = typeof value === 'number' ? value : null }" clearable filterable placeholder="全部任务" aria-label="筛选任务" :disabled="!online" :loading="tasksLoading" @visible-change="open => { if (open) void loadTasks() }" @change="loadRecords"><ElOption v-for="task in filterTasks" :key="task.id" :label="task.title" :value="task.id" /></ElSelect>
      </div>
    </div>
    <ElAlert v-if="error" :title="error" type="error" :closable="false"><ElButton text @click="loadRecords">重新加载</ElButton></ElAlert>
    <ElAlert v-if="taskError || catalog.error" :title="taskError || catalog.error?.message || ''" type="warning" :closable="false"><ElButton text @click="loadTasks">重试</ElButton></ElAlert>
    <div class="section-heading"><div><h2>月份足迹</h2><p>{{ rangeLabel }}</p></div><span v-if="archive && !loading && !error && online" class="workspace-note">{{ archive.stats.learningDays }} 天 · {{ archive.stats.recordCount }} 次学习<template v-if="archive.stats.reviewRecordCount"> · {{ archive.stats.reviewRecordCount }} 次复习记录</template></span></div>
    <div v-if="!online" class="workspace-empty"><h3>联网后查看完整记录</h3><p>离线时可以查看已同步的今日、本周计划和进度概览。</p><RouterLink to="/progress">查看进度快照 ↗</RouterLink></div>
    <div v-else-if="loading || (academicOnly && catalog.loading)" class="workspace-loading" role="status">正在整理学习记录…</div>
    <template v-else-if="archive?.months.length">
      <ConstellationHeatmap :months="archive.months" />
      <RecordArchiveTree :months="archive.months" :readonly="submitting || !online" @edit="openEdit" @delete="remove" @classify="classifying = $event" />
    </template>
    <div v-else-if="!error" class="workspace-empty"><h3>这段时间还没有学习或复习记录</h3><p>实际学习或复习后，会自动汇入对应月份、周和日期。</p><ElButton type="primary" @click="openCreate">补记学习</ElButton></div>
    <footer class="workspace-footer"><span>学习记录决定实际进度，修改后会同步更新。</span><div><RouterLink to="/progress">查看学习进度 ↗</RouterLink><ElButton text :disabled="!online || loading" @click="loadRecords">刷新</ElButton></div></footer>
    <RecordClassificationDialog :record="classifying" @close="classifying = null" @saved="loadRecords" />
    <ElDialog v-model="createVisible" title="补记学习" width="min(700px, calc(100vw - 24px))" :close-on-click-modal="false" :close-on-press-escape="!submitting" :show-close="!submitting">
      <p class="workspace-note">选择学习日期，记下实际完成的内容。</p>
      <RecordEditorForm ref="createForm" :visible="createVisible" :tasks="taskOptions" :subjects="catalog.subjects" :units="catalog.units" :submitting="submitting" @submit="save($event)" />
    </ElDialog>
    <ElDialog v-model="editVisible" title="修改学习记录" width="min(700px, calc(100vw - 24px))" :close-on-click-modal="false" :close-on-press-escape="!submitting" :show-close="!submitting" destroy-on-close>
      <p class="workspace-note">修改会同步反映到今日和进度中。</p>
      <RecordEditorForm ref="editForm" :visible="editVisible" :record-id="editing?.id" mode="edit" :continued="editing?.activityMode === 'CONTINUED_STUDY'" :progress-delta="editing?.continuationDelta" :tasks="taskOptions" :subjects="catalog.subjects" :units="catalog.units" :submitting="submitting" @submit="save($event, true)" @cancel="editVisible = false" />
    </ElDialog>
  </div>
</template>
<style scoped src="@/styles/retrospective.css"></style>
<style scoped>
.record-scopes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.record-scopes :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
