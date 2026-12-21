import { api } from '@/lib/api'
import type { ActivityPage, Goals, GoalsInput, LearningOverview, Streak } from './types'

export const progressApi = {
  overview: (signal?: AbortSignal) => api<LearningOverview>('/learning/overview', { signal }),
  activities: (page: number, signal?: AbortSignal) => api<ActivityPage>(`/learning/activities?page=${page}`, { signal }),
  saveGoals: (goals: GoalsInput) => api<{ goals: Goals }>('/learning/goals', { method: 'PUT', body: goals }),
  setTimezone: (timezone: string) => api<{ timezone: string }>('/learning/timezone', { method: 'PUT', body: { timezone } }),
}

/** The browser's IANA time zone, e.g. "Asia/Karachi". */
export function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null
  } catch {
    return null
  }
}

export const activityLabels: Record<string, string> = {
  topic: 'Roadmap topic',
  lesson: 'Lesson',
  quiz: 'Quiz',
  task: 'Project task',
  session: 'Study session',
  practice: 'Practice session',
  milestone: 'Project milestone',
  course: 'Course completed',
  project: 'Project completed',
  submission: 'Project submitted',
}

export const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const weekdayShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Honest, encouraging words for where the streak stands. Never guilt. */
export function streakMessage(streak: Streak) {
  if (streak.activeToday) return streak.current > 1 ? `You’ve learned today. That’s ${streak.current} days in a row.` : 'You’ve learned today. Come back tomorrow to make it two.'
  if (streak.current > 0) return `Complete anything today to keep your ${streak.current}-day run going.`
  if (streak.longest > 0) return `Your longest run is ${plural(streak.longest, 'day')}. Any day is a good day to start the next one.`
  return 'Complete a topic, lesson, quiz or project task, or log a study session, and your first day is on the board.'
}
