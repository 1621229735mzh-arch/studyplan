import { readonly, ref } from 'vue'

export type QuestToastTone = 'complete' | 'progress' | 'info'

export interface QuestToastItem {
  id: number
  eyebrow: string
  title: string
  subtitle?: string
  tone: QuestToastTone
  duration: number
}

const currentToast = ref<QuestToastItem | null>(null)
let nextId = 1
let dismissTimer: ReturnType<typeof setTimeout> | undefined

export function dismissQuestToast(): void {
  clearTimeout(dismissTimer)
  dismissTimer = undefined
  currentToast.value = null
}

export function showQuestToast(options: {
  eyebrow: string
  title: string
  subtitle?: string
  tone?: QuestToastTone
  duration?: number
}): void {
  clearTimeout(dismissTimer)
  const duration = options.duration ?? 3200
  const id = nextId++
  currentToast.value = {
    id,
    eyebrow: options.eyebrow,
    title: options.title,
    subtitle: options.subtitle,
    tone: options.tone ?? 'complete',
    duration
  }
  dismissTimer = setTimeout(() => {
    if (currentToast.value?.id === id) {
      currentToast.value = null
    }
  }, duration)
}

export function useQuestToast() {
  return {
    toast: readonly(currentToast),
    showQuestToast,
    dismissQuestToast
  }
}
