/**
 * 离线快照的唯一访问入口。
 *
 * 其它任何模块（视图、store、组件）都必须通过这个 store 读写本地缓存，
 * 不允许直接 import src/offline/snapshot.ts，以免缓存范围失控。
 */
import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import { todayIso } from '@/composables/useFormat'

import type { WeekPlanResponse } from '../features/plan/types'
import type { ProgressOverview } from '../features/progress/types'
import type { TodayResponse } from '../features/today/types'
import { blockSnapshot, clearAll, readSnapshot, saveSnapshot, SNAPSHOT_GUARD_KEY, snapshotAccessible, snapshotGuard } from './snapshot'
import type { OfflineSnapshotMeta, SaveSnapshotInput } from './types'

export { snapshotGuard as snapshotGeneration } from './snapshot'

export const useOfflineSnapshotStore = defineStore('offlineSnapshot', () => {
  // 快照整体替换而不是细粒度修改，用 shallowRef 避免对大对象做深层响应式代理。
  const meta = shallowRef<OfflineSnapshotMeta | null>(null)
  const today = shallowRef<TodayResponse | null>(null)
  const week = shallowRef<WeekPlanResponse | null>(null)
  const progress = shallowRef<ProgressOverview | null>(null)
  const loading = shallowRef(false)

  let loaded = false
  let guard = snapshotGuard()
  let expectedUser: string | null = null
  const externalClearCount = shallowRef(0)
  let operations = Promise.resolve()

  function enqueue(operation: () => Promise<void>): Promise<void> {
    const result = operations.then(operation)
    operations = result.catch(() => {})
    return result
  }

  function discardMemory(): void {
    meta.value = today.value = week.value = progress.value = null
    loaded = false
  }

  function onStorageChange(event: StorageEvent) {
    if ((event.key === SNAPSHOT_GUARD_KEY || event.key === null) && guard !== snapshotGuard()) {
      discardMemory()
      externalClearCount.value++
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorageChange)
    onScopeDispose(() => window.removeEventListener('storage', onStorageChange))
  }

  const hasSnapshot = computed(() => meta.value !== null)
  const syncedAt = computed(() => meta.value?.syncedAt ?? null)
  const userName = computed(() => meta.value?.userName ?? null)
  const hasToday = computed(() => today.value !== null)
  const hasWeek = computed(() => week.value !== null)
  const hasProgress = computed(() => progress.value !== null)

  /** 读取本地快照；重复调用直接复用已读取的数据，force=true 时重新读取。 */
  async function load(force = false): Promise<void> {
    const requestedGuard = guard
    await enqueue(async () => {
      if (!snapshotAccessible(requestedGuard)) { discardMemory(); return }
      if (loaded && !force) return
      loading.value = true
      try {
        const snapshot = await readSnapshot(requestedGuard)
        if (!snapshotAccessible(requestedGuard)) return
        if (snapshot && expectedUser !== null && snapshot.meta.userName !== expectedUser) {
          await clearForAccount(expectedUser)
          return
        }
        meta.value = snapshot?.meta ?? null
        today.value = snapshot?.today ?? null
        week.value = snapshot?.week ?? null
        progress.value = snapshot?.progress ?? null
        loaded = true
      } finally {
        loading.value = false
      }
    })
  }

  /** 在线取到新数据后写入快照（只更新传入的切片）。 */
  async function save(input: SaveSnapshotInput): Promise<void> {
    const requestedGuard = guard
    await enqueue(async () => {
      if (!snapshotAccessible(requestedGuard) || (expectedUser !== null && input.userName !== expectedUser)) return
      const saved = await saveSnapshot(input, requestedGuard)
      if (!saved || !snapshotAccessible(requestedGuard)) return
      if (meta.value?.userName !== input.userName) discardMemory()
      meta.value = saved
      if (input.today === null || input.today?.date === todayIso()) today.value = input.today
      if (input.week !== undefined) week.value = input.week
      if (input.progress !== undefined) progress.value = input.progress
      loaded = true
    })
  }

  /** 退出登录必须调用：清理全部本地个人数据。 */
  async function clear(): Promise<void> {
    const clearingGuard = blockSnapshot()
    guard = clearingGuard
    expectedUser = null
    discardMemory()
    // 本标签页保持封锁，只有服务端重新确认身份后才允许写入。
    await enqueue(async () => { await clearAll(clearingGuard) })
  }

  /** 在队列中清理前一账号，再为已确认的账号开放快照。 */
  async function clearForAccount(name: string): Promise<void> {
    const clearingGuard = blockSnapshot()
    guard = clearingGuard
    discardMemory()
    const clearedGuard = await clearAll(clearingGuard)
    if (clearedGuard && guard === clearingGuard && expectedUser === name) guard = clearedGuard
  }

  async function prepareForUser(name: string): Promise<void> {
    if (guard !== snapshotGuard() || (meta.value && meta.value.userName !== name)) discardMemory()
    guard = snapshotGuard()
    expectedUser = name
    if (!snapshotAccessible(guard)) {
      const requestedGuard = guard
      await enqueue(async () => {
        if (expectedUser === name && guard === requestedGuard && snapshotGuard() === guard) await clearForAccount(name)
      })
      return
    }
    await load()
  }

  return {
    meta,
    today,
    week,
    progress,
    loading,
    hasSnapshot,
    hasToday,
    hasWeek,
    hasProgress,
    syncedAt,
    userName,
    load,
    save,
    clear,
    prepareForUser,
    externalClearCount
  }
})
