import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { defineComponent, onMounted } from 'vue'
import ElementPlus, { ElMessage } from 'element-plus'
import AppLayout from '@/layouts/AppLayout.vue'

const mocks = vi.hoisted(() => ({ logout: vi.fn(), load: vi.fn(), online: { value: true } }))
vi.mock('@/stores/session', () => ({ useSessionStore: () => ({ displayName: '演示账号', logout: mocks.logout }) }))
vi.mock('@/stores/catalog', () => ({ useCatalogStore: () => ({ load: mocks.load }) }))
vi.mock('@/features/settings/api', () => ({ getStudySettings: async () => ({}) }))
vi.mock('@/composables/useOnlineStatus', async () => {
  const { ref } = await import('vue')
  mocks.online = ref(true)
  return { useOnlineStatus: () => ({ online: mocks.online }) }
})
vi.mock('@/offline/useOfflineSnapshot', () => ({ useOfflineSnapshotStore: () => ({ syncedAt: '2026-10-18T08:00:00Z' }) }))
vi.mock('@/components/OfflineNotice.vue', () => ({ default: { template: '<div />' } }))

async function page(path = '/', initialToday?: Promise<void>) {
  const placeholder = { template: '<div>页面内容</div>' }
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', component: AppLayout, children: [
      {
        path: '', name: 'today', component: defineComponent({
          ...placeholder, emits: ['contentReady'],
          setup(_props, { emit }) {
            onMounted(async () => {
              await initialToday
              emit('contentReady')
            })
          }
        })
      },
      ...['plan', 'learning', 'progress', 'review', 'memo', 'targets', 'settings'].map(path => ({ path, name: path, component: placeholder })),
      { path: 'progress/:direction', name: 'direction', component: placeholder }
    ] },
    { path: '/login', name: 'login', component: placeholder }
  ] })
  await router.push(path)
  const wrapper = mount(RouterView, { global: { plugins: [router, ElementPlus], stubs: {
    CharacterStage: { props: ['pageTitle', 'refreshKey'], template: '<aside data-testid="shared-stage" :data-page="refreshKey" />' },
    ElDrawer: { props: ['modelValue'], template: '<section v-if="modelValue"><slot /></section>' }
  } } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return { wrapper, router }
}
beforeEach(() => { vi.clearAllMocks(); mocks.online.value = true; mocks.logout.mockResolvedValue({ serverCleared: true, snapshotCleared: true }) })

describe('响应式导航', () => {
  it('宽屏所有业务页共用唯一立绘区，路由变化传入新的随机刷新标识', async () => {
    const original = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ ...original(query), matches: query === '(min-width: 1440px)' }))
    const { wrapper, router } = await page()
    for (const path of ['/', '/plan', '/learning', '/progress', '/progress/CS408', '/review', '/memo', '/targets', '/settings']) {
      await router.push(path)
      await vi.dynamicImportSettled()
      await flushPromises()
      expect(wrapper.findAll('[data-testid="shared-stage"]')).toHaveLength(1)
      expect(wrapper.get('[data-testid="shared-stage"]').attributes('data-page')).toBe(path)
    }
    wrapper.unmount()
  })
  it('窄屏不挂载立绘播放器', async () => {
    const { wrapper } = await page()
    expect(wrapper.find('[data-testid="shared-stage"]').exists()).toBe(false)
    wrapper.unmount()
  })
  it('今日首屏先显示业务区，待结果就绪后再挂载宽屏立绘', async () => {
    const original = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ ...original(query), matches: query === '(min-width: 1440px)' }))
    let settle!: () => void
    const loading = new Promise<void>(resolve => { settle = resolve })
    const { wrapper } = await page('/', loading)
    expect(wrapper.get('.app-layout__content').text()).toContain('页面内容')
    expect(wrapper.find('[data-testid="shared-stage"]').exists()).toBe(false)
    settle()
    await flushPromises()
    await vi.dynamicImportSettled()
    expect(wrapper.find('[data-testid="shared-stage"]').exists()).toBe(true)
    wrapper.unmount()
  })
  it('课程详情仍选中进度，手机保留四个常用入口及全部更多页面', async () => {
    const { wrapper } = await page('/progress/CS408')
    const nav = wrapper.get('[aria-label="手机主导航"]')
    expect(nav.findAll('a').map(a => a.text())).toEqual(['今日', '计划', '记录', '进度'])
    expect(nav.get('a[href="/progress"]').attributes('aria-current')).toBe('page')
    await nav.get('button').trigger('click')
    expect(wrapper.get('[aria-label="更多页面"]').findAll('a').map(a => a.text())).toEqual(['复习', '备忘录', '目标', '设置'])
    wrapper.unmount()
  })
  it('从更多进入页面后关闭菜单，更多保持当前页高亮', async () => {
    const { wrapper, router } = await page()
    await wrapper.get('.mobile-navigation button').trigger('click')
    await wrapper.get('.more-menu a[href="/settings"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/settings')
    expect(wrapper.find('.more-menu').exists()).toBe(false)
    expect(wrapper.get('.mobile-navigation button').classes()).toContain('is-active')
    expect(wrapper.get('.mobile-navigation button').attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })
  it('离线时手机更多中仍能查看同步时间并通过原会话服务退出', async () => {
    mocks.online.value = false
    const { wrapper, router } = await page()
    await wrapper.get('.mobile-navigation button').trigger('click')
    expect(wrapper.get('.more-session').text()).toContain('离线只读')
    expect(wrapper.get('.more-session').text()).toContain('最后同步')
    await wrapper.get('.more-session button').trigger('click')
    await flushPromises()
    expect(mocks.logout).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.name).toBe('login')
    wrapper.unmount()
  })
  it('服务端退出成功但本地删除失败时，提示实际失败并回到登录页', async () => {
    mocks.logout.mockResolvedValue({ serverCleared: true, snapshotCleared: false })
    const warning = vi.spyOn(ElMessage, 'warning')
    const { wrapper, router } = await page()
    await wrapper.get('.desktop-logout').trigger('click')
    await flushPromises()
    expect(warning).toHaveBeenCalledWith('本地离线缓存清理失败')
    expect(router.currentRoute.value.name).toBe('login')
    wrapper.unmount()
  })
  it('左侧底座可开启专注模式，开启后顶栏出现退出专注按钮并可恢复', async () => {
    const { wrapper } = await page()
    expect(wrapper.find('.sidebar-chrono').exists()).toBe(true)
    expect(wrapper.find('.desktop-focus-exit').exists()).toBe(false)

    await wrapper.get('button[aria-label="开启专注卷轴模式"]').trigger('click')
    expect(wrapper.get('.app-layout').classes()).toContain('app-layout--focus')
    expect(wrapper.find('.desktop-focus-exit').exists()).toBe(true)

    await wrapper.get('.desktop-focus-exit').trigger('click')
    expect(wrapper.get('.app-layout').classes()).not.toContain('app-layout--focus')
    expect(wrapper.find('.desktop-focus-exit').exists()).toBe(false)
    wrapper.unmount()
  })
})
