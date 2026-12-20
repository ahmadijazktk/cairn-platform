import { Play, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { formatDate, kindLabels, levelLabels, plural, topicLink } from './quizMeta'
import { quizzesApi } from './quizzesApi'
import { QuizRunner } from './QuizRunner'
import type { Attempt, QuizDetail, QuizProgress } from './types'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-label font-medium text-ink-muted uppercase">{label}</dt>
      <dd className="mt-1 font-medium text-ink tabular-nums">{value}</dd>
    </div>
  )
}

function PreviousResults({ progress }: { progress: QuizProgress }) {
  if (!progress.latest) return null
  return (
    <section aria-labelledby="previous-results" className="mt-8 border-t border-line pt-6">
      <h2 id="previous-results" className="text-sm font-semibold text-ink">
        Your results so far
      </h2>
      <p className="mt-2 text-[0.9375rem] text-ink-muted">
        {plural(progress.attempts, 'attempt')} · best score <span className="font-medium text-ink tabular-nums">{progress.best}%</span> · latest{' '}
        <span className="font-medium text-ink tabular-nums">{progress.latest.percent}%</span> on {formatDate(progress.latest.submittedAt)}
        {progress.passed && <span className="font-medium text-success"> · Passed</span>}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link to={routes.quizAttempt(progress.latest.id)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Review latest attempt
        </Link>
        <Link to={routes.quizResults} className="text-ink-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
          All your results
        </Link>
      </div>
    </section>
  )
}

function QuizIntro({
  quiz,
  progress,
  busy,
  error,
  onStart,
  onRestart,
}: {
  quiz: QuizDetail
  progress: QuizProgress | null
  busy: boolean
  error: string | null
  onStart: () => void
  onRestart: () => void
}) {
  const resuming = Boolean(progress?.inProgressId)
  const taken = (progress?.attempts ?? 0) > 0
  return (
    <div className="mx-auto max-w-[46rem]">
      <Breadcrumbs items={[{ label: 'Quizzes', to: routes.quizzes }, { label: quiz.title }]} />
      <p className="mt-6 text-[0.8125rem] font-medium text-ink-muted">
        {kindLabels[quiz.kind]}
        {quiz.stage && <> · {quiz.stage.title}</>}
      </p>
      <h1 className="mt-1 text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">{quiz.title}</h1>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-muted md:text-base">{quiz.description}</p>

      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Fact label="Questions" value={String(quiz.questionCount)} />
        <Fact label="Time" value={`About ${quiz.minutes} min`} />
        <Fact label="Pass mark" value={`${quiz.passingScore}%`} />
        <Fact label="Level" value={levelLabels[quiz.difficulty]} />
      </dl>

      <div className="card mt-8 p-5 sm:p-7">
        <h2 className="text-sm font-semibold text-ink">Before you start</h2>
        <ul className="mt-3 space-y-2">
          {quiz.instructions.map((line) => (
            <li key={line} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
              <span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-lavender" />
              {line}
            </li>
          ))}
        </ul>
        {error && (
          <FormAlert tone="error" className="mt-5">
            {error}
          </FormAlert>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={onStart} disabled={busy}>
            {busy ? <Spinner /> : <Play aria-hidden />}
            {resuming ? 'Resume quiz' : taken ? 'Retake quiz' : 'Start quiz'}
          </Button>
          {resuming && (
            <Button variant="ghost" onClick={onRestart} disabled={busy}>
              <RotateCcw aria-hidden />
              Start over
            </Button>
          )}
        </div>
        {resuming && <p className="mt-3 text-[0.8125rem] text-ink-muted">You have an unfinished attempt. Your saved answers will be restored.</p>}
      </div>

      <section aria-labelledby="quiz-topics" className="mt-8">
        <h2 id="quiz-topics" className="text-sm font-semibold text-ink">
          Roadmap topics covered
        </h2>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {quiz.topics.map((topic) => (
            <li key={`${topic.career}/${topic.topicKey}`}>
              <Link to={topicLink(topic)} className="inline-block rounded-md bg-sunken px-2 py-1 text-[0.8125rem] font-medium text-ink hover:bg-ink/10">
                {topic.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {progress && <PreviousResults progress={progress} />}
    </div>
  )
}

/** A quiz's instructions and the learner's results, then the quiz itself. */
export function QuizPage() {
  const { slug = '' } = useParams()
  const detail = useQuery(slug, (signal) => quizzesApi.detail(slug, signal))
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  usePageTitle(detail.data ? detail.data.quiz.title : 'Quiz')

  async function start(restart = false) {
    setBusy(true)
    setError(null)
    try {
      const inProgress = detail.data?.progress?.inProgressId
      if (restart && inProgress) await quizzesApi.discard(inProgress)
      const result = await quizzesApi.start(slug)
      setAttempt(result.attempt)
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The quiz could not be started. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell>
      {detail.status === 'error' ? (
        detail.error.status === 404 ? (
          <div className="mx-auto max-w-[46rem] text-center">
            <h1 className="text-h2 font-semibold text-ink">This quiz isn’t available</h1>
            <p className="mt-2 text-ink-muted">It may have been retired. Your past attempts are still in your results.</p>
            <div className="mt-6 flex justify-center gap-3">
              <ButtonLink to={routes.quizzes}>Browse quizzes</ButtonLink>
              <ButtonLink to={routes.quizResults} variant="secondary">
                Your results
              </ButtonLink>
            </div>
          </div>
        ) : (
          <LoadError title="The quiz didn’t load" message={detail.error.message} onRetry={detail.retry} />
        )
      ) : !detail.data ? (
        <div aria-busy className="mx-auto max-w-[46rem] animate-pulse space-y-4">
          <div className="h-4 w-40 rounded bg-sunken" />
          <div className="h-9 w-3/4 rounded-lg bg-sunken" />
          <div className="card h-56" />
        </div>
      ) : attempt ? (
        <QuizRunner
          attempt={attempt}
          onExit={() => {
            setAttempt(null)
            detail.retry()
          }}
        />
      ) : (
        <QuizIntro
          quiz={detail.data.quiz}
          progress={detail.data.progress}
          busy={busy}
          error={error}
          onStart={() => void start()}
          onRestart={() => void start(true)}
        />
      )}
    </PageShell>
  )
}
