import { ArrowLeft, ArrowRight, Check, CircleAlert, ListChecks } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { CodeBlock } from './CodeBlock'
import { plural } from './quizMeta'
import { quizzesApi } from './quizzesApi'
import type { AnswerSheet, Attempt, AttemptQuestion } from './types'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/**
 * Keeps the answer sheet saved on the server shortly after each change, one
 * request at a time, so an interrupted quiz can be resumed where it was left.
 */
function useAutosave(attemptId: string, sheet: AnswerSheet, onGone: () => void) {
  const [state, setState] = useState<SaveState>('idle')
  const latest = useRef(sheet)
  const dirty = useRef(false)
  const inflight = useRef<Promise<void> | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const first = useRef(true)

  const flush = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current)
    if (inflight.current) await inflight.current
    if (!dirty.current) return
    dirty.current = false
    setState('saving')
    inflight.current = quizzesApi.save(attemptId, latest.current).then(
      () => setState(dirty.current ? 'saving' : 'saved'),
      (error: unknown) => {
        if (error instanceof ApiError && (error.status === 409 || error.status === 404)) return onGone()
        dirty.current = true
        setState('error')
      },
    )
    await inflight.current
    inflight.current = null
  }, [attemptId, onGone])

  useEffect(() => {
    latest.current = sheet
    if (first.current) {
      first.current = false
      return
    }
    dirty.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 600)
  }, [sheet, flush])

  // Warn before closing the tab while a change has not reached the server yet.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current || inflight.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.clearTimeout(timer.current)
      // Leaving the quiz inside the app: send the last change rather than drop it.
      if (dirty.current) void quizzesApi.save(attemptId, latest.current).catch(() => undefined)
    }
  }, [attemptId])

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current)
    dirty.current = false
  }, [])

  return { state, flush, cancel }
}

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === 'idle') return null
  if (state === 'error')
    return (
      <span className="inline-flex items-center gap-1.5 text-danger">
        <CircleAlert aria-hidden className="size-3.5" />
        Not saved.{' '}
        <button type="button" onClick={onRetry} className="underline underline-offset-4">
          Try again
        </button>
      </span>
    )
  return <span>{state === 'saving' ? 'Saving…' : 'Answers saved'}</span>
}

function QuestionView({
  question,
  number,
  selected,
  onChange,
}: {
  question: AttemptQuestion
  number: number
  selected: string[]
  onChange: (selected: string[]) => void
}) {
  const multiple = question.type === 'multiple'
  const toggle = (key: string) =>
    multiple ? onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]) : onChange([key])

  return (
    <fieldset className="min-w-0">
      <legend className="text-[1.0625rem] leading-relaxed font-medium text-ink sm:text-lg">
        <span className="sr-only">Question {number}: </span>
        {question.prompt}
      </legend>
      {multiple && <p className="mt-1.5 text-sm text-ink-muted">Select all that apply.</p>}
      {question.code && <CodeBlock code={question.code} className="mt-4" />}
      <div className="mt-5 space-y-2.5">
        {question.options.map((option) => {
          const checked = selected.includes(option.key)
          return (
            <label
              key={option.key}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3.5 text-[0.9375rem] leading-snug ring-1 transition-colors duration-150',
                checked ? 'bg-lavender/10 ring-2 ring-lavender' : 'bg-surface ring-line hover:ring-line-strong',
              )}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`question-${question.key}`}
                value={option.key}
                checked={checked}
                onChange={() => toggle(option.key)}
                className="mt-0.5 size-4 shrink-0 accent-ink"
              />
              <span className="text-ink">{option.text}</span>
            </label>
          )
        })}
      </div>
      {selected.length > 0 && (
        <button type="button" onClick={() => onChange([])} className="mt-3 text-sm text-ink-muted underline underline-offset-4 hover:text-ink">
          Clear answer
        </button>
      )}
    </fieldset>
  )
}

