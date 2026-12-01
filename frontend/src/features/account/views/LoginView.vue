<script setup lang="ts">
/**
 * 登录页。
 *
 * 只有预设账号，不开放注册；登录失败时保留已输入内容并展示后端返回的中文提示。
 */
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElAlert, ElButton, ElForm, ElFormItem, ElInput } from 'element-plus'

import { useSessionStore } from '@/stores/session'
import CharacterStage from '@/components/CharacterStage.vue'
import { onCandleMove } from '@/composables/useCandleSheen'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const form = reactive({ username: '', password: '' })
const fieldErrors = ref<{ username?: string; password?: string }>({})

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
    <div class="login-page__panel" @pointermove="onCandleMove">
      <span class="login-page__eyebrow">LIFE QUEST SYSTEM</span>
      <h1 class="login-page__title">人生任务系统</h1>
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
      <CharacterStage page-title="登录" refresh-key="/login" />
    </div>
  </div>
</template>

<style scoped>
.login-page {
  display: grid;
  grid-template-columns: minmax(340px, 440px) minmax(0, 460px);
  align-items: center;
  justify-content: center;
  gap: clamp(28px, 5vw, 68px);
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px clamp(20px, 5vw, 64px);
  background-color: var(--kaoyan-bg);
  background-image:
    radial-gradient(ellipse at 50% 0%, rgba(36, 30, 24, 0.24) 0%, rgba(12, 13, 14, 0.72) 78%),
    linear-gradient(180deg, rgba(16, 17, 18, 0.66) 0%, rgba(10, 10, 11, 0.80) 100%),
    url('../../../assets/theme/weathered-slate.webp');
  background-repeat: no-repeat, no-repeat, repeat;
  background-size: 100% 100%, 100% 100%, 384px 384px;
}

.login-page__panel {
  position: relative;
  width: 100%;
  padding: 38px 34px 32px;
  background:
    radial-gradient(circle 240px at var(--mx, 50%) var(--my, 12%), rgba(232, 198, 134, 0.08) 0%, transparent 68%),
    radial-gradient(ellipse at 50% 0%, rgba(196, 164, 107, 0.10) 0%, transparent 56%),
    var(--kaoyan-lattice-svg),
    var(--kaoyan-paper-grain),
    linear-gradient(170deg, #27211d 0%, #191817 58%, #131211 100%);
  border: 1.5px solid var(--kaoyan-gold-line);
  border-radius: 5px;
  box-shadow:
    inset 0 0 0 4px #100f0e,
    inset 0 0 0 5px rgba(164, 136, 92, 0.28),
    inset 0 2px 6px rgba(232, 212, 170, 0.14),
    0 0 0 1.5px rgba(8, 7, 6, 0.92),
    0 24px 58px rgba(0, 0, 0, 0.88);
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
