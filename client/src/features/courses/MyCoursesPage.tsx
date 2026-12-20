import { ExternalLink, GraduationCap } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { coursesApi } from './coursesApi'
import { CourseRow } from './CourseRow'
import type { Enrollment } from './types'

const statusLabel = { 'not-started': 'Not started', 'in-progress': 'In progress', completed: 'Completed' } as const

function EnrollmentProgress({ enrollment }: { enrollment: Enrollment }) {
  const { progress } = enrollment
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between text-xs text-ink-muted">
          <span className="font-medium text-ink">{statusLabel[progress.status]}</span>
          <span className="tabular-nums">
            {progress.completed} of {progress.total} lessons · {progress.percent}%
          </span>
        </div>
        <ProgressBar value={progress.percent} className="mt-2" />
      </div>
      {progress.resume && (
        <a
          href={progress.resume.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full shrink-0 items-center gap-1.5 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink sm:max-w-[16rem]"
        >
          <span className="truncate">
            {progress.completed ? 'Continue' : 'Start'}: {progress.resume.title}
          </span>
          <ExternalLink aria-hidden className="size-3.5 shrink-0" />
        </a>
      )}
    </div>
  )
}

/** The signed-in learner's enrolled courses, most recently active first. */
export function MyCoursesPage() {
  usePageTitle('My courses')
  const user = useCurrentUser()
  const enrollments = useQuery(user.id, (signal) => coursesApi.enrollments(signal))

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">My courses</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">The courses you’re enrolled in, with the lessons you’ve marked complete.</p>
        </div>
        <ButtonLink to={routes.coursesCatalog} variant="secondary">
          Browse courses
        </ButtonLink>
      </div>

      {enrollments.status === 'error' ? (
        <LoadError className="mt-8" title="Your courses didn’t load" message={enrollments.error.message} onRetry={enrollments.retry} />
      ) : !enrollments.data ? (
        <div aria-busy className="card mt-8 h-48 animate-pulse" />
      ) : enrollments.data.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="You haven’t enrolled in a course yet"
          className="mt-8"
          action={<ButtonLink to={routes.coursesCatalog}>Find a course</ButtonLink>}
        >
          Courses group a provider’s lessons into modules so you can work through them in order and keep your place.
        </EmptyState>
      ) : (
        <ul className="card mt-8 divide-y divide-line overflow-hidden">
          {enrollments.data.map((enrollment) => (
            <CourseRow key={enrollment.course.slug} course={enrollment.course} aside={<EnrollmentProgress enrollment={enrollment} />} />
          ))}
        </ul>
      )}
    </PageShell>
  )
}
