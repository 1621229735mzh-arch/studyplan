<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { resolvePortraitBackdrop } from '@/characters/backgrounds'
import { characterBase, loadPortraits, randomPortrait, type Portrait } from '@/characters/catalog'
import { autoFitSpinePlayerViewport } from '@/characters/framing'
import { loadSpineRuntime, type SpinePlayer } from '@/characters/runtime'

const props = withDefaults(defineProps<{ pageTitle?: string; refreshKey?: string; active?: boolean }>(), {
  pageTitle: '今日', refreshKey: '/', active: true
})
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
const silhouettePreferenceKey = 'kaoyan.characterSilhouette'
const silhouette = ref(false)
try {
  silhouette.value = window.localStorage.getItem(silhouettePreferenceKey) === '1'
} catch {
  // The toggle also works when browser storage is unavailable.
}
function toggleSilhouette() {
  silhouette.value = !silhouette.value
  try {
    window.localStorage.setItem(silhouettePreferenceKey, silhouette.value ? '1' : '0')
  } catch {
    // Keep the current display preference for this mounted stage.
  }
}
const motionCount = ref(0)
const animationName = ref('loading')
const label = computed(() => portrait.value ? [portrait.value.character, portrait.value.costume, portrait.value.variant].filter(Boolean).join(' · ') : '人物立绘')
let player: SpinePlayer | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let loadTimer: ReturnType<typeof setTimeout> | undefined
let frameId: number | undefined
let lastFrame: number | undefined
let observer: IntersectionObserver | undefined
let inView = false
let portraitPending = true
let generation = 0
let disposed = false
const frameInterval = 1000 / 30
const portraitDelay = 180
const released = new WeakSet<SpinePlayer>()
function release(instance: SpinePlayer | undefined) {
  if (instance && !released.has(instance)) { released.add(instance); instance.dispose() }
}
function clearTimer() { clearTimeout(timer); timer = undefined }
function canRender() { return props.active && inView && !document.hidden }
function renderFrame(now: number) {
  frameId = undefined
  if (!player || !canRender()) return
  if (lastFrame === undefined || now - lastFrame >= frameInterval - 1) {
    lastFrame = now
    player.drawFrame?.(false)
  }
  startRendering()
}
function startRendering() {
  if (frameId === undefined && player?.stopRendering && player.drawFrame && canRender()) {
    frameId = requestAnimationFrame(renderFrame)
  }
}
function stopRendering() {
  if (frameId !== undefined) cancelAnimationFrame(frameId)
  frameId = lastFrame = undefined
}
function clearLoadTimer() { clearTimeout(loadTimer); loadTimer = undefined }
function schedulePortrait() {
  if (!portraitPending || loadTimer !== undefined || !canRender()) return
  // Leave the page's first paint and quick successive navigations ahead of the large assets.
  loadTimer = setTimeout(() => {
    loadTimer = undefined
    if (canRender()) void nextPortrait()
  }, portraitDelay)
}
function scheduleMotion() {
  clearTimer()
  if (!portrait.value?.motion || !ready.value || !player || player.paused || !canRender()) return
  timer = setTimeout(playMotion, 5000)
}
function playMotion() {
  if (!ready.value || !player || !portrait.value?.motion || !canRender()) return
  clearTimer()
  animationName.value = 'motion'
  motionCount.value++
  player.animationState.setAnimation(0, portrait.value.motion, false)
  player.animationState.addAnimation(0, portrait.value.animation, true, 0)
  player.play()
}
function syncVisibility() {
  paused.value = !canRender()
  if (paused.value) {
    clearLoadTimer()
    clearTimer()
    stopRendering()
    if (ready.value && player && !player.paused) player.pause()
    return
  }
  schedulePortrait()
  if (ready.value && player?.paused) { player.play(); scheduleMotion() }
  startRendering()
}
function resetPortrait() {
  generation++
  clearLoadTimer()
  clearTimer()
  stopRendering()
  release(player)
  player = undefined
  ready.value = false
  failed.value = false
  loading.value = true
  animationName.value = 'loading'
  motionCount.value = 0
  host.value?.replaceChildren()
}
function requestPortrait(immediate = false) {
  resetPortrait()
  portraitPending = true
  if (immediate && canRender()) void nextPortrait()
  else schedulePortrait()
}
async function nextPortrait() {
  portraitPending = false
  const version = generation
  try {
    const entries = await loadPortraits()
    if (disposed || version !== generation) return
    if (!canRender()) { portraitPending = true; return }
    const selected = randomPortrait(entries, portrait.value?.id)
    if (!selected) throw new Error('没有可用立绘')
    const runtime = await loadSpineRuntime(selected.runtime)
    if (disposed || version !== generation || !host.value) return
    if (!canRender()) { portraitPending = true; return }
    portrait.value = selected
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
        // The runtime sets animation & viewport right after success; auto-fit before first paint, then sync visibility.
        queueMicrotask(() => {
          if (disposed || version !== generation) return
          if (canRender()) autoFitSpinePlayerViewport(loaded)
          syncVisibility()
          scheduleMotion()
        })
      },
      error(instance: SpinePlayer) {
        release(instance)
        if (disposed || version !== generation) return
        player = undefined
        clearTimer()
        stopRendering()
        ready.value = false
        loading.value = false
        failed.value = true
      }
    })
    // Both shipped Spine versions keep drawing after pause(). Own the frame
    // loop so hidden stages do no recurring WebGL work and visible ones run at 30 fps.
    player.stopRendering?.()
    startRendering()
  } catch {
    if (disposed || version !== generation) return
    clearTimer()
    stopRendering()
    release(player)
    player = undefined
    loading.value = false
    failed.value = true
  }
}
onMounted(() => {
  document.addEventListener('visibilitychange', syncVisibility)
  if (typeof IntersectionObserver !== 'undefined' && host.value) {
    observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncVisibility() })
    observer.observe(host.value)
  } else {
    inView = true
    syncVisibility()
  }
})
watch(() => props.refreshKey, () => requestPortrait())
watch(() => props.active, syncVisibility)
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  document.removeEventListener('visibilitychange', syncVisibility)
  resetPortrait()
})
</script>