/** Answering a quiz: one question at a time, free navigation, a review of the sheet, then a confirmed submission. */
export function QuizRunner({ attempt, onExit }: { attempt: Attempt; onExit: () => void }) {
  const navigate = useNavigate()
  const questions = attempt.questions
  const [sheet, setSheet] = useState<AnswerSheet>(() =>
    Object.fromEntries(questions.filter((q) => q.selected.length).map((q) => [q.key, q.selected])),
  )
  const [index, setIndex] = useState(() => {
    const firstOpen = questions.findIndex((q) => !q.selected.length)
    return firstOpen === -1 ? 0 : firstOpen
  })
  const [reviewing, setReviewing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const openReview = useCallback(() => navigate(routes.quizAttempt(attempt.id), { replace: true }), [navigate, attempt.id])
  const autosave = useAutosave(attempt.id, sheet, openReview)

  const answered = questions.filter((q) => (sheet[q.key] ?? []).length > 0).length
  const unanswered = questions.length - answered
  const question = questions[index]!

  const goTo = (i: number) => {
    setReviewing(false)
    setIndex(i)
    headingRef.current?.focus()
  }

  async function submit() {
    setSubmitting(true)
    setSubmitError(null)
    autosave.cancel()
    try {
      await quizzesApi.submit(attempt.id, sheet)
      navigate(routes.quizAttempt(attempt.id), { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) return openReview()
      setSubmitError(error instanceof ApiError ? error.message : 'Your answers could not be submitted. Please try again.')
      setSubmitting(false)
      setConfirming(false)
    }
  }

  return (
    <div className="mx-auto max-w-[46rem]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onExit} className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft aria-hidden className="size-4" />
          Quiz details
        </button>
        <p className="text-[0.8125rem] text-ink-muted" aria-live="polite">
          <SaveStatus state={autosave.state} onRetry={() => void autosave.flush()} />
        </p>
      </div>

      <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-[1.5rem] leading-tight font-semibold tracking-[-0.02em] text-ink outline-none md:text-[1.75rem]">
        {attempt.quiz.title}
      </h1>

      {/* Progress: how far through, and which questions still need an answer. */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between text-[0.8125rem] text-ink-muted">
          <span>{reviewing ? 'Reviewing your answers' : `Question ${index + 1} of ${questions.length}`}</span>
          <span className="tabular-nums">
            {answered} of {questions.length} answered
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sunken" aria-hidden>
          <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
        <nav aria-label="Questions" className="mt-4">
          <ol className="flex flex-wrap gap-1.5">
            {questions.map((q, i) => {
              const done = (sheet[q.key] ?? []).length > 0
              const current = !reviewing && i === index
              return (
                <li key={q.key}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={current ? 'step' : undefined}
                    aria-label={`Question ${i + 1}, ${done ? 'answered' : 'not answered'}`}
                    className={cn(
                      'flex size-9 items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors',
                      done ? 'bg-ink text-canvas hover:bg-ink/85' : 'bg-surface text-ink-muted ring-1 ring-line hover:ring-line-strong',
                      current && 'ring-2 ring-lavender ring-offset-2 ring-offset-canvas',
                    )}
                  >
                    {i + 1}
                  </button>
                </li>
              )
            })}
            <li>
              <button
                type="button"
                onClick={() => setReviewing(true)}
                aria-current={reviewing ? 'step' : undefined}
                className={cn(
                  'flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink ring-1 ring-line hover:ring-line-strong',
                  reviewing && 'ring-2 ring-lavender',
                )}
              >
                <ListChecks aria-hidden className="size-4" />
                Review
              </button>
            </li>
          </ol>
        </nav>
      </div>

      {submitError && (
        <FormAlert tone="error" title="Not submitted" className="mt-6">
          {submitError}
        </FormAlert>
      )}

      {!reviewing ? (
        <div className="card mt-6 p-5 sm:p-7">
          <QuestionView
            key={question.key}
            question={question}
            number={index + 1}
            selected={sheet[question.key] ?? []}
            onChange={(selected) => setSheet((current) => ({ ...current, [question.key]: selected }))}
          />
          <div className="mt-7 flex items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="secondary" disabled={index === 0} onClick={() => goTo(index - 1)}>
              <ArrowLeft aria-hidden />
              Previous
            </Button>
            {index < questions.length - 1 ? (
              <Button onClick={() => goTo(index + 1)}>
                Next
                <ArrowRight aria-hidden />
              </Button>
            ) : (
              <Button onClick={() => setReviewing(true)}>
                Review answers
                <ArrowRight aria-hidden />
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6">
          {unanswered > 0 ? (
            <FormAlert tone="info" title={`${plural(unanswered, 'question')} not answered yet`}>
              You can still answer {unanswered === 1 ? 'it' : 'them'}. Unanswered questions are marked as incorrect when you submit.
            </FormAlert>
          ) : (
            <FormAlert tone="success" title="Every question has an answer">
              Check anything you’re unsure about, then submit when you’re ready.
            </FormAlert>
          )}
          <ol className="card mt-4 divide-y divide-line overflow-hidden">
            {questions.map((q, i) => {
              const selected = sheet[q.key] ?? []
              const texts = q.options.filter((o) => selected.includes(o.key)).map((o) => o.text)
              return (
                <li key={q.key} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                  <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums', selected.length ? 'bg-ink text-canvas' : 'ring-1 ring-line-strong text-ink-muted')}>
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[0.9375rem] text-ink">{q.prompt}</p>
                    <p className={cn('mt-1 text-[0.8125rem]', selected.length ? 'text-ink-muted' : 'font-medium text-lavender-ink')}>
                      {selected.length ? `Your answer: ${texts.join('; ')}` : 'Not answered'}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => goTo(i)}>
                    {selected.length ? 'Change' : 'Answer'}
                  </Button>
                </li>
              )
            })}
          </ol>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => goTo(questions.length - 1)}>
              <ArrowLeft aria-hidden />
              Back to questions
            </Button>
            <Button onClick={() => setConfirming(true)}>
              <Check aria-hidden />
              Submit answers
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={confirming}
        onClose={() => !submitting && setConfirming(false)}
        title="Submit your answers?"
        description={
          unanswered > 0
            ? `You’ve answered ${answered} of ${questions.length} questions. The ${plural(unanswered, 'unanswered question')} will be marked as incorrect.`
            : `You’ve answered all ${questions.length} questions.`
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">Answers can’t be changed after submitting, but you can retake the quiz as often as you like.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={submitting} onClick={() => setConfirming(false)}>
            Keep working
          </Button>
          <Button disabled={submitting} onClick={() => void submit()}>
            {submitting ? <Spinner /> : <Check aria-hidden />}
            {submitting ? 'Submitting…' : 'Submit'}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
