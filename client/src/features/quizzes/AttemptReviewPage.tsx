import { Check, Minus, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { routes } from '@/config/site'
import { assistantLink } from '@/features/assistant/assistantApi'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ResourceRow } from '@/features/resources/ResourceRow'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { CodeBlock } from './CodeBlock'
import { formatDateTime, plural, topicLink } from './quizMeta'
import { quizzesApi } from './quizzesApi'
import type { AttemptQuestion, AttemptReview } from './types'

function outcomeOf(question: AttemptQuestion) {
  if (question.isCorrect) return { label: 'Correct', icon: Check, className: 'bg-success/12 text-success' }
  if (question.selected.length === 0) return { label: 'Not answered', icon: Minus, className: 'bg-sunken text-ink-muted' }
  return { label: 'Incorrect', icon: X, className: 'bg-danger/10 text-danger' }
}

function ReviewedQuestion({ question, number }: { question: AttemptQuestion; number: number }) {
  const outcome = outcomeOf(question)
  const correct = question.answer ?? []
  return (
    <li className="px-5 py-6 sm:px-7">
      <div className="flex items-center gap-2.5 text-[0.8125rem]">
        <span className="font-medium text-ink-muted tabular-nums">Question {number}</span>
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium', outcome.className)}>
          <outcome.icon aria-hidden className="size-3.5" strokeWidth={2.5} />
          {outcome.label}
        </span>
      </div>
      <p className="mt-2 text-[1rem] leading-relaxed font-medium text-ink">{question.prompt}</p>
      {question.code && <CodeBlock code={question.code} className="mt-3" />}
      <ul className="mt-4 space-y-1.5">
        {question.options.map((option) => {
          const chosen = question.selected.includes(option.key)
          const right = correct.includes(option.key)
          return (
            <li
              key={option.key}
              className={cn(
                'flex items-start gap-2.5 rounded-lg px-3 py-2 text-[0.9375rem] leading-snug',
                right ? 'bg-success/8 ring-1 ring-success/30' : chosen ? 'bg-danger/6 ring-1 ring-danger/25' : 'text-ink-muted',
              )}
            >
              <span aria-hidden className="mt-0.5 w-4 shrink-0">
                {right ? <Check className="size-4 text-success" strokeWidth={2.5} /> : chosen ? <X className="size-4 text-danger" strokeWidth={2.5} /> : null}
              </span>
              <span className={cn('min-w-0 flex-1', (right || chosen) && 'text-ink')}>{option.text}</span>
              <span className="shrink-0 text-[0.75rem] font-medium text-ink-muted">
                {chosen && right ? 'Your answer · correct' : chosen ? 'Your answer' : right ? 'Correct answer' : ''}
              </span>
            </li>
          )
        })}
      </ul>
      {question.explanation && (
        <div className="mt-4 rounded-xl bg-sunken/70 px-4 py-3 text-[0.9375rem] leading-relaxed">
          <p className="font-medium text-ink">Explanation</p>
          <p className="mt-1 text-ink-muted">{question.explanation}</p>
        </div>
      )}
      <p className="mt-3 text-[0.8125rem] text-ink-muted">
        Roadmap topic:{' '}
        <Link to={topicLink(question.topic)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          {question.topic.title}
        </Link>
      </p>
    </li>
  )
}

function Results({ review }: { review: AttemptReview }) {
  const { attempt, attemptNumber, revision } = review
  const [show, setShow] = useState<'all' | 'missed'>('all')
  const score = attempt.score!
  const notAnswered = attempt.questions.filter((q) => q.selected.length === 0).length
  const incorrect = score.total - score.correct - notAnswered

  // Topic by topic, within this attempt.
  const topics = new Map<string, { title: string; career: string; topicKey: string; correct: number; total: number }>()
  for (const q of attempt.questions) {
    const key = `${q.topic.career}/${q.topic.topicKey}`
    const entry = topics.get(key) ?? { ...q.topic, correct: 0, total: 0 }
    entry.total++
    if (q.isCorrect) entry.correct++
    topics.set(key, entry)
  }
  const missedCount = attempt.questions.filter((q) => !q.isCorrect).length
  const shown = attempt.questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => show === 'all' || !q.isCorrect)

  return (
    <div className="mx-auto max-w-[48rem]">
      <Breadcrumbs items={[{ label: 'Quizzes', to: routes.quizzes }, { label: 'Your results', to: routes.quizResults }, { label: attempt.quiz.title }]} />
      <h1 className="mt-6 text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">{attempt.quiz.title}</h1>
      <p className="mt-2 text-[0.9375rem] text-ink-muted">
        {attemptNumber ? `Attempt ${attemptNumber} · ` : ''}Submitted {formatDateTime(attempt.submittedAt!)}
      </p>

      <section aria-label="Score" className="card mt-8 p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-h2 font-semibold tracking-[-0.02em] text-ink tabular-nums">
              {score.correct} of {score.total} correct
            </p>
            <p className="mt-1 text-[0.9375rem] text-ink-muted">
              <span className="font-medium text-ink tabular-nums">{score.percent}%</span> ·{' '}
              {attempt.passed ? (
                <span className="font-medium text-success">Passed (pass mark {attempt.quiz.passingScore}%)</span>
              ) : (
                <span>Below the {attempt.quiz.passingScore}% pass mark this time</span>
              )}
            </p>
          </div>
          <dl className="flex gap-6 text-sm">
            <div>
              <dt className="text-ink-muted">Correct</dt>
              <dd className="font-semibold text-ink tabular-nums">{score.correct}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Incorrect</dt>
              <dd className="font-semibold text-ink tabular-nums">{incorrect}</dd>
            </div>
            {notAnswered > 0 && (
              <div>
                <dt className="text-ink-muted">Not answered</dt>
                <dd className="font-semibold text-ink tabular-nums">{notAnswered}</dd>
              </div>
            )}
          </dl>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink to={routes.quiz(attempt.quiz.slug)}>Retake quiz</ButtonLink>
          <ButtonLink to={routes.quizResults} variant="secondary">
            All your results
          </ButtonLink>
          {missedCount > 0 && (
            <ButtonLink to={assistantLink({ mode: 'revision', quizAttempt: attempt.id, prompt: 'Help me understand the questions I got wrong in this quiz.' })} variant="ghost">
              Ask the assistant about my mistakes
            </ButtonLink>
          )}
        </div>
      </section>

      <section aria-labelledby="by-topic" className="mt-10">
        <h2 id="by-topic" className="text-h3 font-semibold text-ink">
          By topic
        </h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {[...topics.values()].map((t) => (
            <li key={`${t.career}/${t.topicKey}`} className="flex items-center justify-between gap-4 py-3 text-[0.9375rem]">
              <Link to={topicLink(t)} className="min-w-0 truncate text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                {t.title}
              </Link>
              <span className={cn('shrink-0 tabular-nums', t.correct === t.total ? 'text-ink-muted' : 'font-medium text-ink')}>
                {t.correct} of {t.total}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {revision.length > 0 && (
        <section aria-labelledby="revise" className="mt-10">
          <h2 id="revise" className="text-h3 font-semibold text-ink">
            What to revise
          </h2>
          <p className="mt-1 text-[0.9375rem] text-ink-muted">Topics behind the questions you missed, with resources from the library.</p>
          <div className="mt-4 space-y-6">
            {revision.map((topic) => (
              <div key={`${topic.career}/${topic.topicKey}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-ink">
                    {topic.title} <span className="font-normal text-ink-muted">· {plural(topic.missed, 'question')} missed</span>
                  </h3>
                  <Link to={topicLink(topic)} className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    Open in roadmap
                  </Link>
                </div>
                {topic.resources.length > 0 ? (
                  <ul className="card mt-2 divide-y divide-line overflow-hidden">
                    {topic.resources.map((resource) => (
                      <ResourceRow key={resource.slug} resource={resource} compact />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-ink-muted">The roadmap topic explains the key concepts to go over.</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="answers" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="answers" className="text-h3 font-semibold text-ink">
            Questions and explanations
          </h2>
          {missedCount > 0 && (
            <ChipGroup
              label="Show"
              options={[
                { value: 'all', label: `All ${score.total}` },
                { value: 'missed', label: `To review (${missedCount})` },
              ]}
              value={show}
              onChange={(value) => setShow(value as 'all' | 'missed')}
            />
          )}
        </div>
        <ol className="card mt-4 divide-y divide-line overflow-hidden">
          {shown.map(({ q, n }) => (
            <ReviewedQuestion key={q.key} question={q} number={n} />
          ))}
        </ol>
      </section>
    </div>
  )
}

/** One past attempt: score, topic results, what to revise and every question with its explanation. */
export function AttemptReviewPage() {
  const { id = '' } = useParams()
  const review = useQuery(id, (signal) => quizzesApi.attempt(id, signal))
  usePageTitle(review.data ? `${review.data.attempt.quiz.title} results` : 'Quiz results')

  return (
    <PageShell>
      {review.status === 'error' ? (
        review.error.status === 404 ? (
          <div className="mx-auto max-w-[46rem] text-center">
            <h1 className="text-h2 font-semibold text-ink">We couldn’t find that attempt</h1>
            <p className="mt-2 text-ink-muted">It may have been discarded before it was submitted.</p>
            <ButtonLink to={routes.quizResults} className="mt-6">
              Your results
            </ButtonLink>
          </div>
        ) : (
          <LoadError title="Your results didn’t load" message={review.error.message} onRetry={review.retry} />
        )
      ) : !review.data ? (
        <div aria-busy className="mx-auto max-w-[48rem] animate-pulse space-y-4">
          <div className="h-9 w-3/4 rounded-lg bg-sunken" />
          <div className="card h-40" />
          <div className="card h-72" />
        </div>
      ) : review.data.attempt.status !== 'submitted' ? (
        <div className="mx-auto max-w-[46rem] text-center">
          <h1 className="text-h2 font-semibold text-ink">This attempt hasn’t been submitted yet</h1>
          <p className="mt-2 text-ink-muted">Your answers are saved. Pick up where you left off and submit to see your results.</p>
          <ButtonLink to={routes.quiz(review.data.attempt.quiz.slug)} className="mt-6">
            Resume quiz
          </ButtonLink>
        </div>
      ) : (
        <Results review={review.data} />
      )}
    </PageShell>
  )
}
