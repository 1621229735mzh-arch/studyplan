<script setup lang="ts">
import { ElDialog } from 'element-plus'
import html from '../finalsGuide.generated'
defineProps<{ modelValue: boolean }>()
defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>
<template>
  <ElDialog :model-value="modelValue" title="四科期末计划与自测" width="min(1000px, calc(100vw - 24px))" @update:model-value="$emit('update:modelValue', $event)">
    <!-- Repository-owned source, escaped by the generator. -->
    <article class="finals-guide" v-html="html" />
  </ElDialog>
</template>
<style scoped>
.finals-guide {
  line-height: 1.8;
  color: var(--kaoyan-text);
  overflow-wrap: anywhere;
}

.finals-guide :deep(h1),
.finals-guide :deep(h2),
.finals-guide :deep(h3) {
  font-family: var(--kaoyan-display-font);
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--kaoyan-text);
  text-shadow: var(--kaoyan-chisel-text);
  text-wrap: balance;
}

.finals-guide :deep(h1) {
  margin: 0 0 14px;
  padding-bottom: 12px;
  font-size: 23px;
  border-bottom: 1px solid transparent;
  border-image: linear-gradient(90deg, rgba(196, 164, 107, 0.52) 0%, rgba(196, 164, 107, 0.16) 72%, transparent 100%) 1;
}

.finals-guide :deep(h2) {
  margin: 26px 0 12px;
  padding-left: 10px;
  border-left: 3px solid var(--kaoyan-gold);
  font-size: 19px;
  color: var(--kaoyan-gold-bright);
}

.finals-guide :deep(h3) {
  font-size: 16.5px;
  margin: 20px 0 8px;
}

.finals-guide :deep(p) {
  color: var(--kaoyan-text-secondary);
  text-wrap: pretty;
}

.finals-guide :deep(.guide-table) {
  overflow-x: auto;
  margin: 14px 0;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 4px;
  background: #181817;
  box-shadow: inset 0 1px 0 rgba(232, 212, 170, 0.08), 0 6px 16px rgba(0, 0, 0, 0.45);
}

.finals-guide :deep(table) {
  width: 100%;
  border-collapse: collapse;
  min-width: 560px;
  font-size: 13.5px;
}

.finals-guide :deep(th) {
  background: linear-gradient(180deg, #2d1e20 0%, #201718 100%);
  font-family: var(--kaoyan-display-font);
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
  border-bottom: 1px solid var(--kaoyan-gold-line-subtle);
}

.finals-guide :deep(th),
.finals-guide :deep(td) {
  border: 1px solid var(--kaoyan-border);
  padding: 9px 11px;
  text-align: left;
  vertical-align: top;
}

.finals-guide :deep(tbody tr:nth-child(even)) {
  background: rgba(196, 164, 107, 0.035);
}

.finals-guide :deep(li) {
  margin-bottom: 10px;
  color: var(--kaoyan-text-secondary);
}

.finals-guide :deep(details) {
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-left: 3px solid var(--kaoyan-bronze);
  border-radius: 4px;
  background: var(--kaoyan-sunken-bg);
  box-shadow: var(--kaoyan-sunken-shadow);
  padding: 12px 16px;
  margin: 14px 0;
}

.finals-guide :deep(summary) {
  cursor: pointer;
  font-family: var(--kaoyan-display-font);
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
}

.finals-guide :deep(a) {
  color: var(--kaoyan-gold-bright);
  text-decoration: underline;
  text-decoration-color: rgba(212, 180, 122, 0.48);
}

.finals-guide :deep(code) {
  font-size: 0.92em;
  background: rgba(34, 28, 20, 0.92);
  border: 1px solid rgba(154, 128, 86, 0.30);
  border-radius: 3px;
  color: #f0dfb8;
  padding: 1px 5px;
}
</style>
