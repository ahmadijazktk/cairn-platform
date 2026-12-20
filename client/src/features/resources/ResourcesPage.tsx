import { BadgeCheck, ChevronDown, HandHeart, Library, Route, SearchX, SlidersHorizontal } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { FacetList, FilterSelect, Pagination } from '@/components/ui/Filters'
import { Container, IconTile } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchField } from '@/components/ui/SearchField'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { cn } from '@/lib/cn'
import { useDebounced } from '@/lib/useDebounced'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { useBookmarks } from './bookmarks'
import { ResourceRow } from './ResourceRow'
import { resourcesApi } from './resourcesApi'
import {
  difficulties,
  difficultyLabels,
  languageLabels,
  languages,
  pricingLabels,
  pricings,
  resourceSorts,
  resourceTypes,
  sortLabels,
  typeLabels,
} from './types'

const filterKeys = ['q', 'path', 'tech', 'type', 'level', 'price', 'lang', 'sort', 'page'] as const
type FilterKey = (typeof filterKeys)[number]
const PAGE_SIZE = 20

const principles = [
  {
    icon: Route,
    title: 'Tied to your roadmap',
    detail: 'Every resource is linked to the roadmap topics it teaches, so it shows up exactly where you need it.',
  },
  {
    icon: HandHeart,
    title: 'Free first, never sponsored',
    detail: 'Free options lead wherever they are good enough. No listing is paid for and none are affiliate links.',
  },
  {
    icon: BadgeCheck,
    title: 'Original sources only',
    detail: 'Every link goes straight to the creator. We do not host, copy or resell anyone’s work.',
  },
]

function RowSkeleton() {
  return (
    <li className="flex animate-pulse gap-4 px-5 py-5 sm:px-6" aria-hidden>
      <span className="size-11 shrink-0 rounded-xl bg-sunken" />
      <span className="flex-1 space-y-2.5">
        <span className="block h-4 w-2/5 rounded bg-sunken" />
        <span className="block h-3 w-1/4 rounded bg-sunken" />
        <span className="block h-3 w-4/5 rounded bg-sunken" />
      </span>
    </li>
  )
}

