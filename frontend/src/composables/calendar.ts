/** 计划与复习使用相同的年月日和周一起点。用 UTC 运算避免跨设备时区和夏令时偏移。 */
export type CalendarViewMode = 'overall' | 'month' | 'week' | 'day'

export const calendarModes: { key: CalendarViewMode; label: string }[] = [
  { key: 'overall', label: '整体' },
  { key: 'month', label: '月' },
  { key: 'week', label: '周' },
  { key: 'day', label: '日' }
]

const utcDate = (date: string) => new Date(`${date}T00:00:00Z`)

export function addDays(date: string, amount: number): string {
  const value = utcDate(date)
  value.setUTCDate(value.getUTCDate() + amount)
  return value.toISOString().slice(0, 10)
}

export function weekStart(date: string): string {
  return addDays(date, -(utcDate(date).getUTCDay() + 6) % 7)
}

export function weekDates(date: string): string[] {
  const start = weekStart(date)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function moveMonth(date: string, amount: number): string {
  const value = utcDate(date.slice(0, 7) + '-01')
  value.setUTCMonth(value.getUTCMonth() + amount)
  return value.toISOString().slice(0, 10)
}

export function monthDates(date: string): string[] {
  const first = date.slice(0, 7) + '-01'
  const start = weekStart(first)
  const last = addDays(moveMonth(first, 1), -1)
  const days = Math.round((utcDate(last).getTime() - utcDate(start).getTime()) / 86400000) + 1
  return Array.from({ length: Math.ceil(days / 7) * 7 }, (_, i) => addDays(start, i))
}

export function dateLabel(date: string): string {
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(utcDate(date))
}
