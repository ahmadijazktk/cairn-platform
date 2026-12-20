import { ClipboardCheck, SearchX, X } from 'lucide-react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { EmptyState } from '@/components/ui/Feedback'
import { FilterSelect } from '@/components/ui/Filters'
import { SearchField } from '@/components/ui/SearchField'
import { routes } from '@/config/site'
import { useCareers } from '@/features/careers/careersApi'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { cn } from '@/lib/cn'
import { useDebounced } from '@/lib/useDebounced'
import { useFilterParams } from '@/lib/useFilterParams'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { kindLabels, levelLabels, plural } from './quizMeta'
import { quizzesApi } from './quizzesApi'
import { type QuizListItem, quizKinds, quizLevels } from './types'

const filterKeys = ['q', 'path', 'tech', 'topic', 'level', 'kind'] as const
const levelOptions = [{ value: '', label: 'Any level' }, ...quizLevels.map((value) => ({ value, label: levelLabels[value] }))]

function QuizProgressNote({ quiz }: { quiz: QuizListItem }) {
  const p = quiz.progress
  if (p?.inProgressId) return <span className="font-medium text-lavender-ink">In progress</span>
  if (!p || p.attempts === 0) return <span>Not taken yet</span>
  return (
    <span>
      Best <span className="font-medium text-ink tabular-nums">{p.best}%</span> · {plural(p.attempts, 'attempt')}
      {p.passed && <span className="font-medium text-success"> · Passed</span>}
    </span>
  )
}

function QuizRow({ quiz }: { quiz: QuizListItem }) {
  return (
    <li className="group relative px-5 py-5 transition-colors duration-150 hover:bg-sunken/60 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-[-0.015em] text-ink">
            <Link to={routes.quiz(quiz.slug)} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent-ink focus-visible:underline">
              {quiz.title}
            </Link>
          </h2>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-muted">{quiz.description}</p>
          <p className="mt-2 text-[0.8125rem] text-ink-muted">
            {kindLabels[quiz.kind]} · {levelLabels[quiz.difficulty]} · {plural(quiz.questionCount, 'question')} · about {quiz.minutes} min
            {quiz.technologies.length > 0 && <> · {quiz.technologies.join(', ')}</>}
          </p>
        </div>
        <p className="shrink-0 text-[0.8125rem] text-ink-muted sm:pt-0.5 sm:text-right">
          <QuizProgressNote quiz={quiz} />
        </p>
      </div>
    </li>
  )
}

/** Every published quiz, filtered by path, technology, topic, level and kind. */
export function QuizzesPage() {
  usePageTitle('Quizzes')
  const { values, set, setMany, reset } = useFilterParams(filterKeys)
  const careers = useCareers()
  const q = useDebounced(values.q.trim())
  const query = new URLSearchParams()
  if (q) query.set('q', q)
  for (const key of ['path', 'tech', 'topic', 'level', 'kind'] as const) if (values[key]) query.set(key, values[key])
  const queryKey = query.toString()
  const results = useQuery(queryKey, (signal) => quizzesApi.list(queryKey, signal))
  const data = results.data
  const isFiltered = Boolean(values.q || values.path || values.tech || values.topic || values.level || values.kind)
  const topicTitle = values.topic
    ? (data?.quizzes.flatMap((quiz) => quiz.topics).find((t) => `${t.career}/${t.topicKey}` === values.topic)?.title ?? values.topic.split('/')[1])
    : null

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[40rem]">
          <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Quizzes</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            Short checks on the topics in your roadmap. Each answer comes with an explanation, and your results show what to revise next.
          </p>
        </div>
        <ButtonLink to={routes.quizResults} variant="secondary">
          Your results
        </ButtonLink>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-y border-line py-5">
        <SearchField label="Search quizzes" placeholder="Search by quiz, technology or topic" value={values.q} onChange={(v) => set('q', v)} className="w-full max-w-[34rem]" />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <ChipGroup label="Level" options={levelOptions} value={values.level} onChange={(v) => set('level', v)} />
          <div className="grid gap-3 sm:grid-cols-3 lg:w-[40rem]">
            <FilterSelect label="Career path" hideLabel value={values.path} onChange={(v) => set('path', v)}>
              <option value="">All career paths</option>
              {(careers.data ?? []).map((path) => (
                <option key={path.slug} value={path.slug}>
                  {path.title}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label="Technology" hideLabel value={values.tech} onChange={(v) => set('tech', v)}>
              <option value="">All technologies</option>
              {(data?.facets.technologies ?? (values.tech ? [values.tech] : [])).map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label="Quiz type" hideLabel value={values.kind} onChange={(v) => set('kind', v)}>
              <option value="">All quiz types</option>
              {quizKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kindLabels[kind]}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="text-sm text-ink-muted">
            {results.status === 'loading' && data ? 'Updating results…' : data ? `${data.total} ${data.total === 1 ? 'quiz' : 'quizzes'}` : results.status === 'error' ? '' : 'Loading quizzes…'}
          </p>
          {topicTitle && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sunken py-1 pr-1 pl-3 text-[0.8125rem] text-ink">
              Topic: {topicTitle}
              <button type="button" onClick={() => setMany({ topic: '' })} aria-label="Remove topic filter" className="rounded-full p-1 hover:bg-ink/5">
                <X aria-hidden className="size-3.5" />
              </button>
            </span>
          )}
        </div>
        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={reset}>
            Clear filters
          </Button>
        )}
      </div>

      {results.status === 'error' ? (
        <LoadError className="mt-4" title="Quizzes didn’t load" message={results.error.message} onRetry={results.retry} />
      ) : !data ? (
        <ul aria-busy className="card mt-4 divide-y divide-line overflow-hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} aria-hidden className="animate-pulse space-y-2.5 px-6 py-6">
              <span className="block h-4 w-2/5 rounded bg-sunken" />
              <span className="block h-3 w-4/5 rounded bg-sunken" />
            </li>
          ))}
        </ul>
      ) : data.quizzes.length === 0 ? (
        <EmptyState
          icon={isFiltered ? SearchX : ClipboardCheck}
          title={isFiltered ? 'No quizzes match those filters' : 'No quizzes are published yet'}
          className="mt-4"
          action={
            isFiltered ? (
              <Button variant="secondary" onClick={reset}>
                Clear all filters
              </Button>
            ) : undefined
          }
        >
          {isFiltered ? 'Try a broader search or another technology.' : 'Quizzes will appear here as they are added.'}
        </EmptyState>
      ) : (
        <ul className={cn('card mt-4 divide-y divide-line overflow-hidden', results.status === 'loading' && 'opacity-60')}>
          {data.quizzes.map((quiz) => (
            <QuizRow key={quiz.slug} quiz={quiz} />
          ))}
        </ul>
      )}
    </PageShell>
  )
}
