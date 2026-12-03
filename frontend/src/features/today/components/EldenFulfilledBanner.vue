<script setup lang="ts">
defineProps<{ visible: boolean }>()
</script>

<template>
  <Teleport to="body">
    <Transition name="elden-ceremony">
      <div v-if="visible" class="elden-banner" role="status" aria-live="polite">
        <div class="elden-banner__veil" aria-hidden="true" />
        <div class="elden-banner__band">
          <span class="elden-banner__rule elden-banner__rule--top" aria-hidden="true" />
          <div class="elden-banner__titles">
            <span class="elden-banner__echo" aria-hidden="true">今 日 圆 满</span>
            <strong class="elden-banner__main">今 日 圆 满</strong>
          </div>
          <span class="elden-banner__sub">
            <i aria-hidden="true">✦</i>
            ALL QUESTS FULFILLED
            <i aria-hidden="true">✦</i>
          </span>
          <span class="elden-banner__rule elden-banner__rule--bottom" aria-hidden="true" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.elden-banner {
  position: fixed;
  inset: 0;
  z-index: 2600;
  display: grid;
  place-items: center;
  pointer-events: none;
  user-select: none;
}

.elden-banner__veil {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 75% 38% at 50% 50%, rgba(4, 3, 2, 0.56) 0%, transparent 78%);
}

.elden-banner__band {
  position: relative;
  width: 100%;
  padding: 30px 24px 26px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(8, 7, 5, 0.84) 18%,
    rgba(12, 10, 7, 0.92) 50%,
    rgba(8, 7, 5, 0.84) 82%,
    transparent 100%
  );
  overflow: hidden;
}

.elden-banner__rule {
  position: relative;
  width: min(760px, 84vw);
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(182, 146, 86, 0.28) 20%,
    rgba(238, 206, 138, 0.78) 50%,
    rgba(182, 146, 86, 0.28) 80%,
    transparent 100%
  );
  box-shadow: 0 0 12px rgba(226, 188, 114, 0.45);
}

.elden-banner__titles {
  position: relative;
  display: grid;
  place-items: center;
  padding: 6px 0 2px;
}

@keyframes eldenLetterSpread {
  0% {
    letter-spacing: 0.16em;
    opacity: 0;
    transform: scale(0.95);
  }
  18% {
    opacity: 1;
    transform: scale(1);
  }
  82% {
    opacity: 1;
  }
  100% {
    letter-spacing: 0.56em;
    opacity: 0.92;
    transform: scale(1.03);
  }
}

@keyframes eldenGhostEcho {
  0% {
    opacity: 0;
    letter-spacing: 0.18em;
    transform: scale(1);
    filter: blur(2px);
  }
  26% {
    opacity: 0.42;
  }
  100% {
    opacity: 0;
    letter-spacing: 0.72em;
    transform: scale(1.22);
    filter: blur(7px);
  }
}

.elden-banner__echo {
  position: absolute;
  font-family: var(--kaoyan-display-font);
  font-size: clamp(32px, 5vw, 56px);
  font-weight: 700;
  white-space: nowrap;
  color: #e8c67e;
  text-shadow: 0 0 26px rgba(236, 198, 118, 0.82);
  animation: eldenGhostEcho 2.75s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.elden-banner__main {
  position: relative;
  font-family: var(--kaoyan-display-font);
  font-size: clamp(32px, 5vw, 56px);
  font-weight: 700;
  line-height: 1.15;
  white-space: nowrap;
  text-indent: 0.28em;
  background: linear-gradient(180deg, #fff8e2 0%, #f1d494 42%, #c99c4e 76%, #e7c479 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 18px rgba(226, 184, 102, 0.52)) drop-shadow(0 3px 8px rgba(0, 0, 0, 0.96));
  animation: eldenLetterSpread 2.8s cubic-bezier(0.18, 0.9, 0.28, 1) forwards;
}

.elden-banner__sub {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--kaoyan-roman-font);
  font-size: clamp(10px, 1.25vw, 12.5px);
  font-weight: 700;
  letter-spacing: 0.38em;
  color: #d6bc8b;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.95);
}

.elden-banner__sub i {
  font-style: normal;
  font-size: 9px;
  color: #f3d797;
  letter-spacing: 0;
}

.elden-ceremony-enter-active {
  transition: opacity 0.42s ease-out;
}

.elden-ceremony-leave-active {
  transition: opacity 0.65s ease-in;
}

.elden-ceremony-enter-from,
.elden-ceremony-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .elden-banner__echo {
    display: none;
  }

  .elden-banner__main {
    animation: none;
    letter-spacing: 0.34em;
  }
}
</style>
