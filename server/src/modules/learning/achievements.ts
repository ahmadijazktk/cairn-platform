/**
 * The achievement catalogue. Each one marks a real step, is earned only from
 * the learner's own recorded activity, and is dated by the learning that
 * earned it. A short list on purpose: no badges for opening pages.
 */
export interface AchievementFacts {
  /** First local day each kind of activity happened, if ever. */
  firstOf: Partial<Record<'topic' | 'lesson' | 'quiz' | 'task' | 'session' | 'practice' | 'milestone' | 'course' | 'project' | 'submission', string>>
  /** The local day of the Nth learning activity (1-based), if reached. */
  nthActivity: (n: number) => string | null
  /** The day each streak length was first reached. */
  streakReached: Map<number, string>
  /** Mondays of weeks whose goal was met, oldest first. */
  goalWeeks: string[]
}

export interface AchievementDefinition {
  key: string
  title: string
  description: string
  earnedOn: (facts: AchievementFacts) => string | null
}

export const achievementCatalog: AchievementDefinition[] = [
  { key: 'first-topic', title: 'First roadmap topic', description: 'Completed your first topic on a career roadmap.', earnedOn: (f) => f.firstOf.topic ?? null },
  { key: 'first-quiz', title: 'First quiz', description: 'Finished and submitted your first quiz.', earnedOn: (f) => f.firstOf.quiz ?? null },
  { key: 'first-practice', title: 'First practice session', description: 'Finished a practice session with at least one answer submitted.', earnedOn: (f) => f.firstOf.practice ?? null },
  { key: 'first-milestone', title: 'First project milestone', description: 'Finished every task in a project milestone.', earnedOn: (f) => f.firstOf.milestone ?? null },
  { key: 'first-course', title: 'First course completed', description: 'Completed every lesson in a course.', earnedOn: (f) => f.firstOf.course ?? null },
  { key: 'first-submission', title: 'First project submitted', description: 'Submitted your work on a project.', earnedOn: (f) => f.firstOf.submission ?? null },
  { key: 'streak-3', title: '3-day streak', description: 'Learned on three days in a row.', earnedOn: (f) => f.streakReached.get(3) ?? null },
  { key: 'streak-7', title: '7-day streak', description: 'Learned every day for a week.', earnedOn: (f) => f.streakReached.get(7) ?? null },
  { key: 'streak-30', title: '30-day streak', description: 'Learned every day for thirty days.', earnedOn: (f) => f.streakReached.get(30) ?? null },
  { key: 'first-weekly-goal', title: 'First weekly goal', description: 'Met every target you set for a week.', earnedOn: (f) => f.goalWeeks[0] ?? null },
  { key: 'activities-10', title: '10 things learned', description: 'Completed ten learning activities.', earnedOn: (f) => f.nthActivity(10) },
  { key: 'activities-100', title: '100 things learned', description: 'Completed a hundred learning activities.', earnedOn: (f) => f.nthActivity(100) },
]

export const achievementByKey = new Map(achievementCatalog.map((a) => [a.key, a]))
