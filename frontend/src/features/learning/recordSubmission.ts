import type { LearningRecordFormModel, LearningRecordFormSubmission } from './types'

/** 同一表单的同一载荷重试使用原令牌。清空表单后，相同内容也可成为另一条新记录。 */
export function createRecordSubmission() {
  let previous: { signature: string; token: string } | null = null

  return {
    prepare(model: LearningRecordFormModel): LearningRecordFormSubmission {
      const signature = JSON.stringify(model)
      if (previous?.signature !== signature) {
        const token = globalThis.crypto?.randomUUID?.() ?? `token-${Date.now()}-${Math.random().toString(16).slice(2)}`
        previous = { signature, token }
      }
      return { model, clientToken: previous.token }
    },
    reset(): void {
      previous = null
    }
  }
}
