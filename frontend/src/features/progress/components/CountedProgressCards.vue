<script setup lang="ts">
import { amountText } from '@/composables/useFormat'
import type { CountedProgress } from '../catalog'
defineProps<{ activities: CountedProgress[] }>()
</script>
<template>
  <section aria-label="每日学习与复习进度" class="counted-progress">
    <div class="section-heading"><div><h2>每日学习与复习</h2><p>数量来自实际记录，修改或删除后自动更新。</p></div></div>
    <div class="activity-grid">
      <article v-for="activity in activities" :key="activity.taskId" class="activity-card">
        <span class="workspace-note">{{ activity.mode === 'COUNT_REVIEW' ? '复习' : '新学' }}</span>
        <h3>{{ activity.title }}</h3>
        <p class="activity-quantity" v-if="activity.recordedAmount != null">{{ activity.mode === 'COUNT_REVIEW' ? '已记录复习' : '累计新学' }} <strong>{{ amountText(activity.recordedAmount,activity.unitName) }}</strong></p>
        <p v-else class="activity-quantity">{{ activity.mode === 'COUNT_REVIEW' ? '复习' : '新学' }}数量未记录</p>
        <p class="workspace-note">{{ activity.learningDays }} 天 · {{ activity.recordCount }} 次记录</p>
        <p v-if="activity.unknownQuantityRecords" class="workspace-note">{{ activity.unknownQuantityRecords }} 次历史记录未填写数量，未推算词数。</p>
        <p class="workspace-note">{{ activity.mode === 'COUNT_REVIEW' ? '复习词数单独累计，不增加新词量。' : '按实际背诵量累计，不设固定总目标。' }}</p>
      </article>
    </div>
  </section>
</template>
<style scoped>
.counted-progress {
  margin-bottom: 24px;
}

.activity-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.activity-card {
  position: relative;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-top: 2px solid rgba(196, 164, 107, 0.44);
  border-radius: 4px;
  background:
    var(--kaoyan-lattice-svg),
    var(--kaoyan-relief-bg);
  padding: 20px 22px;
  min-width: 0;
  box-shadow: var(--kaoyan-relief-shadow);
}

.activity-card > span.workspace-note {
  display: inline-block;
  padding: 2px 8px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-radius: 3px;
  background: rgba(196, 164, 107, 0.10);
  color: var(--kaoyan-gold-bright);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
}

.activity-card h3 {
  margin: 8px 0 14px;
  font-family: var(--kaoyan-display-font);
  color: var(--kaoyan-text);
  font-size: 17px;
  font-weight: 700;
  text-shadow: var(--kaoyan-chisel-text);
  overflow-wrap: anywhere;
}

.activity-quantity {
  color: var(--kaoyan-text-secondary);
  font-size: 13px;
  margin: 0 0 8px;
  font-variant-numeric: tabular-nums;
}

.activity-quantity strong {
  margin-left: 6px;
  font-family: var(--kaoyan-roman-font);
  font-size: 25px;
  font-weight: 700;
  color: var(--kaoyan-gold-bright);
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.85);
}

.activity-card .workspace-note {
  line-height: 1.65;
  margin: 4px 0 0;
}

@media (max-width: 760px) {
  .activity-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .activity-card {
    padding: 16px;
  }
}
</style>
