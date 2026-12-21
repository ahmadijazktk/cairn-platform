import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Clock, Eye, Flag, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { AnswerInput, type Draft, ExerciseHeader, ExercisePrompt, FeedbackPanel, Hints, RevealPanel } from './ExerciseParts'
import { codeAnswerTypes, isUnanswered, practiceApi, practiceRoutes } from './practiceApi'
import type { Answer, Exercise, SessionView } from './types'

const message = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')

function initialDraft(e: Exercise, a: Answer | undefined): Draft {
  const code = a?.code || (codeAnswerTypes.has(e.type) && e.starterCode ? e.starterCode : '')
  const text = a?.text || (e.type === 'mini-challenge' && e.language && e.starterCode ? e.starterCode : '')
  return { choices: a?.choices ?? [], text, code }
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/* ---------- The question navigator ---------- */

function Navigator({ view, index, onGo }: { view: SessionView; index: number; onGo: (i: number) => void }) {
  return (
    <ol className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0" aria-label="Questions">
      {view.exercises.map((e, i) => {
        const a = view.answers.find((x) => x.exerciseKey === e.key)
        const status = a?.result?.status
        return (
          <li key={e.key} className="shrink-0">
            <button
              type="button"
              onClick={() => onGo(i)}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`Question ${i + 1}${a?.submittedAt ? `, ${status === 'ungraded' ? 'not marked yet' : (status ?? 'submitted')}` : ', not answered'}${a?.flagged ? ', marked for review' : ''}`}
              className={cn(
                'relative grid size-9 place-items-center rounded-md font-mono text-[0.8125rem] transition-[background-color,box-shadow,color]',
                i === index ? 'ring-2 ring-ink' : 'ring-1 ring-line hover:ring-line-strong',
                status === 'correct'
                  ? 'bg-success/15 text-ink'
                  : status === 'partial'
                    ? 'bg-accent/15 text-ink'
                    : status === 'incorrect'
                      ? 'bg-danger/12 text-ink'
                      : a?.submittedAt
                        ? 'bg-ink/10 text-ink'
                        : 'bg-surface text-ink-muted',
              )}
            >
              {i + 1}
              {a?.flagged && <span aria-hidden className="absolute -top-1 -right-1 size-2.5 rounded-full bg-lavender ring-2 ring-canvas" />}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function Legend() {
  const item = (cls: string, label: string) => (
    <li className="flex items-center gap-2">
      <span aria-hidden className={cn('size-3 rounded-sm ring-1 ring-line', cls)} />
      {label}
    </li>
  )
  return (
    <ul className="mt-4 hidden space-y-1.5 text-[0.75rem] text-ink-muted lg:block">
      {item('bg-success/15', 'Correct')}
      {item('bg-accent/15', 'Partly right')}
      {item('bg-danger/12', 'Not quite')}
      {item('bg-ink/10', 'Submitted, not marked')}
      <li className="flex items-center gap-2">
        <span aria-hidden className="ml-0.5 size-2.5 rounded-full bg-lavender" />
        Marked for review
      </li>
    </ul>
  )
}

/* ---------- The workspace ---------- */

function Workspace({ initial }: { initial: SessionView }) {
  const navigate = useNavigate()
  const [view, setView] = useState(initial)
  const id = view.session.id
  const done = view.session.status === 'completed'
  const [index, setIndex] = useState(Math.min(initial.session.current, initial.exercises.length - 1))
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(initial.exercises.map((e) => [e.key, initialDraft(e, initial.answers.find((a) => a.exerciseKey === e.key))])),
  )
  const [busy, setBusy] = useState<'submit' | 'hint' | 'regrade' | 'finish' | 'solution' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<Record<string, string | null>>({})
  const [dialog, setDialog] = useState<'solution' | 'finish' | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'failed'>('saved')

  const exercise = view.exercises[index]!
  const answer = view.answers.find((a) => a.exerciseKey === exercise.key)!
  const draft = drafts[exercise.key]!
  const locked = done || Boolean(answer.submittedAt)
  const answered = view.answers.filter((a) => a.submittedAt).length

  /* Time on each question, sent with saves. */
  const enteredAt = useRef(0)
  const takeSeconds = useCallback(() => {
    const at = Date.now()
    const seconds = enteredAt.current ? Math.round((at - enteredAt.current) / 1000) : 0
    enteredAt.current = at
    return Math.min(seconds, 3600)
  }, [])
  useEffect(() => {
    enteredAt.current = Date.now()
  }, [])

  /* Drafts save a moment after typing stops, and on leaving. */
  const dirty = useRef(new Set<string>())
  const timer = useRef<number | undefined>(undefined)
  const draftsRef = useRef(drafts)
  useEffect(() => {
    draftsRef.current = drafts
  })
  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const keys = [...dirty.current]
    dirty.current.clear()
    if (!keys.length) return
    setSaveState('saving')
    try {
      for (const key of keys) await practiceApi.saveDraft(id, { answer: { key, ...draftsRef.current[key] } })
      setSaveState('saved')
    } catch {
      for (const key of keys) dirty.current.add(key)
      setSaveState('failed')
    }
  }, [id])
  useEffect(() => () => void flush(), [flush])

  const change = (next: Draft) => {
    if (locked) return
    setDrafts((d) => ({ ...d, [exercise.key]: next }))
    dirty.current.add(exercise.key)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 1200)
  }

  const go = (i: number) => {
    if (i === index || i < 0 || i >= view.exercises.length) return
    const seconds = takeSeconds()
    void flush()
    setIndex(i)
    setError(null)
    if (!done) practiceApi.saveDraft(id, { current: i, answer: { key: exercise.key, seconds } }).catch(() => undefined)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateExercise = (e: Exercise, a?: Answer) =>
    setView((v) => ({
      ...v,
      exercises: v.exercises.map((x) => (x.key === e.key ? e : x)),
      answers: a ? v.answers.map((x) => (x.exerciseKey === a.exerciseKey ? a : x)) : v.answers,
      session: a && !answer.submittedAt && a.submittedAt ? { ...v.session, answered: v.session.answered + 1 } : v.session,
    }))

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>) => {
    if (busy) return
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(message(err))
      // A session that ended elsewhere (time ran out): reload it.
      if (err instanceof ApiError && err.code === 'SESSION_COMPLETED') setView(await practiceApi.session(id))
    } finally {
      setBusy(null)
    }
  }

  const submit = () =>
    run('submit', async () => {
      if (isUnanswered(exercise.type, draft)) {
        setError(exercise.type === 'single-choice' || exercise.type === 'true-false' || exercise.type === 'multi-choice' ? 'Choose an answer first.' : 'Write your answer first.')
        return
      }
      dirty.current.delete(exercise.key)
      const r = await practiceApi.submit(id, exercise.key, { ...draft, seconds: takeSeconds() })
      updateExercise(r.exercise, r.answer)
      setProblems((p) => ({ ...p, [exercise.key]: r.problem }))
    })

  const hint = () =>
    run('hint', async () => {
      const r = await practiceApi.hint(id, exercise.key)
      updateExercise({ ...exercise, hints: r.hints }, { ...answer, hintsShown: r.hints.length })
    })

  const reveal = () =>
    run('solution', async () => {
      const r = await practiceApi.solution(id, exercise.key)
      updateExercise(r.exercise, { ...answer, solutionShown: true })
      setDialog(null)
    })

  const regrade = () =>
    run('regrade', async () => {
      const r = await practiceApi.regrade(id, exercise.key)
      updateExercise(r.exercise, r.answer)
      setProblems((p) => ({ ...p, [exercise.key]: r.problem }))
    })

  const toggleFlag = () => {
    const flagged = !answer.flagged
    updateExercise(exercise, { ...answer, flagged })
    practiceApi.saveDraft(id, { answer: { key: exercise.key, flagged } }).catch(() => updateExercise(exercise, { ...answer, flagged: !flagged }))
  }

  const finish = useCallback(async () => {
    await flush()
    const next = await practiceApi.finish(id)
    setView(next)
    setDialog(null)
    setIndex(0)
    window.scrollTo({ top: 0 })
  }, [flush, id])

  /* The clock, for timed sessions. Time running out finishes the session. */
  const deadline = view.session.deadlineAt ? new Date(view.session.deadlineAt).getTime() : null
  const expiring = useRef(false)
  useEffect(() => {
    if (!deadline || done) return
    const t = window.setInterval(() => {
      const at = Date.now()
      setNow(at)
      if (at >= deadline && !expiring.current) {
        expiring.current = true
        void finish().catch(() => {
          expiring.current = false
        })
      }
    }, 1000)
    return () => window.clearInterval(t)
  }, [deadline, done, finish])
  const remaining = deadline ? deadline - now : null

  const flaggedCount = view.answers.filter((a) => a.flagged && !a.submittedAt).length
  const unanswered = view.exercises.length - answered

  return (
    <div className="min-h-full">
      {/* Session bar */}
      <div className="sticky top-14 z-20 bg-ink text-canvas lg:top-0">
        <div className="mx-auto flex w-full max-w-[84rem] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6 lg:px-10">
          <Link to={practiceRoutes.set(view.session.setId)} className="inline-flex items-center gap-1.5 text-sm text-canvas/75 hover:text-canvas">
            <ArrowLeft aria-hidden className="size-4" />
            <span className="sr-only sm:not-sr-only">Set</span>
          </Link>
          <p className="min-w-0 flex-1 truncate text-[0.9375rem] font-medium">{view.session.title}</p>
          <p className="text-[0.8125rem] text-canvas/75" aria-live="polite">
            {answered}/{view.exercises.length} answered
          </p>
          {remaining !== null && !done && (
            <p className={cn('inline-flex items-center gap-1.5 font-mono text-sm tabular-nums', remaining < 60_000 ? 'text-[#f3b4a8]' : 'text-canvas')} aria-label="Time left">
              <Clock aria-hidden className="size-4" />
              {formatClock(remaining)}
            </p>
          )}
          {!done ? (
            <button type="button" onClick={() => setDialog('finish')} className="rounded-full bg-canvas px-4 py-1.5 text-sm font-medium text-ink hover:bg-canvas/90">
              Finish
            </button>
          ) : (
            <span className="rounded-full bg-lavender/25 px-3 py-1 text-[0.8125rem] font-medium text-canvas">Review</span>
          )}
        </div>
        <div className="h-0.5 bg-canvas/10" aria-hidden>
          <div className="h-full bg-lavender transition-[width] duration-500" style={{ width: `${(answered / view.exercises.length) * 100}%` }} />
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[84rem] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Navigator view={view} index={index} onGo={go} />
          <Legend />
          {!done && saveState !== 'saved' && (
            <p className={cn('mt-3 text-[0.75rem]', saveState === 'failed' ? 'text-danger' : 'text-ink-muted')} role="status">
              {saveState === 'saving' ? 'Saving…' : 'Not saved. Check your connection.'}
            </p>
          )}
        </aside>

        <div className="min-w-0 max-w-[50rem]">
          {done && <SessionSummary view={view} onAgain={async () => navigate(practiceRoutes.session((await practiceApi.start(view.session.setId, true)).sessionId))} />}

          <article aria-labelledby="question-title">
            <div id="question-title">
              <ExerciseHeader exercise={exercise} index={index} total={view.exercises.length} />
            </div>
            <ExercisePrompt exercise={exercise} />

            <div className="mt-6 space-y-5">
              {!locked && <Hints exercise={exercise} onNext={hint} pending={busy === 'hint'} disabled={locked} />}
              <AnswerInput exercise={exercise} draft={draft} onChange={change} locked={locked} result={answer.result} />
            </div>

            {error && (
              <FormAlert tone="error" className="mt-4">
                {error}
              </FormAlert>
            )}

            {!locked && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button onClick={submit} disabled={busy !== null} aria-busy={busy === 'submit' || undefined}>
                  {busy === 'submit' && <Spinner />}
                  {busy === 'submit' ? (codeAnswerTypes.has(exercise.type) || !['single-choice', 'multi-choice', 'true-false', 'predict-output'].includes(exercise.type) ? 'Marking…' : 'Checking…') : 'Submit answer'}
                </Button>
                <Button variant="ghost" onClick={toggleFlag} aria-pressed={answer.flagged}>
                  {answer.flagged ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
                  {answer.flagged ? 'Marked for review' : 'Mark for review'}
                </Button>
                {!answer.solutionShown && (
                  <Button variant="ghost" onClick={() => setDialog('solution')}>
                    <Eye aria-hidden />
                    Show solution
                  </Button>
                )}
              </div>
            )}

            {answer.solutionShown && !answer.submittedAt && !done && (
              <p className="mt-4 text-[0.8125rem] text-ink-muted">You can still answer. It will count as one to review again.</p>
            )}

            {answer.submittedAt && (
              <div className="mt-8">
                <FeedbackPanel exercise={exercise} answer={answer} problem={problems[exercise.key] ?? null} onRegrade={regrade} regrading={busy === 'regrade'} />
              </div>
            )}
            {done && !answer.submittedAt && <p className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">You didn’t answer this one.</p>}
            {exercise.reveal && (locked || answer.solutionShown) && (
              <div className="mt-6">
                <RevealPanel exercise={exercise} />
              </div>
            )}
          </article>

          <nav aria-label="Question navigation" className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0}>
              <ArrowLeft aria-hidden />
              Previous
            </Button>
            {index < view.exercises.length - 1 ? (
              <Button variant="secondary" onClick={() => go(index + 1)}>
                Next
                <ArrowRight aria-hidden />
              </Button>
            ) : (
              !done && (
                <Button onClick={() => setDialog('finish')}>
                  <Flag aria-hidden />
                  Finish session
                </Button>
              )
            )}
          </nav>
        </div>
      </div>

      <Dialog open={dialog === 'solution'} onClose={() => setDialog(null)} title="Show the solution?" description="You’ll see the answer and explanation. You can still answer afterwards, but it will count as a question to review again, not one you knew.">
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Keep trying
          </Button>
          <Button onClick={reveal} disabled={busy === 'solution'}>
            {busy === 'solution' && <Spinner />}
            Show solution
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={dialog === 'finish'}
        onClose={() => setDialog(null)}
        title="Finish this session?"
        description={
          unanswered > 0
            ? `${unanswered} question${unanswered === 1 ? ' is' : 's are'} not answered${flaggedCount ? `, including ${flaggedCount} you marked for review` : ''}. Finished sessions can be reviewed but not changed.`
            : 'Finished sessions can be reviewed but not changed.'
        }
      >
        {error && dialog === 'finish' && (
          <FormAlert tone="error" className="mt-4">
            {error}
          </FormAlert>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Keep practising
          </Button>
          <Button onClick={() => run('finish', finish)} disabled={busy === 'finish'}>
            {busy === 'finish' && <Spinner />}
            Finish
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

function SessionSummary({ view, onAgain }: { view: SessionView; onAgain: () => Promise<void> }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const s = view.session
  const ungraded = s.answered - s.graded
  return (
    <section aria-label="Session results" className="mb-10 border-b border-line pb-8">
      <p className="text-[0.75rem] font-semibold tracking-wide text-ink-muted uppercase">Session finished</p>
      <div className="mt-3 flex flex-wrap items-end gap-x-10 gap-y-4">
        <p>
          <span className="block text-[2.75rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{s.scorePercent === null ? '—' : `${s.scorePercent}%`}</span>
          <span className="mt-1 block text-sm text-ink-muted">score on marked answers</span>
        </p>
        <dl className="grid grid-cols-3 gap-x-8 gap-y-1 text-sm">
          <dt className="text-ink-muted">Answered</dt>
          <dt className="text-ink-muted">Fully right</dt>
          <dt className="text-ink-muted">Not marked</dt>
          <dd className="text-lg font-semibold text-ink tabular-nums">
            {s.answered}/{view.exercises.length}
          </dd>
          <dd className="text-lg font-semibold text-ink tabular-nums">{s.correct}</dd>
          <dd className="text-lg font-semibold text-ink tabular-nums">{ungraded}</dd>
        </dl>
      </div>
      <p className="mt-4 max-w-[40rem] text-[0.875rem] leading-relaxed text-ink-muted">
        Go through each question below to see the feedback and explanations. Topics you missed come back for review on your Practice page.
      </p>
      {error && (
        <FormAlert tone="error" className="mt-4">
          {error}
        </FormAlert>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={pending}
          onClick={async () => {
            setPending(true)
            setError(null)
            try {
              await onAgain()
            } catch (err) {
              setError(message(err))
              setPending(false)
            }
          }}
        >
          {pending ? <Spinner /> : <RotateCw aria-hidden />}
          Practise this set again
        </Button>
        <ButtonLink variant="ghost" to={practiceRoutes.home}>
          Back to Practice
        </ButtonLink>
      </div>
    </section>
  )
}

export function SessionPage() {
  const { id = '' } = useParams()
  const { status, data, error, retry } = useQuery(`practice-session:${id}`, (signal) => practiceApi.session(id, signal))
  usePageTitle(data?.session.title ?? 'Practice session')

  if (status === 'loading' || (data && data.session.id !== id))
    return (
      <PageShell>
        <div role="status" aria-label="Loading the session" className="animate-pulse space-y-5">
          <div className="h-10 rounded-lg bg-sunken" />
          <div className="h-8 w-2/3 rounded-lg bg-sunken" />
          <div className="h-72 rounded-xl bg-sunken" />
        </div>
      </PageShell>
    )
  if (status === 'error' || !data)
    return (
      <PageShell>
        <LoadError title={error?.status === 404 ? 'This session isn’t available' : 'The session couldn’t load'} message={error?.message ?? 'Please try again.'} onRetry={retry} />
      </PageShell>
    )
  return <Workspace key={id} initial={data} />
}
