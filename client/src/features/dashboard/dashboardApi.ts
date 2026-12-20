import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/authContext'
import type { User } from '@/features/auth/types'
import type { CareerSummary, RoadmapSummary } from '@/features/careers/types'
import type { Enrollment } from '@/features/courses/types'
import type { DiscoverySummary } from '@/features/discovery/types'
import type { ProjectDashboard } from '@/features/projects/types'
import type { QuizDashboard } from '@/features/quizzes/types'
import type { SavedResource } from '@/features/resources/types'
import { api, ApiError } from '@/lib/api'
import { localToday, toIsoDate } from '@/lib/dates'

import type { AppNotification } from '@/features/notifications/notificationsApi'
import type { AccountabilitySummary, Goals } from '@/features/progress/types'

/** Shapes returned by the API (server/src/modules/learning/learning.service.ts). */
export type LearningGoals = Goals

export interface StudySession {
  id: string
  date: string
  minutes: number
  topic: string
  careerPath: string | null
  createdAt: string | null
}

export interface Milestone {
  id: string
  label: string
  date: string
}

export interface LearningSummary {
  today: string
  goals: LearningGoals
  todayMinutes: number
  week: Array<{ date: string; minutes: number }>
  weekMinutes: number
  totals: { minutes: number; sessions: number; activeDays: number }
  recentSessions: StudySession[]
  milestones: Milestone[]
}

export interface DashboardData {
  user: User
  /** The primary career path, or null if none is chosen. */
  career: CareerSummary | null
  /** Real progress on the primary path's roadmap. */
  roadmap: RoadmapSummary | null
  learning: LearningSummary
  /** Enrolled courses, most recently active first (up to three). */
  courses: { count: number; recent: Enrollment[] }
  /** Saved resources, newest first (up to three). */
  saved: { count: number; recent: SavedResource[] }
  /** The learner's latest career discovery result, and any assessment in progress. */
  discovery: DiscoverySummary
  /** Quiz results from the learner's own submitted attempts. */
  quizzes: QuizDashboard
  /** The learner's own projects and suggestions from their career path. */
  projects: ProjectDashboard
  /** Streak, weekly goal, achievements, next reminder and partners, from completed learning. */
  accountability: AccountabilitySummary
  notifications: { unread: number; recent: AppNotification[] }
}

export interface NewSession {
  date: string
  minutes: number
  topic: string
}

export const dashboardApi = {
  load: (signal?: AbortSignal) =>
    api<DashboardData>(`/dashboard?today=${encodeURIComponent(localToday())}`, { signal }),
  logSession: (session: NewSession) =>
    api<{ session: StudySession }>('/learning/sessions', { method: 'POST', body: session }),
  deleteSession: (id: string) => api<void>(`/learning/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

type State =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: DashboardData; error: null }
  | { status: 'error'; data: DashboardData | null; error: string }

/**
 * Loads the dashboard and keeps the signed-in user in the auth state fresh.
 * `reload` refetches after a change (a logged session, new goals) without
 * hiding what is already on screen.
 */
export function useDashboard() {
  const { setUser } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading', data: null, error: null })

  const onLoaded = useCallback(
    (raw: DashboardData) => {
      // The server dates sign-up in UTC; show it on the learner's own calendar day.
      const joined = toIsoDate(new Date(raw.user.createdAt))
      const milestones = raw.learning.milestones.map((m) => (m.id === 'joined' ? { ...m, date: joined } : m))
      const data = { ...raw, learning: { ...raw.learning, milestones } }
      setUser(data.user)
      setState({ status: 'ready', data, error: null })
    },
    [setUser],
  )

  const onFailed = useCallback((error: unknown) => {
    if (error instanceof DOMException && error.name === 'AbortError') return
    const message = error instanceof ApiError ? error.message : 'Your dashboard could not be loaded.'
    setState((current) => ({ status: 'error', data: current.data, error: message }))
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    dashboardApi.load(controller.signal).then(onLoaded, onFailed)
    return () => controller.abort()
  }, [onLoaded, onFailed])

  const reload = useCallback(() => dashboardApi.load().then(onLoaded, onFailed), [onLoaded, onFailed])
  const retry = useCallback(() => {
    setState({ status: 'loading', data: null, error: null })
    void reload()
  }, [reload])

  return { ...state, reload, retry }
}
