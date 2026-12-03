<script setup lang="ts">
/**
 * 根组件：只负责渲染路由出口与应用更新提示。
 *
 * 其他标签页退出时关闭正在显示的个人数据页面。
 */
import { watch } from 'vue'
import { RouterView, useRouter } from 'vue-router'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import { useOfflineSnapshotStore } from '@/offline/useOfflineSnapshot'
import { useSessionStore } from '@/stores/session'
import AppUpdatePrompt from '@/pwa/AppUpdatePrompt.vue'

const offline = useOfflineSnapshotStore()
const session = useSessionStore()
const router = useRouter()
watch(() => offline.externalClearCount, () => {
  session.markAnonymous()
  void router.replace({ name: 'login' })
}, { flush: 'sync' })
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <RouterView />
    <AppUpdatePrompt />
  </ElConfigProvider>
</template>
