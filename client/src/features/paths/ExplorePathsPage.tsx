import { ArrowUpRight, Clock, Route, SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { DifficultyMeter, EmptyState } from '@/components/ui/Feedback'
import { Container, IconTile } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchField } from '@/components/ui/SearchField'
import { routes } from '@/config/site'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import {
  careerIcon,
  type Difficulty,
  difficultyLabels,
  type FieldId,
  fieldTones,
  fields,
} from '@/features/careers/taxonomy'
import type { CareerSummary } from '@/features/careers/types'
import { FinalCta } from '@/features/landing/sections/FinalCta'
import { matchesQuery } from '@/lib/search'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'

const filterKeys = ['q', 'field', 'level'] as const

const difficultyNotes: Record<Difficulty, string> = {
  1: 'A good first step. No experience needed.',
  2: 'Easier with some programming basics, but reachable from zero.',
  3: 'Usually builds on programming or IT foundations first.',
}

function searchableText(path: CareerSummary) {
  return [
    path.title,
    path.tagline,
    path.summary,
    ...path.coreSkills,
    ...path.technologies.flatMap((group) => group.items),
    ...path.roles.map((role) => role.title),
  ]
}

function PathRow({ path }: { path: CareerSummary }) {
  return (
    <li>
      <Link
        to={routes.path(path.slug)}
        className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 px-5 py-5 transition-colors duration-150 hover:bg-sunken/60 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)_auto_auto] md:items-center md:gap-x-6"
      >
        <IconTile icon={careerIcon(path.slug)} tone={fieldTones[path.field]} className="row-start-1" />
        <div className="col-start-2 row-start-1 min-w-0">
          <h3 className="text-h3 font-semibold text-ink">{path.title}</h3>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{path.summary}</p>
        </div>
        <div className="col-span-2 col-start-2 row-start-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted md:col-span-1 md:col-start-3 md:row-start-1 md:flex-nowrap md:gap-x-8">
          <DifficultyMeter level={path.difficulty} className="md:w-[9.5rem]" />
          <span className="inline-flex items-center gap-2 md:w-[7.5rem]">
            <Clock aria-hidden className="size-4" strokeWidth={1.85} />
            <span>
              {path.duration.label}
              <span className="sr-only"> of preparation</span>
            </span>
          </span>
        </div>
        <span className="col-start-3 row-start-1 flex size-9 items-center justify-center rounded-full bg-sunken text-ink-muted transition-colors duration-200 group-hover:bg-ink group-hover:text-canvas md:col-start-4">
          <ArrowUpRight aria-hidden className="size-4" strokeWidth={2} />
        </span>
      </Link>
    </li>
  )
}

