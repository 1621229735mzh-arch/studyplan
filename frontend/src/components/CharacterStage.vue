<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { resolvePortraitBackdrop } from '@/characters/backgrounds'
import { characterBase, loadPortraits, randomPortrait, type Portrait } from '@/characters/catalog'
import { autoFitSpinePlayerViewport } from '@/characters/framing'
import { loadSpineRuntime, type SpinePlayer } from '@/characters/runtime'

const props = withDefaults(defineProps<{ pageTitle?: string; refreshKey?: string }>(), { pageTitle: '今日', refreshKey: '/' })
const host = ref<HTMLElement | null>(null)
const portrait = shallowRef<Portrait>()
const backdrop = computed(() => resolvePortraitBackdrop(portrait.value))
const useFallbackBackdrop = ref(false)
const backdropSrc = computed(() => useFallbackBackdrop.value ? backdrop.value.fallbackUrl : backdrop.value.url)
watch(() => portrait.value?.id, () => { useFallbackBackdrop.value = false })
function onBackdropError() { useFallbackBackdrop.value = true }
const ready = ref(false)
const loading = ref(true)
const failed = ref(false)
const paused = ref(false)
const motionCount = ref(0)
const animationName = ref('loading')
const label = computed(() => portrait.value ? [portrait.value.character, portrait.value.costume, portrait.value.variant].filter(Boolean).join(' · ') : '人物立绘')
let entries: Portrait[] = []
let player: SpinePlayer | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let observer: IntersectionObserver | undefined
let inView = true
let generation = 0
let disposed = false
const released = new WeakSet<SpinePlayer>()
function release(instance: SpinePlayer | undefined) {
  if (instance && !released.has(instance)) { released.add(instance); instance.dispose() }
}
function clearTimer() { clearTimeout(timer); timer = undefined }
function scheduleMotion() {
  clearTimer()
  if (!portrait.value?.motion || !ready.value || !player || player.paused || !inView || document.hidden) return
  timer = setTimeout(playMotion, 5000)
}
function playMotion() {
  if (!ready.value || !player || !portrait.value?.motion || !inView || document.hidden) return
  clearTimer()
  animationName.value = 'motion'
  motionCount.value++
  player.animationState.setAnimation(0, portrait.value.motion, false)
  player.animationState.addAnimation(0, portrait.value.animation, true, 0)
  player.play()
}
function syncVisibility() {
  if (!player || !ready.value) return
  paused.value = document.hidden || !inView
  if (paused.value) { clearTimer(); player.pause() }
  else { player.play(); scheduleMotion() }
}
async function nextPortrait() {
  const version = ++generation
  clearTimer()
  release(player)
  player = undefined
  ready.value = false
  failed.value = false
  loading.value = true
  animationName.value = 'loading'
  motionCount.value = 0
  host.value?.replaceChildren()
  try {
    entries = await loadPortraits()
    if (disposed || version !== generation) return
    const selected = randomPortrait(entries, portrait.value?.id)
    if (!selected) throw new Error('没有可用立绘')
    portrait.value = selected
    const runtime = await loadSpineRuntime(selected.runtime)
    await nextTick()
    if (disposed || version !== generation || !host.value) return
    const container = document.createElement('div')
    container.style.cssText = 'width:100%;height:100%'
    host.value.append(container)
    player = new runtime.SpinePlayer(container, {
      jsonUrl: characterBase + selected.json, atlasUrl: characterBase + selected.atlas,
      animation: selected.animation, ...(selected.skin ? { skin: selected.skin } : {}),
      alpha: true, backgroundColor: '00000000', premultipliedAlpha: selected.premultipliedAlpha,
      showControls: false, showLoading: false,
      ...(selected.viewport ? { viewport: { ...selected.viewport, padLeft: '12%', padRight: '12%', padTop: '12%', padBottom: '12%' } } : {}),
      success(loaded: SpinePlayer) {
        if (disposed || version !== generation) { release(loaded); return }
        player = loaded
        ready.value = true
        loading.value = false
        animationName.value = selected.animation
        loaded.animationState.addListener({ complete(entry) {
          if (disposed || version !== generation || entry.trackIndex !== 0 || entry.animation.name !== selected.motion) return
          animationName.value = selected.animation
          scheduleMotion()
        } })
        loaded.play()
        // The runtime sets animation & viewport right after success; auto-fit before first paint, then sync visibility.
        queueMicrotask(() => {
          if (disposed || version !== generation) return
          autoFitSpinePlayerViewport(loaded)
          syncVisibility()
        })
      },
      error(instance: SpinePlayer) {
        release(instance)
        if (disposed || version !== generation) return
        player = undefined
        clearTimer()
        ready.value = false
        loading.value = false
        failed.value = true
      }
    })
  } catch {
    if (disposed || version !== generation) return
    clearTimer()
    release(player)
    player = undefined
    loading.value = false
    failed.value = true
  }
}
onMounted(() => {
  document.addEventListener('visibilitychange', syncVisibility)
  observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncVisibility() })
  if (host.value) observer.observe(host.value)
  void nextPortrait()
})
watch(() => props.refreshKey, () => { if (!disposed) void nextPortrait() })
onBeforeUnmount(() => {
  disposed = true
  generation++
  clearTimer()
  observer?.disconnect()
  document.removeEventListener('visibilitychange', syncVisibility)
  release(player)
  player = undefined
})
</script>

