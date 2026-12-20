import { ClipboardCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { Breadcrumbs, EmptyState } from '@/components/ui/Feedback'
import { FilterSelect } from '@/components/ui/Filters'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ResourceRow } from '@/features/resources/ResourceRow'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { formatDate, plural, topicLink } from './quizMeta'
import { quizzesApi } from './quizzesApi'
import type { AttemptHistory, AttemptSummary, Insights } from './types'

const linkClass = 'font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

function SectionTitle({ id, children, note }: { id: string; children: string; note?: string }) {
  return (
    <div>
      <h2 id={id} className="text-h3 font-semibold text-ink">
        {children}
      </h2>
      {note && <p className="mt-1 text-[0.9375rem] text-ink-muted">{note}</p>}
    </div>
  )
}

function InsightsSections({ insights }: { insights: Insights }) {
  return (
    <>
      {insights.suggestions.length > 0 && (
        <section aria-labelledby="suggestions" className="mt-10">
          <SectionTitle id="suggestions">Suggestions</SectionTitle>
          <ul className="mt-3 space-y-2">
            {insights.suggestions.map((text) => (
              <li key={text} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
                <span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-lavender" />
                {text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="revise">
          <SectionTitle id="revise" note="Below 60% in your latest attempt of each quiz.">
            Topics to revise
          </SectionTitle>
          {insights.needsRevision.length === 0 ? (
            <p className="mt-3 text-[0.9375rem] text-ink-muted">Nothing stands out right now. Keep taking quizzes as you move through your roadmap.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {insights.needsRevision.map((t) => (
                <li key={`${t.career}/${t.topicKey}`} className="py-3 text-[0.9375rem]">
                  <div className="flex items-baseline justify-between gap-4">
                    <Link to={topicLink(t)} className={linkClass}>
                      {t.title}
                    </Link>
                    <span className="shrink-0 text-ink-muted tabular-nums">
                      {t.correct} of {t.total}
                    </span>
                  </div>
                  {t.quizzes[0] && (
                    <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                      From{' '}
                      <Link to={routes.quiz(t.quizzes[0].slug)} className="underline underline-offset-4 hover:text-ink">
                        {t.quizzes[0].title}
                      </Link>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="strong">
          <SectionTitle id="strong" note="80% or more, across at least two questions.">
            Strong topics
          </SectionTitle>
          {insights.strong.length === 0 ? (
            <p className="mt-3 text-[0.9375rem] text-ink-muted">These appear once you’ve answered a few questions on the same topic.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {insights.strong.map((t) => (
                <li key={`${t.career}/${t.topicKey}`} className="flex items-baseline justify-between gap-4 py-3 text-[0.9375rem]">
                  <span className="text-ink">{t.title}</span>
                  <span className="shrink-0 text-ink-muted tabular-nums">
                    {t.correct} of {t.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {insights.repeatedMistakes.length > 0 && (
        <section aria-labelledby="repeated" className="mt-10">
          <SectionTitle id="repeated" note="Questions you’ve answered incorrectly in more than one attempt.">
            Repeated mistakes
          </SectionTitle>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {insights.repeatedMistakes.map((m) => (
              <li key={`${m.quizSlug}/${m.questionKey}`} className="py-3">
                <p className="text-[0.9375rem] text-ink">{m.prompt}</p>
                <p className="mt-1 text-[0.8125rem] text-ink-muted">
                  {m.quizTitle} · missed {m.times} times ·{' '}
                  <Link to={topicLink(m.topic)} className="underline underline-offset-4 hover:text-ink">
                    {m.topic.title}
                  </Link>
                  {m.correctLatest && <span className="font-medium text-success"> · Correct in your latest attempt</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {insights.technologies.length > 0 && (
        <section aria-labelledby="technologies" className="mt-10">
          <SectionTitle id="technologies" note="Average of your first and latest score on each quiz that covers the technology.">
            By technology
          </SectionTitle>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-[0.9375rem]">
              <thead className="text-label text-ink-muted uppercase">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-4 font-medium">Technology</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Quizzes</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Attempts</th>
                  <th scope="col" className="py-2 font-medium">First → latest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {insights.technologies.map((t) => (
                  <tr key={t.technology}>
                    <th scope="row" className="py-2.5 pr-4 font-medium text-ink">{t.technology}</th>
                    <td className="py-2.5 pr-4 text-ink-muted">{t.quizzes}</td>
                    <td className="py-2.5 pr-4 text-ink-muted">{t.attempts}</td>
                    <td className="py-2.5 text-ink">
                      {t.attempts > t.quizzes ? `${t.firstAverage}% → ${t.latestAverage}%` : `${t.latestAverage}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {insights.revisionResources.some((t) => t.resources.length > 0) && (
        <section aria-labelledby="resources" className="mt-10">
          <SectionTitle id="resources" note="From the library, for the topics most in need of revision.">
            Resources to revise with
          </SectionTitle>
          <div className="mt-4 space-y-5">
            {insights.revisionResources
              .filter((t) => t.resources.length > 0)
              .map((t) => (
                <div key={`${t.career}/${t.topicKey}`}>
                  <h3 className="font-semibold text-ink">{t.title}</h3>
                  <ul className="card mt-2 divide-y divide-line overflow-hidden">
                    {t.resources.map((resource) => (
                      <ResourceRow key={resource.slug} resource={resource} compact />
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </section>
      )}
    </>
  )
}

function ByQuiz({ attempts }: { attempts: AttemptSummary[] }) {
  const quizzes = new Map<string, { slug: string; title: string; attempts: number; best: number; latest: AttemptSummary }>()
  for (const a of attempts) {
    const entry = quizzes.get(a.quizSlug)
    const percent = a.score?.percent ?? 0
    if (!entry) quizzes.set(a.quizSlug, { slug: a.quizSlug, title: a.quizTitle, attempts: 1, best: percent, latest: a })
    else {
      entry.attempts++
      entry.best = Math.max(entry.best, percent)
    }
  }
  return (
    <ul className="mt-3 divide-y divide-line border-y border-line">
      {[...quizzes.values()].map((q) => (
        <li key={q.slug} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <Link to={routes.quiz(q.slug)} className={linkClass}>
            {q.title}
          </Link>
          <span className="text-[0.8125rem] text-ink-muted tabular-nums">
            {plural(q.attempts, 'attempt')} · best {q.best}% · latest {q.latest.score?.percent ?? 0}%
          </span>
        </li>
      ))}
    </ul>
  )
}

function History({ history }: { history: AttemptHistory }) {
  const [quiz, setQuiz] = useState('')
  const titles = [...new Map(history.attempts.map((a) => [a.quizSlug, a.quizTitle])).entries()]
  const shown = quiz ? history.attempts.filter((a) => a.quizSlug === quiz) : history.attempts
  return (
    <section aria-labelledby="history" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle id="history">All attempts</SectionTitle>
        {titles.length > 1 && (
          <FilterSelect label="Quiz" hideLabel value={quiz} onChange={setQuiz} className="w-full sm:w-64">
            <option value="">All quizzes</option>
            {titles.map(([slug, title]) => (
              <option key={slug} value={slug}>
                {title}
              </option>
            ))}
          </FilterSelect>
        )}
      </div>
      <ul className="card mt-4 divide-y divide-line overflow-hidden">
        {shown.map((a) => (
          <li key={a.id} className="group relative flex items-center justify-between gap-4 px-5 py-4 hover:bg-sunken/60 sm:px-6">
            <div className="min-w-0">
              <Link to={routes.quizAttempt(a.id)} className="font-medium text-ink outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                {a.quizTitle}
              </Link>
              <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                Attempt {a.attemptNumber} · {formatDate(a.submittedAt!)}
              </p>
            </div>
            <div className="shrink-0 text-right text-[0.8125rem]">
              <p className="font-semibold text-ink tabular-nums">
                {a.score?.correct} of {a.score?.total} · {a.score?.percent}%
              </p>
              <p className={a.passed ? 'font-medium text-success' : 'text-ink-muted'}>{a.passed ? 'Passed' : 'Not passed'}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The learner's quiz history and what it says about their strengths and gaps. */
export function QuizResultsPage() {
  usePageTitle('Quiz results')
  const user = useCurrentUser()
  const data = useQuery(user.id, async (signal) => {
    const [history, insights] = await Promise.all([quizzesApi.history(undefined, signal), quizzesApi.insights(signal)])
    return { history, insights }
  })

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: 'Quizzes', to: routes.quizzes }, { label: 'Your results' }]} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[40rem]">
          <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Your quiz results</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            Every attempt is kept. Topic results use your latest attempt of each quiz, so retakes show your progress.
          </p>
        </div>
        <ButtonLink to={routes.quizzes} variant="secondary">
          Browse quizzes
        </ButtonLink>
      </div>

      {data.status === 'error' ? (
        <LoadError className="mt-8" title="Your results didn’t load" message={data.error.message} onRetry={data.retry} />
      ) : !data.data ? (
        <div aria-busy className="mt-8 space-y-4">
          <div className="card h-32 animate-pulse" />
          <div className="card h-64 animate-pulse" />
        </div>
      ) : (
        <>
          {data.data.history.inProgress.length > 0 && (
            <section aria-labelledby="unfinished" className="mt-8">
              <SectionTitle id="unfinished">Unfinished</SectionTitle>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {data.data.history.inProgress.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-4 py-3 text-[0.9375rem]">
                    <span className="min-w-0 text-ink">
                      {a.quizTitle} <span className="text-[0.8125rem] text-ink-muted">· started {formatDate(a.startedAt)}</span>
                    </span>
                    <Link to={routes.quiz(a.quizSlug)} className={linkClass}>
                      Resume
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.data.history.attempts.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No results yet"
              className="mt-8"
              action={<ButtonLink to={routes.quizzes}>Find a quiz</ButtonLink>}
            >
              Take a quiz on something you’ve been studying. Your scores, strong topics and what to revise will appear here.
            </EmptyState>
          ) : (
            <>
              <p className="mt-8 text-[0.9375rem] text-ink-muted">
                {plural(data.data.insights.attempts, 'attempt')} across {plural(data.data.insights.quizzesTaken, 'quiz', 'quizzes')}.
              </p>
              <InsightsSections insights={data.data.insights} />
              <section aria-labelledby="by-quiz" className="mt-10">
                <SectionTitle id="by-quiz">By quiz</SectionTitle>
                <ByQuiz attempts={data.data.history.attempts} />
              </section>
              <History history={data.data.history} />
            </>
          )}
        </>
      )}
    </PageShell>
  )
}
