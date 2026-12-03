<script setup lang="ts">
import NumberTicker from '@/components/NumberTicker.vue'
import type { ReviewTotals } from '../workspace'
defineProps<{ totals: ReviewTotals }>()
</script>
<template>
  <dl class="review-totals" aria-label="复习概览">
    <div><dt>纳入复习</dt><dd><NumberTicker :value="totals.itemCount" /><small>项内容</small></dd></div>
    <div><dt>已完整复习过</dt><dd><NumberTicker :value="totals.reviewedItems" /><small>项内容</small></dd></div>
    <div><dt>累计完成复习</dt><dd><NumberTicker :value="totals.completedReviews" /><small>次</small></dd></div>
    <div><dt>复习天数</dt><dd><NumberTicker :value="totals.reviewDays" /><small>天</small></dd></div>
  </dl>
</template>
<style scoped>
.review-totals {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin: 0 0 20px;
  padding: 18px 20px;
  border: 1px solid var(--kaoyan-gold-line-subtle);
  border-top: 2px solid rgba(196, 164, 107, 0.46);
  border-radius: 4px;
  background:
    var(--kaoyan-lattice-svg),
    var(--kaoyan-relief-bg);
  box-shadow: var(--kaoyan-relief-shadow);
}

.review-totals > div {
  position: relative;
  padding-left: 14px;
}

.review-totals > div:first-child {
  padding-left: 0;
}

.review-totals > div:not(:first-child)::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 1px;
  background: linear-gradient(180deg, transparent 0%, rgba(196, 164, 107, 0.32) 50%, transparent 100%);
}

dt {
  color: var(--kaoyan-text-secondary);
  font-size: 12px;
  letter-spacing: 0.4px;
}

dd {
  margin: 8px 0 0;
  font-family: var(--kaoyan-roman-font);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--kaoyan-gold-bright);
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.85);
}

small {
  margin-left: 6px;
  font-family: var(--kaoyan-sans-font);
  font-size: 11px;
  font-weight: 400;
  color: var(--kaoyan-text-secondary);
  text-shadow: none;
}

@media (max-width: 640px) {
  .review-totals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 14px;
    gap: 14px;
  }

  .review-totals > div {
    padding-left: 0;
  }

  .review-totals > div:not(:first-child)::before {
    display: none;
  }

  dd {
    font-size: 22px;
  }
}
</style>
