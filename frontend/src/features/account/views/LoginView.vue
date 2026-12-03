<script setup lang="ts">
/**
 * 登录页。
 *
 * 只有预设账号，不开放注册；登录失败时保留已输入内容并展示后端返回的中文提示。
 */
import { defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElAlert, ElButton, ElForm, ElFormItem, ElInput } from 'element-plus'

import { useSessionStore } from '@/stores/session'
import { onCandleMove } from '@/composables/useCandleSheen'

const CharacterStage = defineAsyncComponent(() => import('@/components/CharacterStage.vue'))
const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const form = reactive({ username: '', password: '' })
const fieldErrors = ref<{ username?: string; password?: string }>({})
const narrowScreen = window.matchMedia('(max-width: 960px)')
const showStage = ref(false)
function updateStage() { showStage.value = !narrowScreen.matches }
onMounted(() => {
  updateStage()
  narrowScreen.addEventListener('change', updateStage)
})
onBeforeUnmount(() => narrowScreen.removeEventListener('change', updateStage))

function validate(): boolean {
  const errors: { username?: string; password?: string } = {}
  if (form.username.trim() === '') {
    errors.username = '请输入登录名'
  }
  if (form.password === '') {
    errors.password = '请输入口令'
  }
  fieldErrors.value = errors
  return Object.keys(errors).length === 0
}

async function handleSubmit(): Promise<void> {
  if (!validate()) {
    return
  }
  const ok = await session.login({ username: form.username.trim(), password: form.password })
  if (!ok) {
    // 保留 form 中的输入，仅展示 session.errorMessage（后端提示）
    return
  }
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null
  if (redirect && redirect !== '/login') {
    await router.replace(redirect)
    return
  }
  await router.replace({ name: 'today' })
}
</script>

<template>
  <div class="login-page">
    <div class="login-hall-dust" aria-hidden="true">
      <span v-for="n in 8" :key="n" class="hall-mote" :class="`hall-mote--${n}`" />
    </div>
    <div class="login-page__panel" @pointermove="onCandleMove">
      <span class="kaoyan-border-beam" style="--beam-duration: 9.5s" aria-hidden="true" />
      <span class="login-page__eyebrow">LIFE QUEST SYSTEM</span>
      <h1 class="login-page__title kaoyan-shiny-text">人生任务系统</h1>
      <p class="login-page__subtitle">从今天的行动开始，持续推进自己的目标。使用个人账号登录，记录在电脑与手机之间同步。</p>

      <ElAlert v-if="route.query.reason === 'expired'" class="login-page__error" type="warning" show-icon :closable="false" title="登录已失效，请重新登录。登录成功后将返回原页面并读取最新数据。" />
      <ElAlert
        v-if="session.errorMessage"
        class="login-page__error"
        type="error"
        show-icon
        :closable="false"
        :title="session.errorMessage"
      />

      <ElForm label-position="top" @submit.prevent>
        <ElFormItem label="登录名" :error="fieldErrors.username">
          <ElInput v-model="form.username" placeholder="登录名" autocomplete="username" />
        </ElFormItem>
        <ElFormItem label="口令" :error="fieldErrors.password">
          <ElInput
            v-model="form.password"
            type="password"
            show-password
            placeholder="口令"
            autocomplete="current-password"
            @keyup.enter="handleSubmit"
          />
        </ElFormItem>
        <ElButton class="login-page__submit" type="primary" :loading="session.loading" @click="handleSubmit">
          登录
        </ElButton>
      </ElForm>

      <p class="hint-text">
        离线时无法登录；但已在此设备登录并同步过的数据，可以在断网后只读查看今日、本周与进度概览。
      </p>
    </div>
    <div class="login-page__stage" aria-hidden="true">
      <CharacterStage v-if="showStage" page-title="登录" refresh-key="/login" />
    </div>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(340px, 430px) minmax(0, 440px);
  align-items: center;
  justify-content: center;
  gap: clamp(36px, 7vw, 124px);
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px clamp(20px, 5vw, 64px);
  background-color: var(--kaoyan-bg);
  background-image:
    radial-gradient(ellipse 64% 58% at 50% 42%, rgba(16, 13, 10, 0.14) 0%, rgba(11, 9, 8, 0.56) 72%, rgba(7, 6, 5, 0.82) 100%),
    linear-gradient(180deg, rgba(12, 10, 9, 0.34) 0%, rgba(12, 10, 9, 0.16) 46%, rgba(9, 8, 7, 0.58) 100%),
    url('../../../assets/theme/login-sanctuary.webp');
  background-repeat: no-repeat;
  background-position: center center;
  background-size: cover;
}

.login-page::before {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px solid rgba(196, 164, 107, 0.16);
  border-radius: 3px;
  pointer-events: none;
  z-index: 0;
}

.login-hall-dust {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

@keyframes kaoyanHallMote {
  0% {
    transform: translate3d(0, 18px, 0) scale(0.75);
    opacity: 0;
  }
  22% {
    opacity: 0.62;
  }
  78% {
    opacity: 0.42;
  }
  100% {
    transform: translate3d(var(--drift, 18px), -160px, 0) scale(1.1);
    opacity: 0;
  }
}

.hall-mote {
  position: absolute;
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff3cf 0%, rgba(232, 192, 114, 0.78) 55%, transparent 100%);
  box-shadow: 0 0 8px rgba(240, 200, 120, 0.62);
  opacity: 0;
  animation: kaoyanHallMote 13s ease-in-out infinite;
}

