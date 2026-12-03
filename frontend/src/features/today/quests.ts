import type { TodayChecklistTask, TodaySubjectSection } from './types'

export interface QuestPriority {
  rank: number
  date: string
}

export function taskCardId(task: TodayChecklistTask): string {
  return `today-task-${task.kind.toLowerCase()}-${task.id}`
}

export function isDailyQuest(task: TodayChecklistTask): boolean {
  if (task.kind === 'REVIEW' || task.continuation) return false
  return !!task.sequence || ['COUNT_STUDY', 'COUNT_REVIEW', 'CHECK_ONLY'].includes(task.activity?.mode ?? '')
}

export function questBoard(sections: TodaySubjectSection[], date: string) {
  const select = (quest: 'MAIN' | 'DAILY' | 'SIDE') => sections
    .map(section => ({ ...section, tasks: section.tasks.filter(task => (task.quest ?? (isDailyQuest(task) ? 'DAILY' : 'MAIN')) === quest) }))
    .filter(section => section.tasks.length > 0)
  return [
    { id: 'main', title: '主线任务', english: 'MAIN QUEST', icon: 'targets',
      description: '把当前目标，推进到今天。', context: '当前主线 · 按计划执行',
      empty: '今天暂无主线安排，按自己的节奏前进。', sections: select('MAIN') },
    { id: 'daily', title: '每日任务', english: 'DAILY QUEST', icon: 'refresh',
      description: '持续练习，让每一次行动慢慢积累。', context: '日常练习 · 按需完成',
      empty: '今天暂无每日任务。', sections: select('DAILY') },
    { id: 'side', title: '支线任务', english: 'SIDE QUEST', icon: 'memo',
      description: '保留原有积累，按自己的节奏继续。', context: '支线目标 · 按需推进',
      empty: '今天暂无支线安排。', sections: select('SIDE') }
  ].map(quest => {
    const pending = quest.id === 'daily' ? [] : quest.sections.flatMap(section => section.tasks)
      .filter(task => task.actionable && task.completionPercent < 100 && !task.continuation?.optional && !task.automaticReview?.optional)
      .map(task => ({ id: taskCardId(task), date: task.continuation?.referenceDate ?? task.academicCarry?.referenceDate ?? task.automaticReview?.dueDate ?? date }))
      .sort((a, b) => a.date.localeCompare(b.date))

    return {
      ...quest,
      priorities: new Map<string, QuestPriority>(pending.map(({ id, date }, index) => [id, { rank: index + 1, date }])),
      suggestedTaskId: pending[0]?.id
    }
  })
}
