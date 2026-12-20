import { FolderGit2, SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { EmptyState } from '@/components/ui/Feedback'
import { FilterSelect, Pagination } from '@/components/ui/Filters'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchField } from '@/components/ui/SearchField'
import { routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { cn } from '@/lib/cn'
import { useDebounced } from '@/lib/useDebounced'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { levelLabels, projectMeta, statusLabels, statusTone } from './projectMeta'
import { projectsApi } from './projectsApi'
import { type MineMap, projectLevels, type ProjectSummary } from './types'

const filterKeys = ['q', 'path', 'level', 'tech', 'page'] as const
const PAGE_SIZE = 20
const levelOptions = [{ value: '', label: 'Any level' }, ...projectLevels.map((value) => ({ value, label: levelLabels[value] }))]

export function ProjectRow({ project, mine, careerTitle }: { project: ProjectSummary; mine?: MineMap[string]; careerTitle?: string }) {
  return (
    <li className="group relative px-5 py-5 transition-colors duration-150 hover:bg-sunken/60 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          {careerTitle && <p className="text-xs font-medium text-lavender-ink">{careerTitle}</p>}
          <h2 className="mt-0.5 font-semibold tracking-[-0.015em] text-ink">
            <Link to={routes.project(project.slug)} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent-ink focus-visible:underline">
              {project.title}
            </Link>
          </h2>
          <p className="mt-1 max-w-[46rem] text-[0.9375rem] leading-relaxed text-ink-muted">{project.summary}</p>
          <p className="mt-2 text-[0.8125rem] text-ink-muted">{projectMeta(project).join(' · ')}</p>
          {project.technologies.length > 0 && (
            <p className="mt-1.5 font-mono text-xs text-ink-muted">{project.technologies.join('  /  ')}</p>
          )}
        </div>
        {mine && (
          <p className="shrink-0 text-[0.8125rem] sm:pt-5 sm:text-right">
            <span className={cn('font-medium', statusTone[mine.status])}>{statusLabels[mine.status]}</span>
            {mine.status !== 'not-started' && <span className="text-ink-muted tabular-nums"> · {mine.percent}%</span>}
          </p>
        )}
      </div>
    </li>
  )
}

/** The project library: every published project, open to everyone. Working on one needs an account. */
export function ProjectsPage() {
  usePageTitle('Projects')
  const { status } = useAuth()
  const { values, set, setMany, reset } = useFilterParams(filterKeys)
  const careers = useCareers()
  const careerTitles = new Map((careers.data ?? []).map((c) => [c.slug, c.title]))

  const q = useDebounced(values.q.trim())
  const page = Math.max(1, Number(values.page) || 1)
  const query = new URLSearchParams()
  if (q) query.set('q', q)
  for (const key of ['path', 'level', 'tech'] as const) if (values[key]) query.set(key, values[key])
  if (page > 1) query.set('page', String(page))
  query.set('pageSize', String(PAGE_SIZE))
  const queryKey = `${query.toString()}|${status}`
  const results = useQuery(status === 'loading' ? null : queryKey, (signal) => projectsApi.list(query.toString(), signal))
  const data = results.data
  const isFiltered = Boolean(values.q || values.path || values.level || values.tech)
  const choose = (key: 'q' | 'path' | 'level' | 'tech', value: string) => setMany({ [key]: value, page: '' })

  return (
    <>
      <PageHeader
        badge="Projects"
        badgeIcon={FolderGit2}
        title="Practical projects that prove what you can build"
        description="Briefs written like real work: a problem, requirements, milestones and acceptance criteria. You write the code; CAIRN keeps track of your progress and turns finished work into a portfolio."
      >
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchField label="Search projects" placeholder="Search by project, skill or technology" value={values.q} onChange={(v) => choose('q', v)} className="w-full max-w-[34rem]" />
          {status === 'authenticated' && (
            <ButtonLink to={routes.projects} variant="secondary" size="lg">
              My projects
            </ButtonLink>
          )}
        </div>
      </PageHeader>

      <Container className="pb-20 md:pb-28">
        <div className="flex flex-col gap-4 border-y border-line py-5 lg:flex-row lg:items-center lg:justify-between">
          <ChipGroup label="Level" options={levelOptions} value={values.level} onChange={(v) => choose('level', v)} />
          <div className="grid gap-3 sm:grid-cols-2 lg:w-[32rem]">
            <FilterSelect label="Career path" hideLabel value={values.path} onChange={(v) => choose('path', v)}>
              <option value="">All career paths</option>
              {(careers.data ?? []).map((path) => (
                <option key={path.slug} value={path.slug}>
                  {path.title}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label="Technology" hideLabel value={values.tech} onChange={(v) => choose('tech', v)}>
              <option value="">All technologies</option>
              {(data?.facets.technologies ?? (values.tech ? [values.tech] : [])).map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p aria-live="polite" className="text-sm text-ink-muted">
            {data ? `${data.total} project${data.total === 1 ? '' : 's'}` : results.status === 'error' ? '' : 'Loading projects…'}
          </p>
          {isFiltered && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Clear filters
            </Button>
          )}
        </div>

        {results.status === 'error' ? (
          <LoadError className="mt-4" title="Projects didn’t load" message={results.error.message} onRetry={results.retry} />
        ) : !data ? (
          <ul aria-busy className="card mt-4 divide-y divide-line overflow-hidden">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} aria-hidden className="animate-pulse space-y-2.5 px-6 py-6">
                <span className="block h-3 w-1/5 rounded bg-sunken" />
                <span className="block h-4 w-2/5 rounded bg-sunken" />
                <span className="block h-3 w-4/5 rounded bg-sunken" />
              </li>
            ))}
          </ul>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={isFiltered ? SearchX : FolderGit2}
            title={isFiltered ? 'No projects match those filters' : 'No projects are published yet'}
            className="mt-4"
            action={
              isFiltered ? (
                <Button variant="secondary" onClick={reset}>
                  Clear all filters
                </Button>
              ) : undefined
            }
          >
            {isFiltered ? 'Try a broader search, another level or another career path.' : 'Projects will appear here as they are added.'}
          </EmptyState>
        ) : (
          <>
            <ul className={cn('card mt-4 divide-y divide-line overflow-hidden', results.status === 'loading' && 'opacity-60')}>
              {data.items.map((project) => (
                <ProjectRow key={project.slug} project={project} mine={data.mine[project.slug]} careerTitle={careerTitles.get(project.career)} />
              ))}
            </ul>
            <Pagination page={data.page} pageCount={data.pageCount} onChange={(n) => set('page', n > 1 ? String(n) : '')} className="mt-6" />
          </>
        )}

        <p className="mt-6 max-w-[46rem] text-xs leading-relaxed text-ink-muted">
          Hour estimates are rough guides for someone at the stated level. Briefs describe what to build and how to approach
          it; they deliberately do not include finished solutions.
        </p>
      </Container>
    </>
  )
}
