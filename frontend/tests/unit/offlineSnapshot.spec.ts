import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOfflineSnapshotStore } from '@/offline/useOfflineSnapshot'

import * as snapshots from '@/offline/snapshot'
import * as db from '@/offline/db'
import { clearAll, readSnapshot, saveSnapshot } from '@/offline/snapshot'
import { learningRecordFixture } from '../fixtures/learning'
import { weekFixture } from '../fixtures/plan'
import { progressFixture } from '../fixtures/progress'
import { todayFixture } from '../fixtures/today'

/**
 * 离线快照测试。
 *
 * jsdom 没有 IndexedDB，src/offline/db.ts 会自动退回到内存实现，
 * 因此这里验证的是快照模块本身的读写、合并与清理语义。
 */
describe('离线快照', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2025-03-10T12:00:00+08:00'))
    setActivePinia(createPinia())
    await clearAll()
  })

  afterEach(() => vi.useRealTimers())

  it('浏览历史或未来日期不会覆盖今日快照（包括内存状态）', async () => {
    const store = useOfflineSnapshotStore()
    await store.save({ userName: 'kaoyan', today: todayFixture })
    for (const date of ['2025-03-09', '2025-03-11']) {
      await store.save({ userName: 'kaoyan', today: { ...todayFixture, date, plannedTasks: [] } })
      expect(store.today?.date).toBe('2025-03-10')
      expect((await readSnapshot())?.today?.plannedTasks).toHaveLength(2)
    }
  })

  it('早上9点后不把旧快照当成今天，但保留其他切片', async () => {
    await saveSnapshot({ userName: 'kaoyan', today: todayFixture, week: weekFixture })
    vi.setSystemTime(new Date('2025-03-11T06:00:00+08:00'))
    expect((await readSnapshot())?.today).toEqual(todayFixture)
    vi.setSystemTime(new Date('2025-03-11T09:00:00+08:00'))
    expect((await readSnapshot())?.today).toBeNull()
    expect((await readSnapshot())?.week).toEqual(weekFixture)
    const store = useOfflineSnapshotStore()
    await store.load()
    expect(store.today).toBeNull()
  })

  it('没有缓存时返回 null', async () => {
    expect(await readSnapshot()).toBeNull()
  })

  it('写入后记录用户名与同步时间，只包含本次写入的切片', async () => {
    const meta = await saveSnapshot({ userName: 'kaoyan', today: todayFixture })
    expect(meta?.userName).toBe('kaoyan')
    expect(Number.isNaN(Date.parse(meta?.syncedAt ?? ''))).toBe(false)

    const snapshot = await readSnapshot()
    expect(snapshot).not.toBeNull()
    expect(snapshot?.meta.userName).toBe('kaoyan')
    expect(snapshot?.today?.plannedTasks?.[0]?.taskId).toBe(11)
    expect(snapshot?.week).toBeNull()
    expect(snapshot?.progress).toBeNull()
  })

  it('后续写入只覆盖对应切片，不影响已有切片', async () => {
    await saveSnapshot({ userName: 'kaoyan', today: todayFixture })
    await saveSnapshot({ userName: 'kaoyan', week: weekFixture, progress: progressFixture })

    const snapshot = await readSnapshot()
    expect(snapshot?.today?.plannedTasks?.length).toBe(2)
    expect(snapshot?.week?.weekStartDate).toBe('2025-03-10')
    expect(snapshot?.progress?.items?.length).toBe(2)
  })

  it('快照内容与接口结构一致（记录带单位，不同单位不合并）', async () => {
    await saveSnapshot({ userName: 'kaoyan', today: todayFixture })
    const snapshot = await readSnapshot()
    const records = snapshot?.today?.records ?? []
    // 记录保留自己的单位，不跨单位合并成一条数字
    expect(records.map((item) => item.unitName)).toEqual(['讲'])
    expect(records[0]?.durationMinutes).toBe(90)
    // 学习时长单独保存，不与完成量相加
    expect(snapshot?.today?.studyMinutes).toBe(95)
  })

  it('只缓存三个规定切片，不保存其它个人数据', async () => {
    // learningRecordFixture 只是一个普通对象；快照模块不提供任意 key 的写入能力。
    await saveSnapshot({ userName: 'kaoyan', today: todayFixture })
    const snapshot = await readSnapshot()
    expect(learningRecordFixture.version).toBe(2)
    expect(Object.keys(snapshot ?? {})).toEqual(['meta', 'today', 'week', 'progress'])
  })

  it('clearAll 清空全部本地数据（退出登录时调用）', async () => {
    await saveSnapshot({ userName: 'kaoyan', today: todayFixture, week: weekFixture, progress: progressFixture })
    await clearAll()
    expect(await readSnapshot()).toBeNull()
  })

  it('退出清理后在途保存不能写回个人数据', async () => {
    const store = useOfflineSnapshotStore()
    let finish!: () => void
    let started!: () => void
    const wait = new Promise<void>(resolve => { finish = resolve })
    const began = new Promise<void>(resolve => { started = resolve })
    const saveOriginal = snapshots.saveSnapshot
    const pending = vi.spyOn(snapshots, 'saveSnapshot').mockImplementationOnce(async (input, guard) => {
      started()
      await wait
      return saveOriginal(input, guard)
    })
    try {
      const saving = store.save({ userName: 'kaoyan', today: todayFixture })
      await began
      const clearing = store.clear()
      expect(store.hasSnapshot).toBe(false)
      finish()
      await Promise.all([saving, clearing])
      expect(store.hasSnapshot).toBe(false)
      expect(await readSnapshot()).toBeNull()
    } finally {
      pending.mockRestore()
    }
  })

  it('更换快照归属时只保留新账号的切片', async () => {
    await saveSnapshot({ userName: 'first', today: todayFixture, week: weekFixture })
    await saveSnapshot({ userName: 'second', progress: progressFixture })
    expect(await readSnapshot()).toMatchObject({
      meta: { userName: 'second' }, today: null, week: null, progress: progressFixture
    })
  })

  it('另一个标签页退出后，旧页面的内存、迟到保存及离线加载均失效', async () => {
    const store = useOfflineSnapshotStore()
    await store.save({ userName: 'first', today: todayFixture })
    await clearAll()
    window.dispatchEvent(new StorageEvent('storage', { key: snapshots.SNAPSHOT_GUARD_KEY }))
    expect(store.today).toBeNull()
    expect(store.externalClearCount).toBe(1)
    await store.save({ userName: 'first', week: weekFixture })
    await store.load(true)
    expect(store.hasSnapshot).toBe(false)
    expect(await readSnapshot()).toBeNull()
    await store.prepareForUser('second')
    await store.save({ userName: 'first', progress: progressFixture })
    await store.save({ userName: 'second', week: weekFixture })
    expect(await readSnapshot()).toMatchObject({ meta: { userName: 'second' }, progress: null, week: weekFixture })
  })

  it('清理失败后新页面仍无法读取旧缓存，重新确认身份后可重试清理', async () => {
    const store = useOfflineSnapshotStore()
    await store.save({ userName: 'first', week: weekFixture })
    vi.spyOn(db, 'kvClear').mockRejectedValueOnce(new Error('storage busy'))
    await expect(store.clear()).rejects.toThrow('storage busy')
    setActivePinia(createPinia())
    const reopened = useOfflineSnapshotStore()
    await reopened.load()
    expect(reopened.hasSnapshot).toBe(false)
    await reopened.prepareForUser('second')
    await reopened.save({ userName: 'second', progress: progressFixture })
    expect(await readSnapshot()).toMatchObject({ meta: { userName: 'second' }, week: null })
  })

  it('清除请求执行后事务仍可能中止，退出清理必须等待最终提交', async () => {
    const store = useOfflineSnapshotStore()
    await store.save({ userName: 'first', week: weekFixture })
    const count = { onsuccess: () => {} }
    const clear = vi.fn()
    const transaction = { objectStore: () => ({ count: () => count, clear }), onabort: () => {}, error: new Error('commit aborted') }
    const database = { transaction: () => transaction, close: vi.fn() }
    const open = { onsuccess: () => {}, result: database }
    vi.stubGlobal('indexedDB', { open: () => { queueMicrotask(() => open.onsuccess()); return open } })
    try {
      const clearing = store.clear()
      await vi.waitFor(() => { count.onsuccess(); expect(clear).toHaveBeenCalled() })
      expect(store.hasSnapshot).toBe(false)
      transaction.onabort()
      await expect(clearing).rejects.toThrow('commit aborted')
      expect(database.close).toHaveBeenCalledOnce()
      expect(await readSnapshot()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
