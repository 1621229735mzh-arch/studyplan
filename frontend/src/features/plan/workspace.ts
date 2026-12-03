export interface ScheduleEntry {
  /** 同日安排与本周离线快照保留任务的真实资料归属。 */
  bookTitle?: string | null
  activityMode?: string | null
  date: string; taskId: number; taskTitle: string; subjectId: number; unitId: number; unitName: string
  plannedAmount: number | null; completedAmount: number; source: string; estimatedMinutes?: number | null; sortOrder: number
}
export interface PlanAmount {
  subjectId: number; unitId: number; unitName: string; plannedAmount: number | null; completedAmount: number
}
export interface PlanMonth { month: string; scheduledDays: number; taskCount: number; amounts: PlanAmount[]; confirmationCount?: number }
export interface PlanOutline { periodType: 'MONTH' | 'WEEK'; startDate: string; title: string; description?: string }
export interface PlanWorkspace {
  revision: number; months: PlanMonth[]; entries: ScheduleEntry[]; outlines: PlanOutline[]
  imports: { planKey: string; title: string; startDate: string; endDate: string }[]
}
export interface ImportDocument {
  schemaVersion: number; planId: string; title: string; startDate: string; endDate: string
  goals: { key: string; subject: string; title: string; description?: string; startDate: string; endDate: string }[]
  months: { month: string; title: string; description?: string }[]
  weeks: { startDate: string; title: string; description?: string }[]
  tasks: { key: string; subject: string; unit: string; title: string; goalKey?: string; plannedAmount: number | null; activity?: {mode:'TIMED_STUDY'|'RECAP'|'CHECK_ONLY'|'CONTINUED_STUDY' | 'COUNT_STUDY' | 'COUNT_REVIEW'; description?:string|null; flexibleMinutes:number}; continuation?: {streamKey:string; title:string; position:number}; sequence?: { mode: 'COMPLETE_THEN_ADVANCE' | 'SELECT_BY_NUMBER'; items: { key: string; title: string; url: string }[] } }[]
  days: { date: string; items: { taskKey: string; amount: number | null; estimatedMinutes?: number | null }[] }[]
}
export interface ImportPreview {
  previewToken: string; revision: number; document: ImportDocument
  taskCount: number; dayCount: number; itemCount: number; warnings: string[]
}
export interface QuickDayRequest {
  existingTaskId?: number; subjectId?: number; unitId?: number; title?: string
  plannedAmount: number; estimatedMinutes?: number | null; clientToken: string
}

export function downloadText(name: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = name; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