<template>
  <aside class="character-stage" :class="{ 'character-stage--silhouette': silhouette }" aria-label="人物立绘展示区"
    :data-portrait-id="portrait?.id" :data-scene-id="backdrop.id">
    <Transition name="scene-fade">
      <img :key="backdropSrc" :src="backdropSrc" alt="" class="character-stage__bg" aria-hidden="true" @error="onBackdropError" />
    </Transition>
    <svg class="character-stage__corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="2,10 2,2 10,2" /><polyline points="90,2 98,2 98,10" />
      <polyline points="2,90 2,98 10,98" /><polyline points="90,98 98,98 98,90" />
    </svg>
    <div class="character-stage__lamp" aria-hidden="true">
      <svg viewBox="0 0 180 34" fill="none" class="character-stage__lamp-svg" focusable="false">
        <defs>
          <linearGradient id="brass-lamp-hood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f2d699" />
            <stop offset="32%" stop-color="#b9914e" />
            <stop offset="76%" stop-color="#694d22" />
            <stop offset="100%" stop-color="#3a2810" />
          </linearGradient>
          <linearGradient id="brass-lamp-glow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffdc96" stop-opacity="0.1" />
            <stop offset="50%" stop-color="#fff4cf" stop-opacity="0.96" />
            <stop offset="100%" stop-color="#ffdc96" stop-opacity="0.1" />
          </linearGradient>
        </defs>
        <path d="M58 28 C58 14, 62 11, 70 11 L110 11 C118 11, 122 14, 122 28" stroke="#856534" stroke-width="3.2" stroke-linecap="round" />
        <path d="M58 28 C58 14, 62 11, 70 11 L110 11 C118 11, 122 14, 122 28" stroke="#dfbe7b" stroke-width="0.9" stroke-opacity="0.7" stroke-linecap="round" />
        <rect x="28" y="13" width="124" height="10" rx="5" fill="url(#brass-lamp-hood)" stroke="#24180a" stroke-width="1.2" />
        <circle cx="26" cy="18" r="3.4" fill="url(#brass-lamp-hood)" stroke="#24180a" stroke-width="1" />
        <circle cx="154" cy="18" r="3.4" fill="url(#brass-lamp-hood)" stroke="#24180a" stroke-width="1" />
        <rect x="36" y="21.5" width="108" height="2.4" rx="1.2" fill="url(#brass-lamp-glow)" />
      </svg>
    </div>
    <div class="character-stage__figure">
      <div ref="host" class="character-stage__player" role="button" tabindex="0" :aria-label="`播放${label}的动作`"
        :aria-disabled="!ready || !portrait?.motion" data-testid="character-player" :data-ready="ready" :data-paused="paused"
        :data-animation="animationName" :data-motion-count="motionCount"
        @click="playMotion" @keydown.enter.prevent="playMotion" @keydown.space.prevent="playMotion" />
    </div>
    <div class="character-stage__atmosphere" aria-hidden="true">
      <span class="character-stage__lamp-cone" />
      <span class="character-stage__glaze" />
      <span :key="`${portrait?.id ?? 'init'}-${backdropSrc}`" class="character-stage__relight" />
      <i v-for="n in 7" :key="n" class="dust-mote" :class="`dust-mote--${n}`" />
    </div>
    <p v-if="loading || failed" class="character-stage__message" role="status">{{ failed ? '立绘暂时无法显示，请点击下方铭牌重试' : '正在载入立绘…' }}</p>
    <button type="button" class="character-stage__silhouette" :aria-pressed="silhouette" @click="toggleSilhouette">剪影</button>
    <button type="button" class="character-stage__caption character-stage__next" aria-label="点击人物铭牌切换下一位立绘" title="点击切换下一位立绘" @click="requestPortrait(true)">
      <span class="character-stage__en">{{ pageTitle }} · CHARACTER</span>
      <strong>{{ label }}</strong>
    </button>
  </aside>