export function ExplorePathsPage() {
  usePageTitle('Explore career paths')
  const { values, set, reset } = useFilterParams(filterKeys)
  const careers = useCareers()
  const careerPaths = careers.data ?? []

  const fieldFilter = fields.some((field) => field.id === values.field) ? (values.field as FieldId) : ''
  const levelFilter = ['1', '2', '3'].includes(values.level) ? (Number(values.level) as Difficulty) : null

  const searched = careerPaths.filter((path) => matchesQuery(searchableText(path), values.q))
  const results = searched.filter(
    (path) => (!fieldFilter || path.field === fieldFilter) && (!levelFilter || path.difficulty === levelFilter),
  )
  const groups = fields
    .map((field) => ({ field, paths: results.filter((path) => path.field === field.id) }))
    .filter((group) => group.paths.length > 0)

  const isFiltered = Boolean(values.q || fieldFilter || levelFilter)

  const fieldOptions = [
    { value: '', label: 'All fields', count: searched.length },
    ...fields.map((field) => ({
      value: field.id,
      label: field.name,
      count: searched.filter((path) => path.field === field.id).length,
    })),
  ]
  const levelOptions = [
    { value: '', label: 'Any difficulty' },
    ...([1, 2, 3] as const).map((level) => ({ value: String(level), label: difficultyLabels[level] })),
  ]

  return (
    <>
      <PageHeader
        badge={careers.status === 'ready' ? `${careerPaths.length} career paths` : 'Career paths'}
        badgeIcon={Route}
        title="Explore every path into tech"
        description="See what each career involves day to day, the skills and tools it asks for, and a realistic sense of how long it takes to get ready. Explore freely; nothing here locks you in."
      >
        <SearchField
          label="Search career paths"
          placeholder="Search paths, skills or tools"
          value={values.q}
          onChange={(value) => set('q', value)}
          className="mt-9 w-full max-w-[34rem]"
        />
        <p className="mt-4 text-sm text-ink-muted">
          Not sure where to start?{' '}
          <Link to={routes.assessment} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Take the career discovery assessment
          </Link>{' '}
          for paths that fit your interests and skills.
        </p>
      </PageHeader>

      <Container className="pb-20 md:pb-28">
        <div className="flex flex-col gap-3 border-y border-line py-5">
          <ChipGroup label="Filter by field" options={fieldOptions} value={fieldFilter} onChange={(v) => set('field', v)} />
          <ChipGroup
            label="Filter by difficulty"
            options={levelOptions}
            value={levelFilter ? String(levelFilter) : ''}
            onChange={(v) => set('level', v)}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p aria-live="polite" className="text-sm text-ink-muted">
            {careers.status !== 'ready'
              ? ' '
              : isFiltered
              ? `Showing ${results.length} of ${careerPaths.length} paths`
              : `All ${careerPaths.length} paths, grouped by field`}
          </p>
          {isFiltered && (
            <Button variant="ghost" size="sm" onClick={reset} className="-mr-3">
              Clear filters
            </Button>
          )}
        </div>

        {careers.status === 'loading' ? (
          <div aria-busy aria-label="Loading career paths" className="mt-8 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-sunken" />
            ))}
          </div>
        ) : careers.status === 'error' ? (
          <LoadError
            title="The career paths couldn’t load"
            message={careers.error.message}
            onRetry={careers.retry}
            className="mt-8"
          />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No paths match those filters"
            className="mt-8"
            action={
              <Button variant="secondary" onClick={reset}>
                Clear filters
              </Button>
            }
          >
            Try a broader search, or a different field or difficulty. Every path is listed when no filters are
            applied.
          </EmptyState>
        ) : (
          <div className="mt-8 space-y-12 md:space-y-16">
            {groups.map(({ field, paths }) => (
              <section
                key={field.id}
                aria-labelledby={`field-${field.id}`}
                className="grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10"
              >
                <div className="lg:sticky lg:top-28 lg:self-start lg:pt-5">
                  <h2 id={`field-${field.id}`} className="text-xl font-semibold tracking-[-0.025em] text-ink">
                    {field.name}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{field.description}</p>
                  <p className="mt-3 text-label font-medium text-ink-muted uppercase">
                    {paths.length} {paths.length === 1 ? 'path' : 'paths'}
                  </p>
                </div>
                <ul className="card divide-y divide-line overflow-hidden">
                  {paths.map((path) => (
                    <PathRow key={path.slug} path={path} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <aside
          aria-labelledby="difficulty-guide"
          className="mt-16 grid gap-8 rounded-[1.5rem] bg-sunken/70 p-6 ring-1 ring-line sm:p-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10"
        >
          <div>
            <h2 id="difficulty-guide" className="text-lg font-semibold tracking-[-0.02em] text-ink">
              Reading these guides
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Preparation times assume you start from zero and study about 10–15 hours a week. Each roadmap turns
              them into a schedule for your own pace. They are honest estimates, not promises.
            </p>
          </div>
          <dl className="grid gap-6 sm:grid-cols-3">
            {([1, 2, 3] as const).map((level) => (
              <div key={level}>
                <dt className="text-sm font-semibold text-ink">
                  <DifficultyMeter level={level} />
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-ink-muted">{difficultyNotes[level]}</dd>
              </div>
            ))}
          </dl>
        </aside>

      </Container>

      <FinalCta secondary={{ to: routes.resources, label: 'Browse resources' }} />
    </>
  )
}
