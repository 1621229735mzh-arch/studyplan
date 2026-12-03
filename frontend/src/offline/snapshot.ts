/**
 * 离线快照读写。
 *
 * 范围被刻意限制为：今日、本周、进度概览 + 同步元信息。
 * 不提供“任意 key 缓存”能力，避免退化成通用接口缓存。
 */
import { kvClear, kvRead, kvWrite } from './db'
import { todayIso } from '@/composables/useFormat'
import type {
  OfflineSnapshot,
  OfflineSnapshotData,
  OfflineSnapshotMeta,
  SaveSnapshotInput,
  SnapshotEnvelope
} from './types'

const META_KEY = 'meta'
const TODAY_KEY = 'today'
const WEEK_KEY = 'week'
const PROGRESS_KEY = 'progress'
const SNAPSHOT_KEYS = [META_KEY, TODAY_KEY, WEEK_KEY, PROGRESS_KEY]
export const SNAPSHOT_GUARD_KEY = 'kaoyan-study-offline:clear'
let localGuard: string | undefined

export function snapshotGuard(): string {
  if (localGuard !== undefined) return localGuard
  try { return localStorage.getItem(SNAPSHOT_GUARD_KEY) ?? '' }
  catch { return '' }
}

function writeGuard(value: string): void {
  try {
    localStorage.setItem(SNAPSHOT_GUARD_KEY, value)
    localGuard = undefined
  } catch {
    localGuard = value
  }
}

export function snapshotAccessible(guard: string): boolean {
  return !guard.startsWith('pending:') && guard === snapshotGuard()
}

/** Invalidate other tabs' saves as soon as a logout or account switch begins. */
export function blockSnapshot(): string {
  const guard = `pending:${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36)}`
  writeGuard(guard)
  return guard
}

/** 写入快照：只覆盖传入的切片，元信息同步更新为当前时间。 */
export async function saveSnapshot(input: SaveSnapshotInput, guard = snapshotGuard()): Promise<OfflineSnapshotMeta | null> {
  const syncedAt = new Date().toISOString()
  const meta: OfflineSnapshotMeta = { userName: input.userName, syncedAt }
  const values = new Map<string, unknown>([[META_KEY, meta]])
  if (input.today === null || input.today?.date === todayIso()) {
    values.set(TODAY_KEY, { syncedAt, data: input.today } satisfies SnapshotEnvelope<OfflineSnapshotData['today']>)
  }
  if (input.week !== undefined) {
    values.set(WEEK_KEY, { syncedAt, data: input.week } satisfies SnapshotEnvelope<OfflineSnapshotData['week']>)
  }
  if (input.progress !== undefined) {
    values.set(
      PROGRESS_KEY,
      { syncedAt, data: input.progress } satisfies SnapshotEnvelope<OfflineSnapshotData['progress']>
    )
  }
  const written = await kvWrite(values, META_KEY,
    owner => (owner as OfflineSnapshotMeta | undefined)?.userName === input.userName,
    () => snapshotAccessible(guard))
  return written ? meta : null
}

/** 读取全部快照；没有缓存过时返回 null。 */
export async function readSnapshot(guard = snapshotGuard()): Promise<OfflineSnapshot | null> {
  if (!snapshotAccessible(guard)) return null
  const values = await kvRead(SNAPSHOT_KEYS)
  const meta = values.get(META_KEY) as OfflineSnapshotMeta | undefined
  if (!meta || !snapshotAccessible(guard)) return null
  const today = values.get(TODAY_KEY) as SnapshotEnvelope<OfflineSnapshotData['today']> | undefined
  const week = values.get(WEEK_KEY) as SnapshotEnvelope<OfflineSnapshotData['week']> | undefined
  const progress = values.get(PROGRESS_KEY) as SnapshotEnvelope<OfflineSnapshotData['progress']> | undefined
  return {
    meta,
    today: today?.data?.date === todayIso() ? today.data : null,
    week: week?.data ?? null,
    progress: progress?.data ?? null
  }
}

/** 清空全部本地离线数据（退出登录、切换账号时调用）。 */
export async function clearAll(guard = blockSnapshot()): Promise<string | null> {
  await kvClear(() => snapshotGuard() === guard)
  if (snapshotGuard() !== guard) return null
  const clearedGuard = guard.replace('pending:', 'cleared:')
  writeGuard(clearedGuard)
  return clearedGuard
}
