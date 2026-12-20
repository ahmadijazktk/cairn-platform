import { Link } from 'react-router'
import { ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { formatDate, levelLabels, plural, statusLabels, statusTone } from '@/features/projects/projectMeta'
import type { ProjectDashboard } from '@/features/projects/types'
import { cn } from '@/lib/cn'

const linkClass = 'text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

/** Projects on the dashboard: the learner's own records, and suggestions from their career path. */
export function ProjectPanel({ projects, careerTitle }: { projects: ProjectDashboard; careerTitle: string | null }) {
  const { counts, active, recent, recommended } = projects
  const empty = counts.total === 0
  // Recently touched projects that are not already listed as active.
  const others = recent.filter((r) => !active.some((a) => a.project.slug === r.project.slug)).slice(0, 3)

  return (
    <section aria-labelledby="project-panel" className="card overflow-hidden">
      <div className="flex items-baseline justify-between gap-3 px-6 pt-6">
        <h2 id="project-panel" className="font-semibold text-ink">
          Projects
        </h2>
        <Link to={empty ? routes.projectsCatalog : routes.projects} className={linkClass}>
          {empty ? 'Browse projects' : 'All your projects'}
        </Link>
      </div>

      {empty ? (
        <p className="px-6 pt-2 text-sm text-ink-muted">
          No projects yet. A project turns roadmap topics into something you can show: a brief, milestones to work through, and a
          record of what you built.
        </p>
      ) : (
        <p className="px-6 pt-1 text-sm text-ink-muted">
          {plural(counts.active, 'active project')} · {counts.completed} completed{counts.saved > 0 && ` · ${counts.saved} saved for later`}
        </p>
      )}

      {active.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {active.map(({ project, mine }) => (
            <li key={project.slug} className="px-6 py-4">
              <div className="flex items-baseline justify-between gap-4">
                <Link to={routes.project(project.slug)} className="min-w-0 truncate font-medium text-ink hover:text-accent-ink">
                  {project.title}
                </Link>
                <span className={cn('shrink-0 text-xs font-medium', statusTone[mine.status])}>{statusLabels[mine.status]}</span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <ProgressBar value={mine.percent} className="flex-1" />
                <span className="w-24 shrink-0 text-right text-xs text-ink-muted tabular-nums">
                  {mine.completed}/{mine.total} tasks
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {others.length > 0 && (
        <div className="border-t border-line px-6 py-4">
          <h3 className="text-label font-medium text-ink-muted uppercase">Recently updated</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {others.map(({ project, mine }) => (
              <li key={project.slug} className="text-ink-muted">
                <Link to={routes.project(project.slug)} className="font-medium text-ink hover:text-accent-ink">
                  {project.title}
                </Link>{' '}
                · {statusLabels[mine.status].toLowerCase()} · {formatDate(mine.completedAt ?? mine.lastActivityAt)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {recommended.length > 0 && (
        <div className={cn('px-6 pb-6', empty ? 'pt-4' : 'mt-0 border-t border-line pt-4')}>
          <h3 className="text-label font-medium text-ink-muted uppercase">{careerTitle ? `Suggested for ${careerTitle}` : 'Good places to start'}</h3>
          <ul className="mt-2 space-y-2.5">
            {recommended.map((project) => (
              <li key={project.slug}>
                <Link to={routes.project(project.slug)} className="font-medium text-ink hover:text-accent-ink">
                  {project.title}
                </Link>
                <span className="block text-xs text-ink-muted">
                  {levelLabels[project.difficulty]} · about {plural(project.hours, 'hour')} · {plural(project.taskCount, 'task')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {recommended.length === 0 && <div className="pb-6" />}
    </section>
  )
}