</template>

<style scoped>
/* 霍格沃茨城堡走廊油画风：上方独立暗鎏金雕花油画框 + 石壁留白缝 + 下方独立铆钉古铜画廊铭牌 */
.character-stage {
  position: sticky;
  top: 56px;
  height: calc(100vh - 70px);
  height: calc(100dvh - 70px);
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

/* 博物馆实体做旧黄铜鹅颈壁灯（Museum Picture Light，挂于画框顶梁中央） */
.character-stage__lamp {
  position: absolute;
  top: -9px;
  left: 50%;
  width: 158px;
  height: 30px;
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
  filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.92));
}

.character-stage__lamp-svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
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

.character-stage--silhouette .character-stage__figure {
  background: radial-gradient(ellipse 65% 44% at 50% 48%, rgba(233, 177, 96, 0.42), transparent);
}

.character-stage--silhouette .character-stage__player :deep(canvas) {
  filter: brightness(0) drop-shadow(0 0 1.5px rgba(255, 221, 160, 0.9)) drop-shadow(0 0 8px rgba(229, 168, 84, 0.55));
}

.character-stage__silhouette {
  position: absolute;
  top: calc((100% - 84px) * 0.104 + 10px);
  right: calc(15.2% + 10px);
  z-index: 3;
  min-height: 28px;
  padding: 3px 11px;
  border: 1px solid #a2814d;
  border-radius: 4px;
  background: #241b13;
  color: #f0dfbf;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.character-stage__silhouette[aria-pressed='true'] {
  border-color: #f0d39a;
  background: #ddbe83;
  color: #21180e;
}

