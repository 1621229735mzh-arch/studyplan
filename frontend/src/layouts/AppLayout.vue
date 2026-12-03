<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { ElButton, ElDrawer, ElMessage, ElTag } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import OfflineNotice from '@/components/OfflineNotice.vue'
import QuestBannerToast from '@/components/QuestBannerToast.vue'
import SidebarChrono from '@/components/SidebarChrono.vue'
import { formatDateTime, todayIso } from '@/composables/useFormat'
import { useOnlineStatus } from '@/composables/useOnlineStatus'
import { playPageRustle, useTactileSound } from '@/composables/useTactileSound'
import { getStudySettings } from '@/features/settings/api'
import { useOfflineSnapshotStore } from '@/offline/useOfflineSnapshot'
import { useCatalogStore } from '@/stores/catalog'
import { useSessionStore } from '@/stores/session'

const CharacterStage = defineAsyncComponent(() => import('@/components/CharacterStage.vue'))
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const catalog = useCatalogStore()
const offline = useOfflineSnapshotStore()
const { online } = useOnlineStatus()
const { soundEnabled, toggleSound } = useTactileSound()
const menuItems = [
  { path: '/', label: '今日', icon: 'today' },
  { path: '/plan', label: '计划', icon: 'plan' },
  { path: '/learning', label: '记录', icon: 'learning' },
  { path: '/progress', label: '进度', icon: 'progress' },
  { path: '/review', label: '复习', icon: 'review' },
  { path: '/memo', label: '备忘录', icon: 'memo' },
  { path: '/targets', label: '目标', icon: 'targets' },
  { path: '/settings', label: '设置', icon: 'settings' }
]
const primaryItems = menuItems.slice(0, 4)
const moreItems = menuItems.slice(4)
const isToday = computed(() => route.name === 'today')
const pageTitle = computed(() => typeof route.meta.title === 'string' ? route.meta.title : '今日')
const moreActive = computed(() => moreItems.some(item => isActive(item.path)))
const lastSyncText = computed(() => offline.syncedAt ? formatDateTime(offline.syncedAt) : '尚无同步记录')
const moreOpen = ref(false)
const loggingOut = ref(false)
const focusMode = ref(false)
const todayReady = ref(false)
function onTodayReady() { todayReady.value = true }
watch(isToday, () => { todayReady.value = false }, { flush: 'sync' })
const examDate = ref<string | null>(null)
const examDaysLeft = computed<number | null>(() => {
  if (!examDate.value || !/^\d{4}-\d{2}-\d{2}$/.test(examDate.value)) return null
  const target = Date.parse(`${examDate.value}T00:00:00Z`)
  const today = Date.parse(`${todayIso()}T00:00:00Z`)
  if (!Number.isFinite(target) || !Number.isFinite(today)) return null
  const days = Math.round((target - today) / 86_400_000)
  return days >= 0 ? days : null
})
function loadExamDate() {
  if (!online.value) return
  void getStudySettings()
    .then(settings => { examDate.value = settings?.examDate ?? null })
    .catch(() => {})
}
function onStudySettingsUpdated(event: Event) {
  const detail = (event as CustomEvent<{ examDate?: string | null }>).detail
  if (detail && 'examDate' in detail) examDate.value = detail.examDate ?? null
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && focusMode.value && !document.querySelector('.el-overlay')) {
    focusMode.value = false
  }
}
// Mount the WebGL player only when there is room for today's full-height side column.
const stageMedia = window.matchMedia('(min-width: 1440px)')
const showStage = ref(stageMedia.matches)
// Keep a loaded stage available for focus mode to resume, but don't mount it
// until the initial business view has started and today has its first result.
const stageAllowed = computed(() => showStage.value && !focusMode.value && (!isToday.value || todayReady.value))
const stageMounted = ref(false)
watch([showStage, stageAllowed], ([wide, allowed]) => {
  if (!wide || allowed) stageMounted.value = allowed
}, { immediate: true })
function updateStage(event: MediaQueryListEvent) { showStage.value = event.matches }
onMounted(() => {
  stageMedia.addEventListener('change', updateStage)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('kaoyan:study-settings-updated', onStudySettingsUpdated)
  loadExamDate()
})
onBeforeUnmount(() => {
  stageMedia.removeEventListener('change', updateStage)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('kaoyan:study-settings-updated', onStudySettingsUpdated)
})
function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path === path || route.path.startsWith(`${path}/`)
}
watch(() => route.fullPath, () => { moreOpen.value = false; playPageRustle() })
onMounted(() => { void catalog.load() })
async function handleLogout(): Promise<void> {
  loggingOut.value = true
  try {
    const { serverCleared, snapshotCleared } = await session.logout()
    moreOpen.value = false
    if (serverCleared && snapshotCleared) ElMessage.success('已退出登录，本地离线缓存已清理')
    else {
      const issues = []
      if (!serverCleared) issues.push('服务端退出未确认')
      if (!snapshotCleared) issues.push('本地离线缓存清理失败')
      ElMessage.warning(issues.join('，'))
    }
    await router.push({ name: 'login' })
  } finally { loggingOut.value = false }
}
</script>

