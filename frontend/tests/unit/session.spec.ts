import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { CurrentUserResponse } from '@/api/types'
import * as account from '@/features/account/api'
import * as db from '@/offline/db'
import { clearAll, readSnapshot, saveSnapshot } from '@/offline/snapshot'
import { useSessionStore } from '@/stores/session'
import { weekFixture } from '../fixtures/plan'

vi.mock('@/features/account/api', () => ({ fetchCurrentUser: vi.fn(), login: vi.fn(), logout: vi.fn() }))

beforeEach(async () => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  await clearAll()
})

describe('会话身份与本地清理', () => {
  it.each(['fetchMe', 'login'] as const)('退出后 %s 的迟到成功响应不能恢复身份', async method => {
    let resolve!: (user: CurrentUserResponse) => void
    const response = new Promise<CurrentUserResponse>(done => { resolve = done })
    const session = useSessionStore()
    vi.mocked(account.fetchCurrentUser).mockReturnValue(response)
    vi.mocked(account.login).mockReturnValue(response)
    const pending = method === 'fetchMe'
      ? session.fetchMe()
      : session.login({ username: 'first', password: 'test' })
    await session.logout()
    resolve({ authenticated: true, username: 'first' })
    await pending
    expect(session.isAuthenticated).toBe(false)
    expect(session.username).toBeNull()
    expect(session.resolved).toBe(true)
  })

  it('同一页面并发确认身份只发一次请求', async () => {
    const session = useSessionStore()
    vi.mocked(account.fetchCurrentUser).mockResolvedValue({ authenticated: true, username: 'first' })
    await Promise.all([session.fetchMe(), session.fetchMe()])
    expect(account.fetchCurrentUser).toHaveBeenCalledOnce()
    expect(session.username).toBe('first')
  })

  it('服务端和本地清理独立报告，清理失败仍封锁快照', async () => {
    await saveSnapshot({ userName: 'first', week: weekFixture })
    vi.spyOn(db, 'kvClear').mockRejectedValueOnce(new Error('commit aborted'))
    const session = useSessionStore()
    expect(await session.logout()).toEqual({ serverCleared: true, snapshotCleared: false })
    expect(session.isAuthenticated).toBe(false)
    expect(await readSnapshot()).toBeNull()
  })
})
