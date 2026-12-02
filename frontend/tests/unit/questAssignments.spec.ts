import { describe, expect, it } from 'vitest'
import { questBoard } from '@/features/today/quests'
import type { TodayChecklistTask, TodaySubjectSection } from '@/features/today/types'

const base: TodayChecklistTask = { kind: 'LEARNING', id: 1, title: '课程', completionPercent: 0, estimatedMinutes: null, remainingMinutes: null, revision: 'r', version: null, actionable: true }
describe('任务真实归属', () => {
  it('同科目的新主线、旧教材、旧复习和每日练习分别进入所属面板且不重复', () => {
    const tasks: TodayChecklistTask[] = [
      { ...base, id: 1, quest: 'MAIN', title: '期末复习' },
      { ...base, id: 2, quest: 'SIDE', continuation: { streamId: 1, title: '旧教材', position: 1, referenceDate: '2026-12-01', carried: true } },
      { ...base, id: 3, kind: 'REVIEW', quest: 'SIDE' },
      { ...base, id: 4, quest: 'DAILY', activity: { mode: 'COUNT_STUDY', description: null, flexibleMinutes: 0 } },
      { ...base, id: 5, quest: 'MAIN', activity: { mode: 'CHECK_ONLY', description: null, flexibleMinutes: 0 } }
    ]
    const sections: TodaySubjectSection[] = [{ name: '相同科目', actualMinutes: 0, remainingMinutes: 0, missingEstimates: 0, missingDurations: 0, tasks }]
    const board = questBoard(sections, '2026-12-02')
    expect(board.map(q => q.sections.flatMap(s => s.tasks.map(t => t.id)))).toEqual([[1, 5], [4], [2, 3]])
    expect(board.flatMap(q => q.sections.flatMap(s => s.tasks))).toHaveLength(5)
    expect(sections[0].tasks).toHaveLength(5)
  })
  it('兼容尚无归属字段的旧快照，未知科目不会被猜成支线', () => {
    const board = questBoard([{ name: '未分类', actualMinutes: 0, remainingMinutes: 0, missingEstimates: 0, missingDurations: 0,
      tasks: [base, { ...base, id: 2, activity: { mode: 'COUNT_REVIEW', description: null, flexibleMinutes: 0 } }] }], '2026-12-02')
    expect(board[0].sections[0].tasks.map(t => t.id)).toEqual([1])
    expect(board[1].sections[0].tasks.map(t => t.id)).toEqual([2])
    expect(board[2].sections).toEqual([])
  })
})
