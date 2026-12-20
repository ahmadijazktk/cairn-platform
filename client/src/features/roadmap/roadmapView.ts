import { type StartingLevel, weeklyPaces } from '@/features/careers/taxonomy'
import type { Roadmap, RoadmapProgress } from '@/features/careers/types'

export type TopicState = 'completed' | 'current' | 'upcoming'

export function topicState(key: string, completed: ReadonlySet<string>, progress: RoadmapProgress): TopicState {
  if (completed.has(key)) return 'completed'
  if (progress.resume?.topicKey === key) return 'current'
  return 'upcoming'
}

/**
 * Which stages start open. Beginners see the stage they are on; learners with
 * some knowledge also see the foundations to review; intermediate learners see
 * only where they are, and hide what they have completed.
 */
export function defaultOpenStages(roadmap: Roadmap, progress: RoadmapProgress): Set<string> {
  const open = new Set<string>()
  const current = progress.currentStageKey ?? roadmap.stages[0]?.key
  if (current) open.add(current)
  if (progress.preferences.startingLevel === 'some-knowledge') {
    for (const stage of roadmap.stages) {
      const status = progress.stages.find((item) => item.key === stage.key)?.status
      if (stage.level === 'foundation' && status !== 'completed') open.add(stage.key)
    }
  }
  return open
}

export const hidesCompletedByDefault = (level: StartingLevel | null) => level === 'intermediate'

export const levelGuidance: Record<StartingLevel, { title: string; body: string }> = {
  beginner: {
    title: 'Starting from the beginning',
    body: 'Work through the stages in order. Each topic lists what it builds on, so you always know you are ready for it.',
  },
  'some-knowledge': {
    title: 'Skip what you already know',
    body: 'The foundation stages are open for a quick review. Mark anything you already understand as complete, and your next step moves to your first real gap.',
  },
  intermediate: {
    title: 'Focus on your gaps',
    body: 'Mark the topics you already know as complete. Completed topics are hidden so you can concentrate on what is left; switch to “All topics” to see everything.',
  },
}

export function formatHours(hours: number) {
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
}

/** An honest study-time estimate: it describes hours of study, never a job-ready date. */
export function scheduleText(progress: RoadmapProgress) {
  const { schedule, overall } = progress
  if (!schedule) return null
  const pace = weeklyPaces.find((item) => item.value === schedule.weeklyPace)?.label ?? ''
  const range =
    schedule.weeksMin === schedule.weeksMax ? `about ${schedule.weeksMin}` : `about ${schedule.weeksMin}–${schedule.weeksMax}`
  return `${range} weeks for the remaining ${formatHours(overall.remainingHours)} at ${pace.toLowerCase()}`
}

/** The DOM id of a topic row, for deep links and "Builds on" jumps. */
export const topicElementId = (key: string) => `topic-${key}`
