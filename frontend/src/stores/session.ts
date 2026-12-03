/**
 * 会话状态：当前登录用户、登录/退出与身份确认。
 *
 * 关键约定：
 * - 退出登录必须清理本地离线快照（个人数据不留在浏览器）；
 * - 离线（连不上后端）时，如果本地快照记录过登录名，允许只读查看快照，
 *   但不会伪装成“已向后端确认登录”，界面会显示离线提示。
 */
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { invalidateSessionRequests, isOfflineError, toApiError } from '@/api/http'
import { fetchCurrentUser, login as loginRequest, logout as logoutRequest } from '@/features/account/api'
import { snapshotGeneration, useOfflineSnapshotStore } from '@/offline/useOfflineSnapshot'
import type { FieldViolation } from '@/types/api'
import type { CurrentUserResponse } from '@/api/types'

async function prepareOfflineAccount(username: string) {
  try { await useOfflineSnapshotStore().prepareForUser(username) }
  catch { console.warn('[session] 本地快照不可用，继续使用在线数据') }
}

export const useSessionStore = defineStore('session', () => {
  const username = ref<string | null>(null)
  const authenticated = ref(false)
  /** 是否已经向后端确认过身份（未确认时路由守卫会调用 fetchMe） */
  const resolved = ref(false)
  const loading = ref(false)
  /** 本地有快照但当前连不上后端时的离线只读会话 */
  const offlineSession = ref(false)
  const errorMessage = ref<string | null>(null)
  const errorFieldErrors = ref<FieldViolation[]>([])
  let identityRequest = 0
  let pendingIdentity: Promise<void> | null = null

  const isAuthenticated = computed(() => authenticated.value)
  const displayName = computed(() => username.value ?? '未登录')

  function clearError(): void {
    errorMessage.value = null
    errorFieldErrors.value = []
  }

  function applyAnonymous(): void {
    username.value = null
    authenticated.value = false
    offlineSession.value = false
  }

  /** 401 时由 http 层调用：立即按未登录处理。 */
  function markAnonymous(): void {
    invalidateSessionRequests()
    identityRequest++
    pendingIdentity = null
    applyAnonymous()
    loading.value = false
    resolved.value = true
  }

  function reset(): void {
    markAnonymous()
    resolved.value = false
    clearError()
  }

  /** 查询当前身份；resolved 之后默认不重复请求，force=true 时强制刷新。 */
  function fetchMe(force = false): Promise<void> {
    if (pendingIdentity) return pendingIdentity
    if (resolved.value && !force) return Promise.resolve()
    const request = ++identityRequest
    pendingIdentity = resolveIdentity(request).finally(() => {
      if (request === identityRequest) pendingIdentity = null
    })
    return pendingIdentity
  }

  async function acceptIdentity(current: CurrentUserResponse, request: number, generation: string): Promise<boolean> {
    if (request !== identityRequest) return false
    if (generation !== snapshotGeneration()) {
      applyAnonymous()
      return false
    }
    if (!current.authenticated || !current.username) {
      applyAnonymous()
      return false
    }
    await prepareOfflineAccount(current.username)
    if (request !== identityRequest) return false
    if (username.value !== null && username.value !== current.username) invalidateSessionRequests()
    username.value = current.username
    authenticated.value = true
    offlineSession.value = false
    return true
  }

  async function resolveIdentity(request: number): Promise<void> {
    loading.value = true
    const generation = snapshotGeneration()
    try {
      await acceptIdentity(await fetchCurrentUser(), request, generation)
    } catch (error) {
      if (request !== identityRequest) return
      if (isOfflineError(error)) {
        // 离线：允许用本地快照只读查看，用户名取自快照元信息。
        const offline = useOfflineSnapshotStore()
        try { await offline.load() }
        catch { if (request === identityRequest) applyAnonymous(); return }
        if (request !== identityRequest) return
        if (offline.meta !== null && offline.meta.userName) {
          username.value = offline.meta.userName
          authenticated.value = true
          offlineSession.value = true
        } else {
          applyAnonymous()
        }
      } else {
        applyAnonymous()
      }
    } finally {
      if (request === identityRequest) {
        resolved.value = true
        loading.value = false
      }
    }
  }

  /** 登录；失败时保留表单（表单状态在视图里）并返回 false。 */
  async function login(payload: { username: string; password: string }): Promise<boolean> {
    const request = ++identityRequest
    pendingIdentity = null
    invalidateSessionRequests()
    const generation = snapshotGeneration()
    loading.value = true
    clearError()
    try {
      return await acceptIdentity(await loginRequest(payload), request, generation)
    } catch (error) {
      if (request !== identityRequest) return false
      const apiError = toApiError(error)
      errorMessage.value = apiError.message
      errorFieldErrors.value = apiError.fieldErrors
      applyAnonymous()
      return false
    } finally {
      if (request === identityRequest) {
        loading.value = false
        resolved.value = true
      }
    }
  }

  /**
   * 退出登录。
   *
   * 即使退出接口失败（例如离线），也必须清理本地个人数据；
   * 服务端会话超时后同样会失效。
   */
  async function logout(): Promise<{ serverCleared: boolean; snapshotCleared: boolean }> {
    markAnonymous()
    clearError()
    const request = identityRequest
    loading.value = true
    try {
      const offline = useOfflineSnapshotStore()
      const [server, snapshot] = await Promise.allSettled([logoutRequest(), offline.clear()])
      return { serverCleared: server.status === 'fulfilled', snapshotCleared: snapshot.status === 'fulfilled' }
    } finally {
      if (request === identityRequest) loading.value = false
    }
  }

  return {
    username,
    authenticated,
    resolved,
    loading,
    offlineSession,
    errorMessage,
    errorFieldErrors,
    isAuthenticated,
    displayName,
    clearError,
    markAnonymous,
    reset,
    fetchMe,
    login,
    logout
  }
})
