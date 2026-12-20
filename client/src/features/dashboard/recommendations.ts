import { Compass, GraduationCap, Library, type LucideIcon, Map as MapIcon, NotebookPen, Target, UserRoundPen } from 'lucide-react'
import { routes } from '@/config/site'
import { profileChecklist } from '@/features/profile/profileChecklist'
import type { DashboardData } from './dashboardApi'

export type StepAction = { kind: 'link'; to: string } | { kind: 'dialog'; dialog: 'log' | 'goals' }

export interface NextStep {
  id: string
  icon: LucideIcon
  title: string
  description: string
  action: StepAction
}

const MAX_STEPS = 4

/**
 * Suggestions built only from what we know about this learner, in priority
 * order. Nothing here points at a feature that does not exist yet.
 */
export function buildNextSteps({ user, learning, career: path, roadmap, courses }: DashboardData): NextStep[] {
  const steps: NextStep[] = []
  const hasGoals = learning.goals.dailyMinutes !== null || learning.goals.weeklyMinutes !== null

  if (!path) {
    steps.push({
      id: 'choose-path',
      icon: Compass,
      title: 'Choose a career direction',
      description: 'Compare 13 paths by what the work involves, difficulty and time to job-ready.',
      action: { kind: 'link', to: routes.paths },
    })
  }

  if (learning.totals.sessions === 0) {
    steps.push({
      id: 'first-session',
      icon: NotebookPen,
      title: 'Log your first study session',
      description: 'Record what you worked on and for how long. Your progress is built from these.',
      action: { kind: 'dialog', dialog: 'log' },
    })
  }

  if (!hasGoals) {
    steps.push({
      id: 'set-goals',
      icon: Target,
      title: 'Set a daily or weekly goal',
      description: 'A small, regular target is easier to keep than a big one.',
      action: { kind: 'dialog', dialog: 'goals' },
    })
  }

  if (path) {
    const resume = roadmap?.resume
    const started = (roadmap?.overall.completed ?? 0) > 0
    if (resume) {
      steps.push({
        id: 'continue-roadmap',
        icon: MapIcon,
        title: started ? `Continue: ${resume.title}` : `Start your roadmap: ${resume.title}`,
        description: started
          ? `${roadmap.overall.completed} of ${roadmap.overall.total} required topics done in ${path.title}.`
          : `The first of ${roadmap.overall.total} required topics in the ${path.title} roadmap.`,
        action: { kind: 'link', to: `${routes.roadmapFor(path.slug)}?topic=${encodeURIComponent(resume.topicKey)}` },
      })
    }
    const course = courses.recent.find((item) => item.progress.status !== 'completed')
    if (course) {
      steps.push({
        id: 'course',
        icon: GraduationCap,
        title: `Continue your course: ${course.course.title}`,
        description: `${course.progress.completed} of ${course.progress.total} lessons marked complete.`,
        action: { kind: 'link', to: routes.course(course.course.slug) },
      })
    } else {
      steps.push({
        id: 'resources',
        icon: Library,
        title: 'Pick a learning resource',
        description: `Docs, courses and practice for ${path.title}, linked to the topics in your roadmap.`,
        action: { kind: 'link', to: `${routes.resources}?path=${path.slug}` },
      })
    }
  }

  const missing = profileChecklist(user).filter((item) => !item.done)
  if (missing.length > 0) {
    steps.push({
      id: 'profile',
      icon: UserRoundPen,
      title: 'Update your developer profile',
      description: `${missing[0].label}. ${missing.length > 1 ? `${missing.length - 1} more to finish.` : 'Last one.'}`,
      action: { kind: 'link', to: `${routes.editProfile}#${missing[0].section}` },
    })
  }

  return steps.slice(0, MAX_STEPS)
}
