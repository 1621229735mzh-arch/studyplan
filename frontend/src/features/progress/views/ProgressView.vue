<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { onCandleMove } from '@/composables/useCandleSheen'
import { directions } from '../catalog'
</script>
<template>
  <div class="study-workspace progress-home">
    <header class="workspace-header"><div><span class="workspace-eyebrow">看清学到哪里</span><h1>学习进度</h1><p>选择一个方向，查看课程与资料的完整学习进度。</p></div><RouterLink to="/learning">回看学习记录 ↗</RouterLink></header>
    <nav class="direction-grid" aria-label="四个学习方向">
      <RouterLink v-for="direction in directions" :key="direction.key" :to="`/progress/${direction.key}`" class="direction-entry" @pointermove="onCandleMove">
        <span class="direction-symbol" aria-hidden="true">{{ direction.symbol }}</span><span class="direction-en">{{ direction.subtitle }}</span><h2>{{ direction.title }}</h2><span class="direction-action">进入查看 <span aria-hidden="true">↗</span></span>
      </RouterLink>
    </nav>
  </div>
</template>
<style scoped src="@/styles/retrospective.css"></style>
<style scoped>
.progress-home {
  padding-bottom: 36px;
}

.direction-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.direction-entry {
  --dir-accent: var(--kaoyan-gold);
  --dir-bg: linear-gradient(162deg, #27221d 0%, #1a1816 58%, #131211 100%);
  --dir-crest-bg: radial-gradient(circle at 36% 32%, #7d5928 0%, #442e12 68%, #211508 100%);
  --dir-crest-border: #c6a56b;
  --dir-damask: url('../../../assets/theme/chapter-ochre.webp');
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  padding: 28px 30px 24px;
  min-height: 204px;
  border: 1.5px solid rgba(176, 148, 102, 0.44);
  border-radius: 5px;
  text-decoration: none;
  overflow: hidden;
  background-color: #1c1916;
  background-image:
    linear-gradient(164deg, rgba(16, 14, 12, 0.34) 0%, rgba(12, 11, 10, 0.62) 100%),
    var(--dir-damask),
    var(--dir-bg);
  background-size: 100% 100%, cover, 100% 100%;
  background-position: center, center, center;
  box-shadow:
    inset 0 0 0 4px rgba(14, 12, 10, 0.88),
    inset 0 0 0 5px rgba(178, 150, 104, 0.28),
    inset 0 2px 6px rgba(232, 212, 170, 0.14),
    0 0 0 1.5px rgba(8, 7, 6, 0.90),
    0 14px 30px rgba(4, 4, 4, 0.82);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
}

/* 四角黄铜铆钉 + 悬停斜向烛光掠影 */
.direction-entry::before {
  content: '';
  position: absolute;
  inset: 10px;
  pointer-events: none;
  z-index: 1;
  background:
    radial-gradient(circle at 0 0, #c8a466 0 2.2px, #3b2a14 2.6px, transparent 3.2px),
    radial-gradient(circle at 100% 0, #c8a466 0 2.2px, #3b2a14 2.6px, transparent 3.2px),
    radial-gradient(circle at 0 100%, #c8a466 0 2.2px, #3b2a14 2.6px, transparent 3.2px),
    radial-gradient(circle at 100% 100%, #c8a466 0 2.2px, #3b2a14 2.6px, transparent 3.2px);
}

.direction-entry::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle 220px at var(--mx, 50%) var(--my, 28%), rgba(248, 224, 174, 0.15) 0%, rgba(212, 174, 108, 0.04) 48%, transparent 72%);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.24s ease;
  z-index: 0;
}

.direction-entry:nth-child(1) {
  --dir-vol: 'VOL. I · ';
  --dir-accent: #e0b36a;
  --dir-bg: var(--kaoyan-ochre-plate);
  --dir-damask: url('../../../assets/theme/chapter-ochre.webp');
  --dir-crest-bg: radial-gradient(circle at 36% 32%, #9a6526 0%, #523310 68%, #261607 100%);
  --dir-crest-border: #cfa96b;
}

.direction-entry:nth-child(2) {
  --dir-vol: 'VOL. II · ';
  --dir-accent: #b898d4;
  --dir-bg: var(--kaoyan-amethyst-plate);
  --dir-damask: linear-gradient(150deg, rgba(64, 42, 82, 0.56) 0%, rgba(28, 19, 38, 0.72) 100%);
  --dir-crest-bg: radial-gradient(circle at 36% 32%, #6d4f88 0%, #39264a 68%, #1d1226 100%);
  --dir-crest-border: #a38cb8;
}

.direction-entry:nth-child(3) {
  --dir-vol: 'VOL. III · ';
  --dir-accent: #d4828a;
  --dir-bg: linear-gradient(160deg, #3c1b20 0%, #271316 60%, #1c0e10 100%);
  --dir-damask: url('../../../assets/theme/chapter-crimson.webp');
  --dir-crest-bg: radial-gradient(circle at 36% 32%, #8e343e 0%, #4e1a21 68%, #260b0f 100%);
  --dir-crest-border: #c8977a;
}

.direction-entry:nth-child(4) {
  --dir-vol: 'VOL. IV · ';
  --dir-accent: #7ec2a0;
  --dir-bg: var(--kaoyan-malachite-plate);
  --dir-damask: url('../../../assets/theme/chapter-prussian.webp');
  --dir-crest-bg: radial-gradient(circle at 36% 32%, #3a7459 0%, #1d3f30 68%, #0e2118 100%);
  --dir-crest-border: #87b09c;
}

.direction-entry:hover {
  transform: translateY(-2px);
  border-color: var(--kaoyan-gold-bright);
  filter: brightness(1.08);
  text-decoration: none;
}

.direction-entry:hover::after {
  opacity: 1;
}

.direction-entry:focus-visible {
  outline: 2px solid var(--dir-accent);
  outline-offset: 3px;
}

/* 右上角 45° 旋转锻造金属菱形学院徽章 */
.direction-symbol {
  position: absolute;
  right: 28px;
  top: 26px;
  width: 50px;
  height: 50px;
  display: grid;
  place-items: center;
  font-family: var(--kaoyan-roman-font);
  font-size: 18px;
  font-weight: 700;
  color: #f4e6cc;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);
  line-height: 1;
  z-index: 1;
}

.direction-symbol::before {
  content: '';
  position: absolute;
  inset: 2px;
  z-index: -1;
  transform: rotate(45deg);
  border-radius: 3px;
  background: var(--dir-crest-bg);
  border: 2px solid var(--dir-crest-border);
  border-right-color: rgba(42, 34, 24, 0.92);
  border-bottom-color: rgba(24, 19, 14, 0.96);
  box-shadow:
    inset 0 0 0 1px rgba(10, 8, 6, 0.82),
    inset 1px 1px 3px rgba(246, 228, 192, 0.28),
    3px 5px 14px rgba(0, 0, 0, 0.86);
}

.direction-en {
  font-family: var(--kaoyan-roman-font);
  font-size: 11px;
  font-weight: 700;
  color: var(--dir-accent);
  letter-spacing: 2px;
  margin-top: 6px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);
}

.direction-en::before {
  content: var(--dir-vol, '');
  opacity: 0.72;
}

.direction-entry h2 {
  font-family: var(--kaoyan-display-font);
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 1.4px;
  color: #f4e8d2;
  text-shadow: var(--kaoyan-chisel-text);
  margin: 10px 0 28px;
}

.direction-action {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid rgba(196, 164, 107, 0.20);
  font-size: 13px;
  font-weight: 600;
  color: #cbbba0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: color 0.18s ease;
}

.direction-entry:hover .direction-action {
  color: #f6e7c8;
}

@media (max-width: 640px) {
  .direction-grid {
    gap: 10px;
  }

  .direction-entry {
    padding: 18px 16px;
    min-height: 164px;
    border-radius: 5px;
  }

  .direction-symbol {
    width: 38px;
    height: 38px;
    font-size: 14px;
    right: 16px;
    top: 16px;
  }

  .direction-en {
    font-size: 10px;
    letter-spacing: 1px;
  }

  .direction-entry h2 {
    font-size: 22px;
    margin: 8px 0 18px;
  }
}
</style>