<template>
  <aside class="character-stage" aria-label="人物立绘展示区" :data-portrait-id="portrait?.id" :data-scene-id="backdrop.id">
    <Transition name="scene-fade">
      <img :key="backdropSrc" :src="backdropSrc" alt="" class="character-stage__bg" aria-hidden="true" @error="onBackdropError" />
    </Transition>
    <svg class="character-stage__corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="2,10 2,2 10,2" /><polyline points="90,2 98,2 98,10" />
      <polyline points="2,90 2,98 10,98" /><polyline points="90,98 98,98 98,90" />
    </svg>
    <div class="character-stage__figure">
      <div ref="host" class="character-stage__player" role="button" tabindex="0" :aria-label="`播放${label}的动作`"
        :aria-disabled="!ready || !portrait?.motion" data-testid="character-player" :data-ready="ready" :data-paused="paused"
        :data-animation="animationName" :data-motion-count="motionCount"
        @click="playMotion" @keydown.enter.prevent="playMotion" @keydown.space.prevent="playMotion" />
    </div>
    <div class="character-stage__atmosphere" aria-hidden="true">
      <i v-for="n in 7" :key="n" class="dust-mote" :class="`dust-mote--${n}`" />
    </div>
    <p v-if="loading || failed" class="character-stage__message" role="status">{{ failed ? '立绘暂时无法显示，请点击下方铭牌重试' : '正在载入立绘…' }}</p>
    <button type="button" class="character-stage__caption character-stage__next" aria-label="点击人物铭牌切换下一位立绘" title="点击切换下一位立绘" @click="nextPortrait">
      <span class="character-stage__en">{{ pageTitle }} · CHARACTER</span>
      <strong>{{ label }}</strong>
    </button>
  </aside>
</template>

<style scoped>
/* 霍格沃茨城堡走廊油画风：上方独立暗鎏金雕花油画框 + 石壁留白缝 + 下方独立铆钉古铜画廊铭牌 */
.character-stage {
  position: sticky;
  top: 50px;
  height: calc(100vh - 64px);
  height: calc(100dvh - 64px);
  min-height: 560px;
  max-height: 850px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  overflow: visible;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  isolation: isolate;
}

.character-stage::before {
  display: none;
}

/* 上方独立挂墙油画展示框（烟熏胡桃木与做旧暗鎏金巴洛克雕花框，纯粹展示人物立绘） */
.character-stage::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 92px;
  z-index: 2;
  background: url('../assets/theme/stage-frame.webp') 0 0 / 100% 100% no-repeat;
  filter:
    drop-shadow(0 16px 26px rgba(0, 0, 0, 0.92))
    drop-shadow(0 4px 10px rgba(0, 0, 0, 0.86));
  pointer-events: none;
}

/* 油画框内暗胡桃古典油画布底景（仅覆盖上方展示框区域，外圈透明透出裂纹石壁） */
.character-stage__bg {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 92px;
  width: 100%;
  height: calc(100% - 92px);
  object-fit: fill;
  z-index: 0;
  pointer-events: none;
  user-select: none;
}

.scene-fade-enter-active,
.scene-fade-leave-active {
  transition: opacity 0.3s ease;
}

.scene-fade-enter-from,
.scene-fade-leave-to {
  opacity: 0;
}

.character-stage__corners {
  display: none;
}

/* Spine 立绘精准对齐上方霍格沃茨暗鎏金油画框真实内窗开孔（x: 15.2%, y: 10.4%） */
.character-stage__figure {
  position: absolute;
  top: calc((100% - 92px) * 0.104);
  bottom: calc(92px + (100% - 92px) * 0.104);
  left: 15.2%;
  right: 15.2%;
  z-index: 1;
}

