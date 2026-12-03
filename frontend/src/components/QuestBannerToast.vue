<script setup lang="ts">
import { useQuestToast } from '@/composables/useQuestToast'

const { toast, dismissQuestToast } = useQuestToast()
</script>

<template>
  <Teleport to="body">
    <div class="quest-toast-stage" aria-live="polite" aria-atomic="true">
      <Transition name="quest-banner" mode="out-in">
        <div
          v-if="toast"
          :key="toast.id"
          class="quest-banner"
          :class="`quest-banner--${toast.tone}`"
          role="status"
          @click="dismissQuestToast"
        >
          <span class="quest-banner__wing quest-banner__wing--left" aria-hidden="true" />
          <span class="quest-banner__wing quest-banner__wing--right" aria-hidden="true" />
          <span class="quest-banner__shield" aria-hidden="true">
            <svg v-if="toast.tone === 'complete'" viewBox="0 0 20 20" fill="none">
              <path d="M4.5 10.4L8.3 14.2L15.8 6.3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <svg v-else-if="toast.tone === 'progress'" viewBox="0 0 20 20" fill="none">
              <path d="M10 3.5L15.5 10L10 16.5L4.5 10L10 3.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22" />
            </svg>
            <svg v-else viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="3.2" fill="currentColor" />
            </svg>
          </span>
          <div class="quest-banner__body">
            <span class="quest-banner__eyebrow">{{ toast.eyebrow }}</span>
            <strong class="quest-banner__title">{{ toast.title }}</strong>
            <span v-if="toast.subtitle" class="quest-banner__sub">{{ toast.subtitle }}</span>
          </div>
          <span
            class="quest-banner__timer"
            :style="{ '--toast-duration': `${toast.duration}ms` }"
            aria-hidden="true"
          />
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<style scoped>
.quest-toast-stage {
  position: fixed;
  top: 64px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2500;
  width: min(440px, calc(100vw - 24px));
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.quest-banner {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 12px 20px 13px 22px;
  border-radius: 5px;
  border: 1.5px solid rgba(198, 166, 108, 0.72);
  background:
    radial-gradient(ellipse 68% 100% at 14% 50%, var(--qb-glow) 0%, transparent 66%),
    linear-gradient(180deg, rgba(35, 30, 26, 0.96) 0%, rgba(20, 17, 15, 0.98) 54%, rgba(14, 12, 10, 0.99) 100%);
  box-shadow:
    inset 0 0 0 1px rgba(10, 8, 6, 0.92),
    inset 0 0 0 3px rgba(196, 164, 107, 0.16),
    inset 0 1px 0 rgba(246, 224, 176, 0.34),
    0 14px 32px rgba(0, 0, 0, 0.86),
    0 0 22px var(--qb-outer-glow);
  pointer-events: auto;
  cursor: pointer;
  overflow: hidden;
}

.quest-banner--complete {
  --qb-glow: rgba(68, 142, 102, 0.24);
  --qb-outer-glow: rgba(74, 146, 108, 0.16);
  --qb-shield-fill: radial-gradient(circle at 36% 30%, #4e8c6b 0%, #244a37 72%, #13281d 100%);
  --qb-shield-border: #d7b87a;
  --qb-eyebrow: #9cd9b6;
  --qb-bar: linear-gradient(90deg, #4b8f6a 0%, #c8a25d 68%, #fae5b4 100%);
}

.quest-banner--progress {
  --qb-glow: rgba(206, 156, 72, 0.22);
  --qb-outer-glow: rgba(196, 150, 74, 0.16);
  --qb-shield-fill: radial-gradient(circle at 36% 30%, #9b6c2c 0%, #583a14 72%, #2c1b08 100%);
  --qb-shield-border: #e0bf7e;
  --qb-eyebrow: #e7c682;
  --qb-bar: linear-gradient(90deg, #8e6126 0%, #d4ab62 72%, #fae8be 100%);
}

.quest-banner--info {
  --qb-glow: rgba(94, 134, 148, 0.22);
  --qb-outer-glow: rgba(84, 122, 136, 0.14);
  --qb-shield-fill: radial-gradient(circle at 36% 30%, #456e79 0%, #243e46 72%, #132328 100%);
  --qb-shield-border: #b6c8cc;
  --qb-eyebrow: #b4d1d8;
  --qb-bar: linear-gradient(90deg, #3c6570 0%, #a4bcc2 100%);
}

.quest-banner__wing {
  position: absolute;
  top: 50%;
  width: 7px;
  height: 7px;
  transform: translateY(-50%) rotate(45deg);
  background: linear-gradient(135deg, #f3dca4 0%, #a58044 65%, #4d381a 100%);
  border: 1px solid rgba(18, 13, 8, 0.9);
  box-shadow: 0 0 6px rgba(226, 190, 118, 0.45);
}

.quest-banner__wing--left {
  left: -4px;
}

.quest-banner__wing--right {
  right: -4px;
}

.quest-banner__shield {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  transform: rotate(45deg);
  border-radius: 3px;
  border: 1.5px solid var(--qb-shield-border);
  background: var(--qb-shield-fill);
  color: #fbf0d8;
  box-shadow:
    inset 0 0 0 1px rgba(10, 8, 6, 0.72),
    inset 1px 1px 2px rgba(255, 242, 206, 0.36),
    0 0 12px var(--qb-glow),
    0 3px 8px rgba(0, 0, 0, 0.82);
}

.quest-banner__shield svg {
  width: 17px;
  height: 17px;
  transform: rotate(-45deg);
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
}

.quest-banner__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.quest-banner__eyebrow {
  font-family: var(--kaoyan-roman-font);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 2.2px;
  color: var(--qb-eyebrow);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.92);
}

.quest-banner__title {
  font-family: var(--kaoyan-display-font);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.4px;
  color: #f4e8d2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);
}

.quest-banner__sub {
  font-size: 11.5px;
  line-height: 1.35;
  color: #c6b79f;
}

@keyframes questToastDrain {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.quest-banner__timer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--qb-bar);
  transform-origin: left center;
  animation: questToastDrain var(--toast-duration, 3200ms) linear forwards;
  opacity: 0.85;
}

.quest-banner-enter-active {
  transition: opacity 0.26s cubic-bezier(0.22, 1, 0.36, 1), transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.quest-banner-leave-active {
  transition: opacity 0.22s ease-in, transform 0.22s ease-in;
}

.quest-banner-enter-from {
  opacity: 0;
  transform: translateY(-14px) scale(0.96);
}

.quest-banner-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.98);
}

@media (max-width: 760px) {
  .quest-toast-stage {
    top: 58px;
  }

  .quest-banner {
    padding: 10px 16px 11px 18px;
    gap: 13px;
  }

  .quest-banner__shield {
    width: 30px;
    height: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .quest-banner__timer {
    animation: none;
  }
}
</style>
