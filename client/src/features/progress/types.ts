/** Shapes returned by the API (server/src/modules/learning/tracking.service.ts). */

export type ActivityKind = 'topic' | 'lesson' | 'quiz' | 'task' | 'session' | 'practice' | 'milestone' | 'course' | 'project' | 'submission'

export interface WeeklyTargets {
  topics: number | null
  lessons: number | null
  quizzes: number | null
  milestones: number | null
}

export interface Goals {
  dailyMinutes: number | null
  weeklyMinutes: number | null
  daysPerWeek: number | null
  weekly: WeeklyTargets
  paused: boolean
}

export type GoalsInput = Partial<Omit<Goals, 'weekly'>> & { weekly?: Partial<WeeklyTargets> }

export interface GoalTarget {
  id: 'minutes' | 'days' | 'topics' | 'lessons' | 'quizzes' | 'milestones'
  label: string
  current: number
  target: number
  met: boolean
}

export interface WeekProgress {
  weekStart: string
  weekEnd: string
  days: Array<{ date: string; minutes: number; activities: number }>
  minutes: number
  activeDays: number
  activities: number
  counts: { topics: number; lessons: number; quizzes: number; tasks: number; sessions: number; milestones: number }
  goal: { targets: GoalTarget[]; met: boolean }
  today: { minutes: number; activities: number; target: number | null; met: boolean }
}

export interface Streak {
  current: number
  longest: number
  lastActiveDate: string | null
  activeToday: boolean
}

export interface Activity {
  id: string
  kind: ActivityKind
  label: string
  date: string
  minutes: number | null
  link: string | null
  countsForStreak: boolean
}

export interface EarnedAchievement {
  key: string
  title: string
  description: string
  date: string
}

export interface Achievements {
  earned: EarnedAchievement[]
  remaining: Array<{ key: string; title: string; description: string }>
}

export interface NextReminder {
  date: string
  time: string
  timezone: string
}

export interface LearningOverview {
  timezone: string
  timezoneSet: boolean
  today: string
  goals: Goals
  week: WeekProgress
  streak: Streak
  totals: { activities: number; minutes: number; activeDays: number }
  goalWeeks: number
  recent: Activity[]
  achievements: Achievements
  nextReminder: NextReminder | null
}

export interface ActivityPage {
  activities: Activity[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

/** The compact summary on the dashboard. */
export interface AccountabilitySummary {
  today: string
  goals: Goals
  streak: Streak
  week: Pick<WeekProgress, 'activeDays' | 'activities' | 'minutes' | 'goal' | 'today'>
  achievements: Array<{ key: string; title: string; date: string }>
  nextReminder: NextReminder | null
  partners: { active: number; incoming: number }
}
