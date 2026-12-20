import type { ProjectLevel, ProjectStatus, ProjectSummary } from './types'

export const levelLabels: Record<ProjectLevel, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

export const statusLabels: Record<ProjectStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  paused: 'Paused',
  completed: 'Completed',
  abandoned: 'Abandoned',
}

/** Text colour for a status: quiet for most, a clear signal for finished and active work. */
export const statusTone: Record<ProjectStatus, string> = {
  'not-started': 'text-ink-muted',
  'in-progress': 'text-lavender-ink',
  paused: 'text-ink-muted',
  completed: 'text-success',
  abandoned: 'text-ink-muted',
}

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

/** "About 12 hours" for the estimate; projects are estimates, never promises. */
export const formatHours = (hours: number) => `about ${plural(hours, 'hour')}`

export const projectMeta = (p: Pick<ProjectSummary, 'difficulty' | 'hours' | 'milestoneCount' | 'taskCount'>) => [
  levelLabels[p.difficulty],
  formatHours(p.hours),
  plural(p.milestoneCount, 'milestone'),
  plural(p.taskCount, 'task'),
]

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

/** "Tool: why it fits" → [tool, why]. */
export function splitStack(line: string): [string, string] {
  const at = line.indexOf(':')
  return at === -1 ? [line, ''] : [line.slice(0, at).trim(), line.slice(at + 1).trim()]
}

/** Comma-separated text → a clean, de-duplicated list. */
export function parseList(text: string, max = 20) {
  const seen = new Set<string>()
  const items: string[] = []
  for (const raw of text.split(',')) {
    const item = raw.trim().slice(0, 40)
    if (item && !seen.has(item.toLowerCase())) {
      seen.add(item.toLowerCase())
      items.push(item)
    }
  }
  return items.slice(0, max)
}
