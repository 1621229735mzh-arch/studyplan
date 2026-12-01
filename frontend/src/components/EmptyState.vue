<script setup lang="ts">
/** 空状态占位：统一“还没有数据”时的古典青铜徽章说明与可选操作入口。 */
withDefaults(
  defineProps<{
    /** 主说明 */
    description?: string
    /** 补充说明（例如下一步该做什么） */
    hint?: string
  }>(),
  {
    description: '暂无数据',
    hint: ''
  }
)
</script>

<template>
  <div class="empty-state">
    <div class="empty-state__emblem" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="54" height="54" fill="none">
        <defs>
          <linearGradient id="kaoyanEmptyBronze" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e4c890" />
            <stop offset="52%" stop-color="#b59359" />
            <stop offset="100%" stop-color="#69502d" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="26" stroke="url(#kaoyanEmptyBronze)" stroke-width="1.2" stroke-opacity="0.65" />
        <circle cx="32" cy="32" r="21" stroke="url(#kaoyanEmptyBronze)" stroke-width="0.9" stroke-dasharray="2 3.5" stroke-opacity="0.55" />
        <path d="M32 4 L34.5 9.5 L32 12 L29.5 9.5 Z" fill="#d4b47a" opacity="0.82" />
        <path d="M32 60 L34.5 54.5 L32 52 L29.5 54.5 Z" fill="#9a7b4c" opacity="0.72" />
        <path d="M4 32 L9.5 29.5 L12 32 L9.5 34.5 Z" fill="#b59359" opacity="0.72" />
        <path d="M60 32 L54.5 29.5 L52 32 L54.5 34.5 Z" fill="#b59359" opacity="0.72" />
        <rect x="21" y="21" width="22" height="22" rx="1.5" transform="rotate(45 32 32)" stroke="url(#kaoyanEmptyBronze)" stroke-width="1.1" stroke-opacity="0.6" />
        <path d="M24 26 H40 M24 32 H38 M24 38 H34" stroke="#d4b47a" stroke-width="1.2" stroke-linecap="round" opacity="0.78" />
      </svg>
    </div>
    <p class="empty-state__title">{{ description }}</p>
    <p v-if="hint" class="empty-state__hint">{{ hint }}</p>
    <div v-if="$slots.default" class="empty-state__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 28px 20px;
  border: 1px dashed var(--kaoyan-gold-line-subtle);
  border-radius: 4px;
  background:
    radial-gradient(ellipse at 50% 30%, rgba(196, 164, 107, 0.06) 0%, transparent 62%),
    var(--kaoyan-lattice-svg),
    rgba(18, 17, 16, 0.62);
}

.empty-state__emblem {
  display: grid;
  place-items: center;
  width: 62px;
  height: 62px;
  margin-bottom: 10px;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.72));
}

.empty-state__title {
  margin: 0;
  font-family: var(--kaoyan-display-font);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--kaoyan-text);
  text-shadow: var(--kaoyan-chisel-text);
}

.empty-state__hint {
  margin: 6px 0 0;
  max-width: 420px;
  color: var(--kaoyan-text-secondary);
  font-size: 13px;
  line-height: 1.65;
  text-wrap: pretty;
}

.empty-state__actions {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
</style>
