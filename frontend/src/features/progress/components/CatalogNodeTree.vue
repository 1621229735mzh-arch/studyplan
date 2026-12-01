<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { amountText } from '@/composables/useFormat'
import type { CatalogNode } from '../catalog'
const props = defineProps<{ nodes: CatalogNode[]; unit: string; parentKey?: string | null; readonly?: boolean; percentMode?: boolean }>()
defineEmits<{ link: [node: CatalogNode] }>()
const children = computed(() => props.nodes.filter(n => (n.parentKey ?? null) === (props.parentKey ?? null)).sort((a,b) => a.sortOrder - b.sortOrder || a.id - b.id))
function chapter(node: CatalogNode) { return props.nodes.some(n => n.parentKey === node.key) }
function status(node: CatalogNode) { const value=props.percentMode ? node.completionPercent ?? 0:node.completedAmount ?? 0; return value <= 0 ? '未学' : value >= (props.percentMode ? 100 : node.totalAmount ?? Infinity) ? '已完成' : '学习中' }
</script>
<template>
  <div class="catalog-tree">
    <template v-for="node in children" :key="node.id">
      <details v-if="chapter(node)" class="catalog-chapter" open><summary><strong>{{ node.title }}</strong><span v-if="percentMode && node.contentCounts">已完成 {{ node.contentCounts.completed }} 项 · 进行中 {{ node.contentCounts.inProgress }} 项 · 未开始 {{ node.contentCounts.remaining }} 项</span><span v-else>已学 {{ amountText(node.completedAmount, unit) }}</span></summary><CatalogNodeTree :nodes="nodes" :unit="unit" :parent-key="node.key" :readonly="readonly" :percent-mode="percentMode" @link="$emit('link', $event)" /></details>
      <article v-else class="catalog-leaf" :class="{ learned: status(node) === '已完成' }"><div class="leaf-title"><span class="leaf-status">{{ status(node) }}</span><strong>{{ node.title }}</strong></div><div class="leaf-facts"><template v-if="percentMode"><span>已完成 {{ node.completionPercent ?? 0 }}%</span><progress :value="node.completionPercent ?? 0" max="100" :aria-label="node.title + '完成进度'"></progress></template><template v-else><span>{{ node.completedAmount }} / {{ node.totalAmount }} {{ unit }}</span><small v-if="node.totalAmount != null && (node.completedAmount ?? 0) > node.totalAmount">含超出该条目总量的学习记录</small></template><small>{{ node.taskIds.length ? '已关联 ' + node.taskIds.length + ' 项任务' : '未关联任务' }}</small><ElButton text :disabled="readonly" @click="$emit('link', node)">关联任务</ElButton></div></article>
    </template>
  </div>
</template>
<style scoped>
.catalog-tree {
  min-width: 0;
}

.catalog-chapter {
  margin-bottom: 12px;
}

.catalog-chapter > summary {
  cursor: pointer;
  padding: 13px 16px;
  background:
    var(--kaoyan-paper-grain),
    linear-gradient(180deg, #252220 0%, #1a1918 100%);
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 4px;
  font-family: var(--kaoyan-display-font);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.4px;
  box-shadow: inset 0 1px 0 rgba(232, 212, 170, 0.10), 0 3px 10px rgba(0, 0, 0, 0.44);
  transition: border-color 0.15s ease;
}

.catalog-chapter > summary:hover {
  border-color: var(--kaoyan-gold-line);
}

.catalog-chapter summary span {
  float: right;
  font-family: var(--kaoyan-sans-font);
  font-size: 12px;
  font-weight: 400;
  color: var(--kaoyan-text-secondary);
  font-variant-numeric: tabular-nums;
}

.catalog-chapter > .catalog-tree {
  padding-left: 16px;
  margin-top: 4px;
}

.catalog-leaf {
  padding: 14px 10px;
  border-bottom: 1px solid var(--kaoyan-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.leaf-title {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.leaf-title strong {
  font-size: 14px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.leaf-status {
  color: var(--kaoyan-text-secondary);
  background: rgba(34, 31, 28, 0.92);
  border: 1px solid var(--kaoyan-border);
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.learned .leaf-status {
  background: linear-gradient(180deg, rgba(46, 94, 68, 0.44) 0%, rgba(28, 56, 42, 0.62) 100%);
  border-color: rgba(110, 174, 134, 0.45);
  color: #a6dbba;
}

.leaf-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  color: var(--kaoyan-primary);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.leaf-facts progress {
  appearance: none;
  -webkit-appearance: none;
  width: 92px;
  height: 7px;
  border: 1px solid rgba(154, 128, 86, 0.36);
  border-radius: 3px;
  background: #121110;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.82);
  overflow: hidden;
}

.leaf-facts progress::-webkit-progress-bar {
  background: #121110;
  border-radius: 2px;
}

.leaf-facts progress::-webkit-progress-value {
  background: linear-gradient(90deg, #4b8a6b 0%, #8bc4a0 65%, #d4b47a 100%);
  border-radius: 2px;
  box-shadow: inset 0 1px 0 rgba(255, 245, 220, 0.35);
}

.leaf-facts progress::-moz-progress-bar {
  background: linear-gradient(90deg, #4b8a6b 0%, #8bc4a0 65%, #d4b47a 100%);
  border-radius: 2px;
}

.leaf-facts small {
  color: var(--kaoyan-text-secondary);
  font-size: 11px;
}

@media (max-width: 640px) {
  .catalog-chapter summary span {
    display: block;
    float: none;
    margin-top: 6px;
  }

  .catalog-chapter > .catalog-tree {
    padding-left: 8px;
  }

  .leaf-title,
  .leaf-facts {
    width: 100%;
  }

  .leaf-facts :deep(.el-button) {
    margin-left: auto;
  }
}
</style>
