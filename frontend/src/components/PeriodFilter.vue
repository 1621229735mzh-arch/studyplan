<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import { addDays, todayIso, toIsoDate, weekStartOf } from '@/composables/useFormat'

const props = defineProps<{ disabled?: boolean; allowAll?: boolean; initialPeriod?: 'week' | 'all' }>()
const emit = defineEmits<{ change: [range: { from: string; to: string }] }>()
const selected = ref<string>(props.initialPeriod ?? 'week')
const customFrom = ref(weekStartOf(todayIso()))
const customTo = ref(addDays(customFrom.value, 6))
const validRange = computed(() => customFrom.value !== '' && customTo.value !== '' && customFrom.value <= customTo.value)
const choices = [
  { key: 'week', label: '本周' }, { key: 'month', label: '本月' },
  { key: 'recent', label: '近 30 天' }, { key: 'custom', label: '自选日期' }
]
function choose(key: string) {
  if (props.disabled) return
  selected.value = key
  const today = todayIso()
  if (key === 'custom') return
  const start = key === 'week' ? weekStartOf(today) : key === 'month' ? today.slice(0, 7) + '-01' : addDays(today, -29)
  const end = key === 'week' ? addDays(start, 6) : key === 'month' ? toIsoDate(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)) : today
  emit('change', key === 'all' ? { from: '', to: '' } : { from: start, to: end })
}
</script>

<template>
  <div class="period-filter">
    <nav aria-label="查看时间范围">
      <button v-for="choice in [...choices, ...(allowAll ? [{ key: 'all', label: '全部' }] : [])]" :key="choice.key"
        :class="{ selected: selected === choice.key }" :aria-pressed="selected === choice.key" :disabled="disabled" @click="choose(choice.key)">{{ choice.label }}</button>
    </nav>
    <div v-if="selected === 'custom'" class="custom-range">
      <label>开始日期<input v-model="customFrom" type="date" :max="customTo || undefined" :disabled="disabled" /></label>
      <label>结束日期<input v-model="customTo" type="date" :min="customFrom || undefined" :disabled="disabled" /></label>
      <ElButton :disabled="disabled || !validRange" @click="validRange && emit('change', { from: customFrom, to: customTo })">查看</ElButton>
    </div>
    <p v-if="selected === 'custom' && !validRange" class="range-error" role="status">请选择完整日期范围，结束日期不能早于开始日期。</p>
  </div>
</template>

<style scoped>
.period-filter {
  min-width: 0;
}

nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 5px;
  background: #141312;
  box-shadow: var(--kaoyan-sunken-shadow);
  width: fit-content;
}

button {
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: var(--kaoyan-text-secondary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  padding: 7px 14px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

button:hover:not(:disabled) {
  color: var(--kaoyan-text);
}

button.selected {
  background: var(--kaoyan-btn-crimson);
  border-color: var(--kaoyan-gold-line);
  color: #f2e5cb;
  font-weight: 600;
  box-shadow: var(--kaoyan-btn-shadow);
}

button:disabled {
  cursor: default;
  opacity: 0.6;
}

button:focus-visible {
  outline: 2px solid var(--kaoyan-primary);
  outline-offset: 2px;
}

.custom-range {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  max-width: 100%;
}

.custom-range label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--kaoyan-text-secondary);
  min-width: 0;
}

.custom-range input {
  font: inherit;
  color-scheme: dark;
  color: var(--kaoyan-text);
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
  background: #141312;
  min-width: 0;
  padding: 6px 10px;
  height: 36px;
}

.custom-range input:focus-visible {
  outline: 2px solid var(--kaoyan-primary);
  outline-offset: 2px;
}

.range-error {
  font-size: 12px;
  color: var(--el-color-danger);
}

@media (max-width: 640px) {
  nav {
    width: 100%;
  }

  button {
    flex: 1;
    min-height: 44px;
    padding: 8px 10px;
    font-size: 12px;
  }

  .custom-range input {
    min-height: 44px;
    font-size: 16px;
  }
}
</style>