.hall-mote--1 { left: 16%; bottom: 18%; --drift: 20px; animation-duration: 13s; animation-delay: 0s; }
.hall-mote--2 { left: 28%; bottom: 44%; --drift: -14px; width: 2.5px; height: 2.5px; animation-duration: 16s; animation-delay: -4s; }
.hall-mote--3 { left: 46%; bottom: 24%; --drift: 16px; width: 3.5px; height: 3.5px; animation-duration: 12s; animation-delay: -7s; }
.hall-mote--4 { left: 52%; bottom: 52%; --drift: -18px; width: 2.5px; height: 2.5px; animation-duration: 15s; animation-delay: -2s; }
.hall-mote--5 { left: 58%; bottom: 16%; --drift: 12px; animation-duration: 14s; animation-delay: -9s; }
.hall-mote--6 { left: 74%; bottom: 38%; --drift: -16px; width: 2.5px; height: 2.5px; animation-duration: 17s; animation-delay: -5.5s; }
.hall-mote--7 { left: 84%; bottom: 22%; --drift: -22px; width: 3px; height: 3px; animation-duration: 13.5s; animation-delay: -10.5s; }
.hall-mote--8 { left: 49%; bottom: 68%; --drift: 10px; width: 2px; height: 2px; animation-duration: 18s; animation-delay: -1.2s; }

@media (prefers-reduced-motion: reduce) {
  .hall-mote {
    animation: none;
    opacity: 0.25;
  }
}

.login-page__panel {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 38px 34px 32px;
  background:
    radial-gradient(circle 240px at var(--mx, 50%) var(--my, 12%), rgba(232, 198, 134, 0.10) 0%, transparent 68%),
    radial-gradient(ellipse at 50% 0%, rgba(196, 164, 107, 0.12) 0%, transparent 56%),
    var(--kaoyan-lattice-svg),
    var(--kaoyan-paper-grain),
    linear-gradient(170deg, rgba(39, 33, 29, 0.90) 0%, rgba(25, 24, 23, 0.91) 58%, rgba(19, 18, 17, 0.94) 100%);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1.5px solid var(--kaoyan-gold-line);
  border-radius: 5px;
  box-shadow:
    inset 0 0 0 4px rgba(16, 15, 14, 0.88),
    inset 0 0 0 5px rgba(164, 136, 92, 0.30),
    inset 0 2px 6px rgba(232, 212, 170, 0.16),
    0 0 0 1.5px rgba(8, 7, 6, 0.92),
    0 28px 66px rgba(0, 0, 0, 0.92);
}

/* 顶部古铜星芒封皮金线 + 四角黄铜铆钉 */
.login-page__panel::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 2px;
  background: var(--kaoyan-gold-gradient);
  pointer-events: none;
}

.login-page__panel::after {
  content: '';
  position: absolute;
  inset: 11px;
  pointer-events: none;
  background:
    radial-gradient(circle at 0 0, #c8a466 0 2.4px, #3b2a14 2.8px, transparent 3.4px),
    radial-gradient(circle at 100% 0, #c8a466 0 2.4px, #3b2a14 2.8px, transparent 3.4px),
    radial-gradient(circle at 0 100%, #c8a466 0 2.4px, #3b2a14 2.8px, transparent 3.4px),
    radial-gradient(circle at 100% 100%, #c8a466 0 2.4px, #3b2a14 2.8px, transparent 3.4px);
}

.login-page__stage {
  position: relative;
  z-index: 1;
  width: 100%;
}

.login-page__stage :deep(.character-stage) {
  position: relative;
  top: 0;
  height: min(640px, 80vh);
  min-height: 480px;
}

.login-page__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--kaoyan-roman-font);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 2.6px;
  color: var(--kaoyan-gold-bright);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
}

.login-page__eyebrow::before {
  content: '✦';
  font-size: 9px;
  color: var(--kaoyan-crimson-bright);
}

.login-page__title {
  margin: 8px 0 0;
  font-family: var(--kaoyan-display-font);
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 1.4px;
  color: var(--kaoyan-text);
  text-shadow: var(--kaoyan-chisel-text);
}

.login-page__subtitle {
  position: relative;
  margin: 10px 0 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid transparent;
  border-image: linear-gradient(90deg, rgba(196, 164, 107, 0.48) 0%, rgba(196, 164, 107, 0.24) 68%, transparent 100%) 1;
  color: var(--kaoyan-text-secondary);
  font-size: 13px;
  line-height: 1.65;
  text-wrap: pretty;
}

.login-page__subtitle::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -4px;
  width: 6px;
  height: 6px;
  transform: translateX(-50%) rotate(45deg);
  background: radial-gradient(circle at 35% 30%, #e4c688 0%, #8c6e42 68%, #3c2b16 100%);
  border: 1px solid #1a140d;
  pointer-events: none;
}

.login-page__error {
  margin-bottom: 16px;
}

.login-page__submit {
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  font-family: var(--kaoyan-display-font);
  font-size: 15px;
  letter-spacing: 3px;
}

.login-page__panel .hint-text {
  margin: 20px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--kaoyan-border);
  font-size: 12px;
}

@media (max-width: 960px) {
  .login-page {
    display: flex;
    justify-content: center;
    padding: 24px 16px;
  }

  .login-page__panel {
    max-width: 420px;
  }

  .login-page__stage {
    display: none;
  }
}

@media (max-width: 760px) {
  .login-page__panel {
    padding: 28px 22px 24px;
    border-radius: 5px;
  }

  .login-page__title {
    font-size: 24px;
  }
}
</style>
