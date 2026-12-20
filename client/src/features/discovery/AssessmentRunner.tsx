import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { FormAlert, Spinner, TextAreaField } from '@/components/ui/Form'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { discoveryApi } from './discoveryApi'
import type { Answers, Assessment, CareerResult, Question, Questionnaire } from './types'

const asList = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : [])

/** What's missing on a step before moving on, in the learner's words. */
function stepProblems(questions: Question[], answers: Answers) {
  const problems: Record<string, string> = {}
  for (const q of questions) {
    const v = asList(answers[q.key])
    if (q.type === 'text') continue
    if (q.required && v.length === 0) problems[q.key] = q.type === 'multi' ? 'Choose at least one.' : 'Choose one option.'
    else if (q.type === 'multi' && q.min && v.length > 0 && v.length < q.min) problems[q.key] = `Choose at least ${q.min}.`
  }
  return problems
}

function QuestionField({ question, value, error, onChange }: { question: Question; value: string | string[] | undefined; error?: string; onChange: (v: string | string[]) => void }) {
  const id = `q-${question.key}`
  if (question.type === 'text')
    return (
      <TextAreaField
        label={question.prompt}
        hint={question.help}
        optional={!question.required}
        maxLength={question.maxLength ?? 300}
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        className="[&_textarea]:min-h-20"
      />
    )

  const chosen = asList(value)
  const multi = question.type === 'multi'
  const full = multi && question.max !== undefined && chosen.length >= question.max
  return (
    <fieldset aria-describedby={`${id}-help`} aria-invalid={error ? true : undefined}>
      <legend className="font-semibold tracking-[-0.015em] text-ink">{question.prompt}</legend>
      <p id={`${id}-help`} className="mt-1 text-sm text-ink-muted">
        {question.help ?? (multi ? 'Choose any that apply.' : 'Choose one.')}
        {multi && question.max !== undefined && <span className="ml-2 tabular-nums">{chosen.length}/{question.max} chosen</span>}
      </p>
      <div className={cn('mt-3 grid gap-2', question.options.length > 4 && 'sm:grid-cols-2')}>
        {question.options.map((option) => {
          const checked = chosen.includes(option.value)
          const disabled = !checked && full
          return (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3 ring-1 transition-colors',
                checked ? 'bg-lavender/12 ring-lavender-ink/50' : 'bg-surface ring-line hover:ring-line-strong',
                disabled && 'cursor-not-allowed opacity-50',
              )}
            >
              <input
                type={multi ? 'checkbox' : 'radio'}
                name={id}
                value={option.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(multi ? (checked ? chosen.filter((v) => v !== option.value) : [...chosen, option.value]) : option.value)}
                className="mt-1 size-4 shrink-0 accent-[var(--color-ink)]"
              />
              <span className="min-w-0">
                <span className="block text-[0.9375rem] text-ink">{option.label}</span>
                {option.description && <span className="block text-[0.8125rem] text-ink-muted">{option.description}</span>}
              </span>
            </label>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}

interface RunnerProps {
  questionnaire: Questionnaire
  assessment: Assessment
  onSubmitted: (data: { assessment: Assessment; result: CareerResult }) => void
}

/**
 * The assessment, one step at a time. Each step is saved when the learner
 * moves on, so they can leave and pick up where they stopped.
 */
export function AssessmentRunner({ questionnaire, assessment, onSubmitted }: RunnerProps) {
  const steps = questionnaire.steps
  const [answers, setAnswers] = useState<Answers>(assessment.answers)
  const [index, setIndex] = useState(Math.min(assessment.step, steps.length - 1))
  const [visited, setVisited] = useState(Math.min(assessment.step, steps.length - 1))
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'saving' | 'submitting' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const step = steps[index]!
  const last = index === steps.length - 1

  const stepAnswers = (i: number) => Object.fromEntries(steps[i]!.questions.filter((q) => answers[q.key] !== undefined).map((q) => [q.key, answers[q.key]!]))

  async function go(target: number) {
    if (busy) return
    if (target > index) {
      const found = stepProblems(step.questions, answers)
      setProblems(found)
      if (Object.keys(found).length) {
        document.getElementById(`q-${Object.keys(found)[0]}`)?.scrollIntoView({ block: 'center' })
        return
      }
    }
    setError(null)
    setBusy('saving')
    try {
      if (dirty || target > visited) await discoveryApi.save(assessment.id, stepAnswers(index), Math.max(target, visited))
      setDirty(false)
      setIndex(target)
      setVisited((v) => Math.max(v, target))
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your answers didn’t save. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  async function submit() {
    if (busy) return
    const found = stepProblems(step.questions, answers)
    setProblems(found)
    if (Object.keys(found).length) return
    setError(null)
    setBusy('submitting')
    try {
      await discoveryApi.save(assessment.id, stepAnswers(index), index)
      onSubmitted(await discoveryApi.submit(assessment.id))
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        const first = steps.findIndex((s) => s.questions.some((q) => err.fieldErrors[q.key]))
        if (first >= 0) setIndex(first)
        setProblems(err.fieldErrors)
      }
      setError(err instanceof ApiError ? err.message : 'Your results could not be prepared. Please try again.')
      setBusy(null)
    }
  }

  if (busy === 'submitting')
    return (
      <div role="status" className="mx-auto max-w-[36rem] py-24 text-center">
        <Spinner className="size-6 text-lavender-ink" />
        <p className="mt-5 font-semibold text-ink">Working out your recommendations…</p>
        <p className="mt-2 text-sm text-ink-muted">Matching your answers against all 13 career paths. This can take up to half a minute.</p>
      </div>
    )

  return (
    <div className="mx-auto max-w-[46rem]">
      <ol aria-label="Assessment steps" className="flex gap-1.5">
        {steps.map((s, i) => (
          <li key={s.key} className="flex-1">
            <button
              type="button"
              disabled={i > visited || busy !== null}
              onClick={() => void go(i)}
              aria-current={i === index ? 'step' : undefined}
              className="group block w-full text-left disabled:cursor-default"
            >
              <span className={cn('block h-1 rounded-full transition-colors', i < index ? 'bg-ink' : i === index ? 'bg-lavender' : 'bg-line')} />
              <span className={cn('mt-2 hidden text-xs sm:block', i === index ? 'font-medium text-ink' : 'text-ink-muted', i <= visited && i !== index && 'group-hover:text-ink')}>
                {i < index && <Check aria-hidden className="mr-1 inline size-3" />}
                {s.title}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <p className="mt-8 text-sm text-ink-muted tabular-nums">
        Step {index + 1} of {steps.length}
      </p>
      <h1 className="mt-1 text-h2 font-semibold text-ink">{step.title}</h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{step.intro}</p>

      <div className="mt-8 space-y-9">
        {step.questions.map((q) => (
          <div key={q.key} id={`q-${q.key}`} className="scroll-mt-24">
            <QuestionField
              question={q}
              value={answers[q.key]}
              error={problems[q.key]}
              onChange={(v) => {
                setAnswers((a) => ({ ...a, [q.key]: v }))
                setDirty(true)
                setProblems((p) => {
                  const next = { ...p }
                  delete next[q.key]
                  return next
                })
              }}
            />
          </div>
        ))}
      </div>

      {error && (
        <FormAlert tone="error" className="mt-8">
          {error}
        </FormAlert>
      )}
      <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
        <Button variant="ghost" onClick={() => void go(index - 1)} disabled={index === 0 || busy !== null}>
          <ArrowLeft aria-hidden />
          Back
        </Button>
        {last ? (
          <Button onClick={() => void submit()} aria-disabled={busy !== null || undefined}>
            See my results
            <ArrowRight aria-hidden />
          </Button>
        ) : (
          <Button onClick={() => void go(index + 1)} aria-disabled={busy !== null || undefined}>
            {busy === 'saving' ? 'Saving…' : 'Continue'}
            <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </div>
  )
}
