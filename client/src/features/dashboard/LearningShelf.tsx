import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { linkDomain, typeLabels } from '@/features/resources/types'
import type { DashboardData } from './dashboardApi'

const linkClass = 'text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

/** The learner's enrolled courses and saved resources, side by side, each linking to its full page. */
export function LearningShelf({ courses, saved }: Pick<DashboardData, 'courses' | 'saved'>) {
  return (
    <section aria-label="Your courses and saved resources" className="card grid overflow-hidden md:grid-cols-2">
      <div className="p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold text-ink">My courses</h2>
          {courses.count > 0 && (
            <Link to={routes.courses} className={linkClass}>
              All {courses.count}
            </Link>
          )}
        </div>
        {courses.recent.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            No courses yet.{' '}
            <Link to={routes.coursesCatalog} className={linkClass}>
              Browse courses
            </Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {courses.recent.map(({ course, progress }) => (
              <li key={course.slug}>
                <Link to={routes.course(course.slug)} className="block font-medium text-ink hover:text-accent-ink">
                  {course.title}
                </Link>
                <div className="mt-1.5 flex items-center gap-3">
                  <ProgressBar value={progress.percent} className="flex-1" />
                  <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                    {progress.completed}/{progress.total}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-line p-6 md:border-t-0 md:border-l">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold text-ink">Saved resources</h2>
          {saved.count > 0 && (
            <Link to={routes.saved} className={linkClass}>
              All {saved.count}
            </Link>
          )}
        </div>
        {saved.recent.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            Bookmark resources in the{' '}
            <Link to={routes.resources} className={linkClass}>
              library
            </Link>{' '}
            or under a roadmap topic to keep them here.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {saved.recent.map(({ resource }) => (
              <li key={resource.slug}>
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink group-hover:text-accent-ink">{resource.title}</span>
                    <span className="block text-xs text-ink-muted">
                      {resource.provider} · {typeLabels[resource.type]}
                    </span>
                  </span>
                  <ExternalLink aria-hidden className="mt-1 size-3.5 shrink-0 text-ink-muted" />
                  <span className="sr-only">(opens {linkDomain(resource.url)} in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
