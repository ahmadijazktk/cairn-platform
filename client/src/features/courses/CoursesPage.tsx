import { GraduationCap, SearchX } from 'lucide-react'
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
import { difficultyLabels, pricingLabels } from '@/features/resources/types'
import { cn } from '@/lib/cn'
import { useDebounced } from '@/lib/useDebounced'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { coursesApi } from './coursesApi'
import { CourseRow } from './CourseRow'

const filterKeys = ['q', 'path', 'level', 'price', 'page'] as const
const PAGE_SIZE = 20

const levelOptions = [
  { value: '', label: 'Any level' },
  ...(['beginner', 'intermediate', 'advanced'] as const).map((value) => ({ value, label: difficultyLabels[value] })),
]
const priceOptions = [
  { value: '', label: 'Any price' },
  ...(['free', 'freemium', 'paid'] as const).map((value) => ({ value, label: pricingLabels[value] })),
]

export function CoursesPage() {
  usePageTitle('Courses')
  const { status } = useAuth()
  const { values, set, setMany, reset } = useFilterParams(filterKeys)
  const careers = useCareers()

  const q = useDebounced(values.q.trim())
  const page = Math.max(1, Number(values.page) || 1)
  const query = new URLSearchParams()
  if (q) query.set('q', q)
  for (const key of ['path', 'level', 'price'] as const) if (values[key]) query.set(key, values[key])
  if (page > 1) query.set('page', String(page))
  query.set('pageSize', String(PAGE_SIZE))
  const queryKey = query.toString()
  const results = useQuery(queryKey, (signal) => coursesApi.list(queryKey, signal))
  const data = results.data
  const isFiltered = Boolean(values.q || values.path || values.level || values.price)
  const choose = (key: 'q' | 'path' | 'level' | 'price', value: string) => setMany({ [key]: value, page: '' })

  return (
    <>
      <PageHeader
        badge="Courses"
        badgeIcon={GraduationCap}
        title="Structured courses you can follow lesson by lesson"
        description="Complete courses from their original providers, organised into modules and lessons. Enroll to keep your place and tick off lessons as you finish them; the learning itself happens on the provider’s site."
      >
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchField
            label="Search courses"
            placeholder="Search by course, provider or technology"
            value={values.q}
            onChange={(value) => choose('q', value)}
            className="w-full max-w-[34rem]"
          />
          {status === 'authenticated' && (
            <ButtonLink to={routes.courses} variant="secondary" size="lg">
              My courses
            </ButtonLink>
          )}
        </div>
      </PageHeader>

      <Container className="pb-20 md:pb-28">
        <div className="flex flex-col gap-4 border-y border-line py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <ChipGroup label="Level" options={levelOptions} value={values.level} onChange={(v) => choose('level', v)} />
            <ChipGroup label="Price" options={priceOptions} value={values.price} onChange={(v) => choose('price', v)} />
          </div>
          <FilterSelect label="Career path" hideLabel value={values.path} onChange={(v) => choose('path', v)} className="lg:w-64">
            <option value="">All career paths</option>
            {(careers.data ?? []).map((path) => (
              <option key={path.slug} value={path.slug}>
                {path.title}
              </option>
            ))}
          </FilterSelect>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p aria-live="polite" className="text-sm text-ink-muted">
            {data ? `${data.total} course${data.total === 1 ? '' : 's'}` : results.status === 'error' ? '' : 'Loading courses…'}
          </p>
          {isFiltered && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Clear filters
            </Button>
          )}
        </div>

        {results.status === 'error' ? (
          <LoadError className="mt-4" title="Courses didn’t load" message={results.error.message} onRetry={results.retry} />
        ) : !data ? (
          <ul aria-busy className="card mt-4 divide-y divide-line overflow-hidden">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} aria-hidden className="flex animate-pulse gap-4 px-5 py-6 sm:px-6">
                <span className="size-11 shrink-0 rounded-xl bg-sunken" />
                <span className="flex-1 space-y-2.5">
                  <span className="block h-4 w-2/5 rounded bg-sunken" />
                  <span className="block h-3 w-4/5 rounded bg-sunken" />
                </span>
              </li>
            ))}
          </ul>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No courses match those filters"
            className="mt-4"
            action={
              <Button variant="secondary" onClick={reset}>
                Clear all filters
              </Button>
            }
          >
            Try a broader search, or browse the resource library for single resources on the same topic.
          </EmptyState>
        ) : (
          <>
            <ul className={cn('card mt-4 divide-y divide-line overflow-hidden', results.status === 'loading' && 'opacity-60')}>
              {data.items.map((course) => (
                <CourseRow key={course.slug} course={course} />
              ))}
            </ul>
            <Pagination page={data.page} pageCount={data.pageCount} onChange={(n) => set('page', n > 1 ? String(n) : '')} className="mt-6" />
          </>
        )}

        <p className="mt-6 max-w-[46rem] text-xs leading-relaxed text-ink-muted">
          Courses link to their original providers; CAIRN does not host or copy their material. Lesson progress here is
          what you mark yourself. It is not synced from the provider, and finishing a course here is not a provider
          certificate.
        </p>
      </Container>
    </>
  )
}