/* 画廊壁灯暖顶光 + 画框内凹景深暗影 + 极轻量悬浮金尘微粒（《霍格沃茨之遗》活画廊氛围） */
.character-stage__atmosphere {
  position: absolute;
  top: calc((100% - 92px) * 0.088);
  bottom: calc(92px + (100% - 92px) * 0.088);
  left: 12.2%;
  right: 12.2%;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
  background: radial-gradient(ellipse 76% 28% at 50% 0%, rgba(246, 218, 158, 0.15) 0%, rgba(212, 174, 108, 0.04) 56%, transparent 100%);
  box-shadow:
    inset 0 20px 26px rgba(6, 5, 4, 0.52),
    inset 0 -24px 30px rgba(6, 5, 4, 0.62),
    inset 14px 0 22px rgba(6, 5, 4, 0.42),
    inset -14px 0 22px rgba(6, 5, 4, 0.42);
}

@keyframes kaoyanDustFloat {
  0% {
    transform: translate3d(0, 12px, 0) scale(0.7);
    opacity: 0;
  }
  20% {
    opacity: 0.48;
  }
  75% {
    opacity: 0.34;
  }
  100% {
    transform: translate3d(var(--drift, 10px), -140px, 0) scale(1.08);
    opacity: 0;
  }
}

.dust-mote {
  position: absolute;
  display: block;
  width: 2.5px;
  height: 2.5px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff3cf 0%, rgba(218, 184, 114, 0.72) 55%, transparent 100%);
  box-shadow: 0 0 6px rgba(232, 198, 130, 0.55);
  opacity: 0;
  animation: kaoyanDustFloat 11s ease-in-out infinite;
}

.dust-mote--1 { left: 18%; bottom: 14%; --drift: 12px; animation-duration: 11s; animation-delay: 0s; }
.dust-mote--2 { left: 36%; bottom: 26%; --drift: -10px; width: 2px; height: 2px; animation-duration: 13.5s; animation-delay: -3.2s; }
.dust-mote--3 { left: 54%; bottom: 10%; --drift: 14px; animation-duration: 10.5s; animation-delay: -6.1s; }
.dust-mote--4 { left: 72%; bottom: 22%; --drift: -12px; width: 3px; height: 3px; animation-duration: 14.5s; animation-delay: -1.8s; }
.dust-mote--5 { left: 26%; bottom: 42%; --drift: 8px; width: 2px; height: 2px; animation-duration: 12s; animation-delay: -8.4s; }
.dust-mote--6 { left: 64%; bottom: 38%; --drift: -8px; animation-duration: 15s; animation-delay: -4.5s; }
.dust-mote--7 { left: 82%; bottom: 16%; --drift: -14px; width: 2px; height: 2px; animation-duration: 11.8s; animation-delay: -9.6s; }

/* 下方独立挂墙古铜画廊铭牌（隐藏“下一个”按钮，整块铭牌即切换触发器，居中镌刻人物名） */
.character-stage__caption {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 0;
  height: 78px;
  width: calc(100% - 20px);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 12px 26px;
  background: url('../assets/theme/stage-plaque.webp') 0 0 / 100% 100% no-repeat;
  border: 0;
  border-radius: 3px;
  box-shadow: none;
  text-align: center;
  font: inherit;
  cursor: pointer;
  filter:
    drop-shadow(0 10px 18px rgba(0, 0, 0, 0.90))
    drop-shadow(0 3px 6px rgba(0, 0, 0, 0.82));
  transition: filter 180ms ease, transform 160ms ease;
}

.character-stage__caption:hover {
  transform: translateY(-1px);
  filter:
    brightness(1.10)
    drop-shadow(0 12px 22px rgba(0, 0, 0, 0.94))
    drop-shadow(0 4px 8px rgba(0, 0, 0, 0.86));
}

.character-stage__caption:active {
  transform: translateY(1px);
  filter:
    brightness(0.96)
    drop-shadow(0 6px 12px rgba(0, 0, 0, 0.88));
}

.character-stage__caption:focus-visible {
  outline: 1.5px solid var(--kaoyan-gold);
  outline-offset: 3px;
}

.character-stage__en {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--kaoyan-roman-font);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 2px;
  color: #c9aa6e;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.92);
}

.character-stage__en::before,
.character-stage__en::after {
  content: '';
  width: 5px;
  height: 5px;
  transform: rotate(45deg);
  background: #8e6c3c;
  border: 1px solid #d4b47a;
  flex-shrink: 0;
}

.character-stage__caption strong {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--kaoyan-display-font);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #f0e5cf;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.94);
}

.character-stage__player { width: 100%; height: 100%; cursor: pointer; outline: none; }
.character-stage__player:focus-visible { outline: 1.5px solid var(--kaoyan-gold); outline-offset: -3px; }
.character-stage__player :deep(.spine-player) { position: relative; width: 100%; height: 100%; background: transparent; }
.character-stage__player :deep(canvas) { display: block; width: 100%; height: 100%; }
.character-stage__message { position: absolute; left: 24px; right: 24px; bottom: 160px; color: var(--kaoyan-text-secondary); font-size: 13px; text-align: center; z-index: 2; }
</style>
