import { get, post, put } from '@/api/http'
import type { DailyPlanItemView } from '../types'
import type { ImportPreview, PlanWorkspace, QuickDayRequest } from '../workspace'

export interface WorkspaceDateRange {
  startDate: string
  endDate: string
}

export function getWorkspace(subjectId?: number, range?: WorkspaceDateRange): Promise<PlanWorkspace> {
  return get('/plan/workspace', { params: { subjectId, ...range } })
}
export function quickAddDay(date: string, payload: QuickDayRequest): Promise<DailyPlanItemView[]> {
  return post(`/plan/days/${date}/quick-items`, payload)
}
export function reorderDay(date: string, items: { id: number; version: number }[]): Promise<DailyPlanItemView[]> {
  return put(`/plan/days/${date}/order`, { items })
}
export function previewImport(document: string): Promise<ImportPreview> {
  return post('/plan/imports/preview', { document })
}
export function confirmImport(document: string, previewToken: string): Promise<ImportPreview> {
  return post('/plan/imports/confirm', { document, previewToken })
}
export interface QuestImportPreview {
  previewToken: string
  expiresAt: string
  plan: ImportPreview
  movedTasks: { id: number; title: string; version: number }[]
  movedReviews: { id: number; title: string; version: number }[]
}
export function previewQuestImport(document: string): Promise<QuestImportPreview> {
  return post('/plan/quest-imports/preview', { document })
}
export function confirmQuestImport(document: string, previewToken: string): Promise<ImportPreview> {
  return post('/plan/quest-imports/confirm', { document, previewToken })
}