<template>
  <div class="app-layout" :class="{ 'app-layout--today': isToday, 'app-layout--focus': focusMode }">
    <a class="skip-link" href="#study-main">跳到主要内容</a>
    <aside class="app-layout__aside">
      <RouterLink to="/" class="app-layout__brand" aria-label="人生任务系统首页">
        <img src="@/assets/logo.svg" alt="" class="app-layout__logo" />
        <div class="app-layout__brand-text"><strong>人生任务系统</strong><span>LIFE QUEST SYSTEM</span></div>
      </RouterLink>
      <nav class="app-layout__menu" aria-label="主导航">
        <RouterLink v-for="item in menuItems" :key="item.path" :to="item.path" class="app-layout__nav-link" :class="{ 'is-active': isActive(item.path) }" :aria-current="isActive(item.path) ? 'page' : undefined" :aria-label="item.label"><span class="nav-icon-badge"><AppIcon :name="item.icon" /></span><span>{{ item.label }}</span></RouterLink>
      </nav>
      <SidebarChrono />
      <div v-if="examDaysLeft !== null" class="exam-sundial" :title="`目标考试日 ${examDate}（来自学习设置，不参与进度计算）`">
        <span class="exam-sundial__label">✦ 目标日 · {{ examDate }} ✦</span>
        <strong class="exam-sundial__days">{{ examDaysLeft === 0 ? 'TODAY' : `D-${examDaysLeft}` }}</strong>
      </div>
      <div class="app-layout__aside-foot">
        <div class="aside-foot__controls">
          <button
            type="button"
            class="aside-foot__toggle"
            :class="{ 'is-active': focusMode }"
            :aria-pressed="focusMode"
            :aria-label="focusMode ? '退出专注卷轴模式' : '开启专注卷轴模式'"
            :title="focusMode ? '专注卷轴：已开启（按 Esc 或点击恢复左右栏）' : '专注卷轴：收起左右栏，居中沉浸阅读'"
            @click="focusMode = !focusMode"
          >
            <i class="aside-foot__gem" aria-hidden="true" />
            <span>专注</span>
          </button>
          <button
            type="button"
            class="aside-foot__toggle"
            :class="{ 'is-active': soundEnabled }"
            :aria-pressed="soundEnabled"
            :aria-label="soundEnabled ? '关闭纸墨微音效' : '开启纸墨微音效'"
            :title="soundEnabled ? '纸墨微音效：已开启（点击静音）' : '纸墨微音效：已静音（点击开启）'"
            @click="toggleSound"
          >
            <i class="aside-foot__gem" aria-hidden="true" />
            <span>音效</span>
          </button>
        </div>
        <span class="aside-foot__status" :title="`最后同步：${lastSyncText}`">
          <span class="connection-dot" :class="{ 'is-offline': !online }" />
          <span>{{ online ? '在线' : '离线' }}</span>
        </span>
      </div>
    </aside>
    <div class="app-layout__body">
      <header class="app-layout__header">
        <div class="app-layout__title"><span class="desktop-page-title">{{ pageTitle }}</span><span class="mobile-brand">人生任务系统</span></div>
        <div class="app-layout__status">
          <ElTag class="compact-status-tag" :class="{ 'is-offline': !online }" :type="online ? 'success' : 'warning'" size="small" effect="plain">{{ online ? '在线' : '离线' }}</ElTag>
          <button
            v-if="focusMode"
            type="button"
            class="sound-toggle is-active desktop-focus-exit"
            aria-pressed="true"
            aria-label="退出专注卷轴模式"
            title="专注卷轴：已开启（按 Esc 或点击恢复左右栏）"
            @click="focusMode = false"
          >
            <AppIcon name="focus" :size="13" />
            <span>退出专注</span>
          </button>
          <span class="app-layout__user">{{ session.displayName }}</span>
          <ElButton class="desktop-logout" size="small" :loading="loggingOut" @click="handleLogout">退出</ElButton>
        </div>
      </header>
      <main id="study-main" class="app-layout__main">
        <OfflineNotice />
        <div class="app-layout__workspace" :class="{ 'app-layout__workspace--with-stage': showStage && !focusMode }">
          <div class="app-layout__content">
            <RouterView v-slot="{ Component }">
              <div :key="route.path" class="app-layout__page-reveal">
                <component :is="Component" v-on="isToday ? { contentReady: onTodayReady } : {}" />
              </div>
            </RouterView>
          </div>
          <CharacterStage v-if="stageMounted" v-show="!focusMode" :active="stageAllowed" :page-title="pageTitle" :refresh-key="route.path" />
        </div>
      </main>
    </div>
    <nav class="mobile-navigation" aria-label="手机主导航">
      <RouterLink v-for="item in primaryItems" :key="item.path" :to="item.path" :class="{ 'is-active': isActive(item.path) }" :aria-current="isActive(item.path) ? 'page' : undefined"><AppIcon :name="item.icon" :size="22" /><span>{{ item.label }}</span></RouterLink>
      <button type="button" :class="{ 'is-active': moreActive || moreOpen }" :aria-expanded="moreOpen" :aria-controls="moreOpen ? 'mobile-more-menu' : undefined" @click="moreOpen = !moreOpen"><AppIcon name="more" :size="22" /><span>更多</span></button>
    </nav>
    <ElDrawer v-model="moreOpen" title="更多" direction="btt" size="auto" class="mobile-more-drawer">
      <nav id="mobile-more-menu" class="more-menu" aria-label="更多页面"><RouterLink v-for="item in moreItems" :key="item.path" :to="item.path" :class="{ 'is-active': isActive(item.path) }" :aria-current="isActive(item.path) ? 'page' : undefined"><AppIcon :name="item.icon" :size="22" /><span>{{ item.label }}</span></RouterLink></nav>
      <div class="more-sound">
        <span>纸墨与青铜微音效</span>
        <button type="button" class="sound-toggle" :class="{ 'is-active': soundEnabled }" :aria-pressed="soundEnabled" @click="toggleSound">
          <AppIcon :name="soundEnabled ? 'soundOn' : 'soundOff'" :size="14" />
          <span>{{ soundEnabled ? '已开启' : '已静音' }}</span>
        </button>
      </div>
      <div class="more-session"><div><strong>{{ session.displayName }}</strong><p>{{ online ? '在线' : '离线只读' }} · 最后同步：{{ lastSyncText }}</p></div><ElButton :loading="loggingOut" @click="handleLogout"><AppIcon name="logout" :size="16" />退出</ElButton></div>
    </ElDrawer>
    <QuestBannerToast />
  </div>
</template>
<style scoped src="@/styles/layout.css"></style>