.character-stage__silhouette:hover { filter: brightness(1.14); }
.character-stage__silhouette:focus-visible { outline: 2px solid #f0d39a; outline-offset: 2px; }

@keyframes kaoyanGalleryLampBreath {
  0%,
  100% {
    opacity: 0.76;
  }
  50% {
    opacity: 1;
  }
}

@keyframes kaoyanGalleryRelight {
  0% {
    opacity: 0.62;
  }
  42% {
    opacity: 0.14;
  }
  100% {
    opacity: 0;
  }
}

/* 画廊壁灯暖顶光 + 细微油画布釉面融合 + 底部暗角托影（消除现代立绘“悬浮贴纸感”） */
.character-stage__atmosphere {
  position: absolute;
  top: calc((100% - 92px) * 0.088);
  bottom: calc(92px + (100% - 92px) * 0.088);
  left: 12.2%;
  right: 12.2%;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
  background:
    linear-gradient(180deg, rgba(12, 8, 5, 0.24) 0%, transparent 18%, transparent 74%, rgba(8, 6, 5, 0.66) 100%),
    radial-gradient(ellipse 96% 88% at 50% 44%, transparent 56%, rgba(8, 6, 5, 0.56) 100%);
  box-shadow:
    inset 0 22px 28px rgba(5, 4, 3, 0.58),
    inset 0 -28px 34px rgba(5, 4, 3, 0.72),
    inset 16px 0 24px rgba(5, 4, 3, 0.48),
    inset -16px 0 24px rgba(5, 4, 3, 0.48);
}

/* 乔治·德·拉·图尔式画廊壁灯扇形暖琥珀光锥 */
.character-stage__lamp-cone {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 84% 38% at 50% -2%, rgba(252, 224, 158, 0.24) 0%, rgba(226, 182, 108, 0.08) 54%, transparent 100%),
    conic-gradient(from 180deg at 50% -8%, transparent 136deg, rgba(248, 214, 146, 0.09) 168deg, rgba(255, 232, 178, 0.14) 180deg, rgba(248, 214, 146, 0.09) 192deg, transparent 224deg);
  mix-blend-mode: screen;
  animation: kaoyanGalleryLampBreath 7.6s ease-in-out infinite;
  transition: filter 220ms ease;
}

.character-stage:has(.character-stage__caption:hover) .character-stage__lamp-cone {
  filter: brightness(1.22);
}

/* 极轻油画亚麻肌理与旧光油暖釉（极低混合度，保留人物清晰辨识同时融入古典画布） */
.character-stage__glaze {
  position: absolute;
  inset: 0;
  background-image:
    var(--kaoyan-oil-linen),
    linear-gradient(155deg, rgba(240, 206, 142, 0.08) 0%, transparent 48%, rgba(30, 18, 28, 0.12) 100%);
  background-size: 6px 6px, 100% 100%;
  mix-blend-mode: soft-light;
  opacity: 0.42;
}

/* 切换立绘时的纯 CSS 壁灯微暗再重燃仪式（零额外 JS 定时器） */
.character-stage__relight {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 42%, rgba(20, 14, 10, 0.54) 0%, rgba(6, 5, 4, 0.86) 100%);
  opacity: 0;
  animation: kaoyanGalleryRelight 340ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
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
  overflow: hidden;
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

.character-stage__caption::after {
  content: '';
  position: absolute;
  inset: 6px auto 6px -62%;
  width: 44%;
  transform: skewX(-24deg) translateX(0);
  background: linear-gradient(90deg, transparent 0%, rgba(255, 240, 198, 0.12) 32%, rgba(252, 228, 168, 0.34) 50%, rgba(255, 240, 198, 0.12) 68%, transparent 100%);
  opacity: 0;
  pointer-events: none;
  transition: transform 0.68s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}

.character-stage__caption:hover {
  transform: translateY(-1.5px);
  filter:
    brightness(1.13)
    drop-shadow(0 13px 24px rgba(0, 0, 0, 0.94))
    drop-shadow(0 4px 10px rgba(212, 174, 108, 0.18));
}

.character-stage__caption:hover::after {
  transform: skewX(-24deg) translateX(400%);
  opacity: 1;
}

.character-stage__caption:hover .character-stage__en {
  color: #f0d79e;
}

.character-stage__caption:hover .character-stage__en::before,
.character-stage__caption:hover .character-stage__en::after {
  background: #fff0c2;
  border-color: #fff6d8;
  box-shadow: 0 0 8px rgba(244, 206, 122, 0.88);
}

.character-stage__caption:active {
  transform: translateY(1px);
  filter:
    brightness(0.96)
    drop-shadow(0 6px 12px rgba(0, 0, 0, 0.88));
}

@media (prefers-reduced-motion: reduce) {
  .character-stage__caption::after {
    display: none;
  }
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
  transition: background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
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