export function ResourcesPage() {
  usePageTitle('Resources')
  const { values, set, setMany, reset } = useFilterParams(filterKeys)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const careers = useCareers()
  const bookmarks = useBookmarks()
  const panelId = useId()

  const q = useDebounced(values.q.trim())
  const page = Math.max(1, Number(values.page) || 1)
  const query = new URLSearchParams()
  if (q) query.set('q', q)
  for (const key of ['path', 'tech', 'type', 'level', 'price', 'lang'] as const) if (values[key]) query.set(key, values[key])
  if (values.sort && values.sort !== 'recommended') query.set('sort', values.sort)
  if (page > 1) query.set('page', String(page))
  query.set('pageSize', String(PAGE_SIZE))
  const queryKey = query.toString()

  const results = useQuery(queryKey, (signal) => resourcesApi.list(queryKey, signal))
  const data = results.data
  const facets = data?.facets

  /** Any filter change starts again from the first page. */
  const choose = (key: Exclude<FilterKey, 'page'>, value: string) => setMany({ [key]: value, page: '' })
  const activeFilters = (['path', 'tech', 'type', 'level', 'price', 'lang'] as const).filter((key) => values[key]).length
  const isFiltered = Boolean(values.q) || activeFilters > 0

  const techOptions = Object.keys(facets?.tech ?? {}).sort((a, b) => a.localeCompare(b))
  if (values.tech && !techOptions.includes(values.tech)) techOptions.unshift(values.tech)

  const goToPage = (next: number) => {
    set('page', next > 1 ? String(next) : '')
    document.getElementById('resource-results')?.scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <PageHeader
        badge="Resource library"
        badgeIcon={Library}
        title="The best places to learn, linked to your roadmap"
        description="Official docs, courses, videos, books and practice platforms from the people who make them. Filter by path, technology, level, price and language, then learn at the source."
      >
        <SearchField
          label="Search resources"
          placeholder="Search by name, provider or technology"
          value={values.q}
          onChange={(value) => setMany({ q: value, page: '' })}
          className="mt-9 w-full max-w-[34rem]"
        />
      </PageHeader>

      <Container className="pb-20 md:pb-28">
        <div className="grid gap-8 border-t border-line pt-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
          <div>
            <div className="lg:hidden">
              <Button
                variant="secondary"
                aria-expanded={filtersOpen}
                aria-controls={panelId}
                onClick={() => setFiltersOpen((open) => !open)}
                className="w-full justify-between sm:w-auto"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal aria-hidden />
                  Filters
                  {activeFilters > 0 && (
                    <span className="rounded-full bg-ink px-1.5 text-xs text-canvas tabular-nums">{activeFilters}</span>
                  )}
                </span>
                <ChevronDown aria-hidden className={cn('transition-transform', filtersOpen && 'rotate-180')} />
              </Button>
            </div>

            <div
              id={panelId}
              className={cn(
                'mt-4 space-y-8 rounded-[1.5rem] bg-surface p-5 ring-1 ring-line lg:mt-0 lg:block lg:bg-transparent lg:p-0 lg:ring-0',
                !filtersOpen && 'hidden',
              )}
            >
              <FilterSelect label="Career path" value={values.path} onChange={(v) => choose('path', v)}>
                <option value="">All career paths</option>
                {(careers.data ?? []).map((path) => (
                  <option key={path.slug} value={path.slug}>
                    {path.title}
                    {facets ? ` (${facets.path[path.slug] ?? 0})` : ''}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect label="Technology" value={values.tech} onChange={(v) => choose('tech', v)}>
                <option value="">All technologies</option>
                {techOptions.map((tech) => (
                  <option key={tech} value={tech}>
                    {tech}
                    {facets ? ` (${facets.tech[tech] ?? 0})` : ''}
                  </option>
                ))}
              </FilterSelect>
              <FacetList
                legend="Type"
                options={resourceTypes.map((value) => ({ value, label: typeLabels[value] }))}
                value={values.type}
                counts={facets?.type}
                onChange={(v) => choose('type', v)}
              />
              <FacetList
                legend="Level"
                options={difficulties
                  .filter((value) => value !== 'all-levels')
                  .map((value) => ({ value, label: difficultyLabels[value] }))}
                value={values.level}
                counts={facets?.level}
                onChange={(v) => choose('level', v)}
              />
              <FacetList
                legend="Price"
                options={pricings.map((value) => ({ value, label: pricingLabels[value] }))}
                value={values.price}
                counts={facets?.price}
                onChange={(v) => choose('price', v)}
              />
              <FacetList
                legend="Language"
                options={languages.map((value) => ({ value, label: languageLabels[value] }))}
                value={values.lang}
                counts={facets?.lang}
                onChange={(v) => choose('lang', v)}
              />
            </div>
          </div>

          <div id="resource-results" className="min-w-0 scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <p aria-live="polite" className="text-sm text-ink-muted">
                {data && (values.q.trim() !== q || results.status === 'loading')
                  ? 'Updating results…'
                  : data
                  ? isFiltered
                    ? `${data.total} matching resource${data.total === 1 ? '' : 's'}`
                    : `All ${data.total} resources`
                  : results.status === 'error'
                    ? ''
                    : 'Loading resources…'}
              </p>
              <div className="flex items-center gap-2">
                {isFiltered && (
                  <Button variant="ghost" size="sm" onClick={reset}>
                    Clear filters
                  </Button>
                )}
                <FilterSelect label="Sort by" hideLabel value={values.sort || 'recommended'} onChange={(v) => choose('sort', v === 'recommended' ? '' : v)} className="w-44">
                  {resourceSorts.map((sort) => (
                    <option key={sort} value={sort}>
                      {sortLabels[sort]}
                    </option>
                  ))}
                </FilterSelect>
              </div>
            </div>

            {bookmarks.error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {bookmarks.error}
              </p>
            )}

            {results.status === 'error' ? (
              <LoadError
                className="mt-4"
                title="Resources didn’t load"
                message={results.error.message}
                onRetry={results.retry}
              />
            ) : !data ? (
              <ul aria-busy className="card mt-4 divide-y divide-line overflow-hidden">
                {Array.from({ length: 6 }, (_, i) => (
                  <RowSkeleton key={i} />
                ))}
              </ul>
            ) : data.items.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={page > data.pageCount ? 'That page is empty' : 'No resources match those filters'}
                className="mt-4"
                action={
                  <Button variant="secondary" onClick={reset}>
                    Clear all filters
                  </Button>
                }
              >
                Try removing a filter or searching for a broader term.
              </EmptyState>
            ) : (
              <>
                <ul
                  aria-busy={results.status === 'loading'}
                  className={cn(
                    'card mt-4 divide-y divide-line overflow-hidden transition-opacity',
                    results.status === 'loading' && 'opacity-60',
                  )}
                >
                  {data.items.map((resource) => (
                    <ResourceRow key={resource.slug} resource={resource} />
                  ))}
                </ul>
                <Pagination page={data.page} pageCount={data.pageCount} onChange={goToPage} className="mt-6" />
              </>
            )}

            <p className="mt-6 text-xs leading-relaxed text-ink-muted">
              CAIRN is not affiliated with any of these providers. Names and trademarks belong to their owners. Pricing
              and availability can change, so check the provider’s site before you sign up.
            </p>
          </div>
        </div>

        <section aria-labelledby="principles-title" className="mt-20 border-t border-line pt-12 md:mt-24">
          <h2 id="principles-title" className="text-xl font-semibold tracking-[-0.025em] text-ink">
            How we choose what goes in
          </h2>
          <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            {principles.map(({ icon, title, detail }) => (
              <li key={title} className="flex gap-4">
                <IconTile icon={icon} tone="lavender" size="sm" className="mt-0.5" />
                <div>
                  <h3 className="font-semibold tracking-[-0.015em] text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-pretty text-ink-muted">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  )
}
