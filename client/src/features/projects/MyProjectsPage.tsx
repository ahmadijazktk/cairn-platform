import { FileCheck2, FolderGit2 } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { EmptyState } from '@/components/ui/Feedback'
import { ProgressBar } from '@/components/ui/Layout'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { cn } from '@/lib/cn'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { formatDate, levelLabels, statusLabels, statusTone } from './projectMeta'
import { projectsApi } from './projectsApi'
import type { MyProject, ProjectStatus } from './types'

const groups: Array<{ value: string; label: string; statuses: ProjectStatus[] }> = [
  { value: '', label: 'Active', statuses: ['in-progress', 'paused'] },
  { value: 'saved', label: 'Saved', statuses: ['not-started'] },
  { value: 'completed', label: 'Completed', statuses: ['completed'] },
  { value: 'abandoned', label: 'Abandoned', statuses: ['abandoned'] },
]

function MyProjectRow({ item, careerTitle }: { item: MyProject; careerTitle?: string }) {
  const { project, mine } = item
  const when =
    mine.status === 'completed' && mine.completedAt
      ? `Completed ${formatDate(mine.completedAt)}`
      : mine.status === 'not-started'
        ? `Saved ${formatDate(mine.addedAt)}`
        : `Last worked on ${formatDate(mine.lastActivityAt)}`
  return (
    <li className="group relative px-5 py-5 transition-colors duration-150 hover:bg-sunken/60 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-8">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">
            {careerTitle && <span className="font-medium text-lavender-ink">{careerTitle}</span>}
            {careerTitle && ' · '}
            {levelLabels[project.difficulty]}
          </p>
          <h2 className="mt-0.5 font-semibold tracking-[-0.015em] text-ink">
            <Link to={routes.project(project.slug)} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent-ink focus-visible:underline">
              {project.title}
            </Link>
          </h2>
          <p className="mt-1 text-[0.8125rem] text-ink-muted">
            {when}
            {mine.hasSubmission && (
              <span className="ml-2 inline-flex items-center gap-1 text-ink">
                <FileCheck2 aria-hidden className="size-3.5" /> Submission saved
              </span>
            )}
            {project.status === 'archived' && <span className="ml-2">· Retired from the library</span>}
          </p>
        </div>
        <div className="w-full shrink-0 md:w-60">
          <div className="flex items-baseline justify-between text-xs">
            <span className={cn('font-medium', statusTone[mine.status])}>{statusLabels[mine.status]}</span>
            <span className="text-ink-muted tabular-nums">
              {mine.completed}/{mine.total} tasks · {mine.percent}%
            </span>
          </div>
          <ProgressBar value={mine.percent} className="mt-2" />
        </div>
      </div>
    </li>
  )
}

/** The learner's project workspace: everything they have saved, started or finished. */
export function MyProjectsPage() {
  usePageTitle('My projects')
  const user = useCurrentUser()
  const projects = useQuery(user.id, (signal) => projectsApi.mine(signal))
  const careers = useCareers()
  const careerTitles = new Map((careers.data ?? []).map((c) => [c.slug, c.title]))
  const { values, set } = useFilterParams(['show'] as const)
  const all = projects.data?.projects ?? []
  const count = (statuses: ProjectStatus[]) => all.filter((p) => statuses.includes(p.mine.status)).length
  const group = groups.find((g) => g.value === values.show) ?? groups[0]!
  const shown = all.filter((p) => group.statuses.includes(p.mine.status))

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[40rem]">
          <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">My projects</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            Projects you’ve saved or started, with the tasks you’ve ticked off. Finished work can go into your portfolio.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink to={routes.portfolio} variant="secondary">
            Portfolio
          </ButtonLink>
          <ButtonLink to={routes.projectsCatalog}>Browse projects</ButtonLink>
        </div>
      </div>

      {projects.status === 'error' ? (
        <LoadError className="mt-8" title="Your projects didn’t load" message={projects.error.message} onRetry={projects.retry} />
      ) : !projects.data ? (
        <div aria-busy className="card mt-8 h-48 animate-pulse" />
      ) : all.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title="No projects in your workspace yet"
          className="mt-8"
          action={<ButtonLink to={user.profile.careerPath ? `${routes.projectsCatalog}?path=${user.profile.careerPath}` : routes.projectsCatalog}>Find a project</ButtonLink>}
        >
          Pick a project that fits your level. Each one breaks into milestones and tasks, and you can keep a record of your work when you’re done.
        </EmptyState>
      ) : (
        <>
          <div className="mt-8 border-y border-line py-4">
            <ChipGroup
              label="Show"
              options={groups.map((g) => ({ value: g.value, label: `${g.label} (${count(g.statuses)})` }))}
              value={group.value}
              onChange={(v) => set('show', v)}
            />
          </div>
          {shown.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">Nothing here right now.</p>
          ) : (
            <ul className="card mt-6 divide-y divide-line overflow-hidden">
              {shown.map((item) => (
                <MyProjectRow key={item.project.slug} item={item} careerTitle={careerTitles.get(item.project.career)} />
              ))}
            </ul>
          )}
        </>
      )}
    </PageShell>
  )
}
