import type { Subject } from '@/types/domain'

export const academicSubjects: readonly string[] = ['微机原理', '数据库', '数据挖掘', '计算机网络']

export function isAcademicSubject(subject: Subject): boolean {
  return subject.category === '期末课程' && academicSubjects.includes(subject.name)
}
