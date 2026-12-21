import { Check, CircleAlert, CircleCheck, CircleDot, CircleHelp, Cpu, FlaskConical, Lightbulb, RotateCw, Sparkles, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Markdown } from '@/components/Markdown'
import { Button } from '@/components/ui/Button'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { cn } from '@/lib/cn'
import { CodeEditor, CodeView } from './CodeEditor'
import { codeAnswerTypes, difficultyLabels, keyCheckLabels, typeLabels } from './practiceApi'
import type { Answer, Exercise, Result } from './types'

/* ---------- The question ---------- */

export function ExerciseHeader({ exercise, index, total }: { exercise: Exercise; index: number; total: number }) {
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] font-medium tracking-wide text-ink-muted uppercase">
        <span className="text-ink">
          {String(index + 1).padStart(2, '0')}
          <span className="text-ink-muted"> / {String(total).padStart(2, '0')}</span>
        </span>
        <span aria-hidden>·</span>
        <span>{typeLabels[exercise.type]}</span>
        <span aria-hidden>·</span>
        <span>{difficultyLabels[exercise.difficulty]}</span>
        <span aria-hidden>·</span>
        <span className="normal-case tracking-normal">about {exercise.minutes} min</span>
      </p>
      <h2 className="mt-3 text-[1.375rem] leading-snug font-semibold tracking-[-0.01em] text-balance text-ink md:text-[1.5rem]">{exercise.title}</h2>
      {exercise.topics.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Topics">
          {exercise.topics.map((t) => (
            <li key={t} className="rounded-md bg-lavender/12 px-2 py-0.5 text-[0.75rem] font-medium text-lavender-ink">
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ExercisePrompt({ exercise }: { exercise: Exercise }) {
  const showCode = exercise.starterCode && !codeAnswerTypes.has(exercise.type) && exercise.type !== 'mini-challenge'
  return (
    <div className="mt-6 space-y-4">
      <Markdown text={exercise.prompt} className="text-[0.9688rem] leading-relaxed" />
      {exercise.instructions && <p className="border-l-2 border-lavender pl-3 text-[0.9375rem] leading-relaxed text-ink-muted">{exercise.instructions}</p>}
      {showCode && <CodeView source={exercise.starterCode!} language={exercise.language} label={exercise.type === 'predict-output' ? `${exercise.language} · what does this print?` : undefined} />}
      {exercise.tests.length > 0 && (
        <div className="rounded-lg ring-1 ring-line">
          <p className="border-b border-line px-4 py-2 text-[0.75rem] font-medium text-ink-muted">Your function should give</p>
          <ul className="divide-y divide-line font-mono text-[0.8125rem]">
            {exercise.tests.map((t) => (
              <li key={t.call} className="flex flex-wrap gap-x-3 px-4 py-2">
                <span className="text-ink">{t.call}</span>
                <span className="text-ink-muted">→ {t.expected}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ---------- Answer inputs, one per kind of exercise ---------- */

export type Draft = Pick<Answer, 'choices' | 'text' | 'code'>

function ChoiceList({ exercise, draft, onChange, locked, result }: { exercise: Exercise; draft: Draft; onChange: (d: Draft) => void; locked: boolean; result: Result | null }) {
  const multi = exercise.type === 'multi-choice'
  const right = new Set(exercise.reveal?.answer ?? [])
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">{multi ? 'Choose every answer that applies' : 'Choose one answer'}</legend>
      <ul className="mt-3 space-y-2">
        {exercise.options.map((o, i) => {
          const chosen = draft.choices.includes(o.key)
          const shown = locked && exercise.reveal
          const isRight = shown && right.has(o.key)
          const isWrongPick = shown && chosen && !right.has(o.key)
          return (
            <li key={o.key}>
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg px-4 py-3 ring-1 transition-[background-color,box-shadow]',
                  locked && 'cursor-default',
                  isRight ? 'bg-success/8 ring-success/40' : isWrongPick ? 'bg-danger/6 ring-danger/35' : chosen ? 'bg-lavender/10 ring-lavender' : 'bg-surface ring-line hover:ring-line-strong',
                )}
              >
                <input
                  type={multi ? 'checkbox' : 'radio'}
                  name={`choice-${exercise.key}`}
                  value={o.key}
                  checked={chosen}
                  disabled={locked}
                  onChange={() => onChange({ ...draft, choices: multi ? (chosen ? draft.choices.filter((c) => c !== o.key) : [...draft.choices, o.key]) : [o.key] })}
                  className="mt-1 size-4 shrink-0 accent-[var(--ink)]"
                />
                <span className="min-w-0 flex-1 text-[0.9375rem] leading-relaxed text-ink">
                  {exercise.type !== 'true-false' && <span className="mr-2 font-mono text-[0.8125rem] text-ink-muted">{String.fromCharCode(65 + i)}</span>}
                  {o.text}
                </span>
                {isRight && <Check aria-label="Correct answer" className="mt-0.5 size-4 shrink-0 text-success" />}
                {isWrongPick && <X aria-label="Your choice, not correct" className="mt-0.5 size-4 shrink-0 text-danger" />}
              </label>
            </li>
          )
        })}
      </ul>
      {locked && result && !exercise.reveal && <p className="mt-2 text-sm text-ink-muted">Submitted.</p>}
    </fieldset>
  )
}

const textPrompts: Partial<Record<Exercise['type'], { label: string; rows: number; placeholder: string }>> = {
  'short-answer': { label: 'Your answer', rows: 2, placeholder: 'A word or a sentence' },
  'predict-output': { label: 'What the program prints', rows: 4, placeholder: 'Type the exact output, line by line' },
  explain: { label: 'Your explanation', rows: 9, placeholder: 'Explain it in your own words' },
  scenario: { label: 'How you would handle it', rows: 10, placeholder: 'Walk through what you would do, and why' },
  interview: { label: 'Your answer', rows: 10, placeholder: 'Answer as you would in the interview' },
  'mini-challenge': { label: 'Your solution', rows: 10, placeholder: 'Your solution and a short note on your approach' },
}

export function AnswerInput({ exercise, draft, onChange, locked, result }: { exercise: Exercise; draft: Draft; onChange: (d: Draft) => void; locked: boolean; result: Result | null }) {
  const id = `answer-${exercise.key}`
  if (exercise.type === 'single-choice' || exercise.type === 'multi-choice' || exercise.type === 'true-false')
    return <ChoiceList exercise={exercise} draft={draft} onChange={onChange} locked={locked} result={result} />
  // Once submitted, code is shown at its own height rather than in a tall editor.
  if (locked && (codeAnswerTypes.has(exercise.type) || (exercise.type === 'mini-challenge' && exercise.language)))
    return <CodeView source={(codeAnswerTypes.has(exercise.type) ? draft.code : draft.text) || '(no answer)'} language={exercise.language} label={`${result ? 'Your answer' : 'Starter code, not answered'} · ${exercise.language}`} />
  if (codeAnswerTypes.has(exercise.type))
    return (
      <div>
        <p className="mb-2 text-sm font-medium text-ink">{exercise.type === 'debug' ? 'Fix the code' : exercise.type === 'complete-code' ? 'Fill in the gaps marked ___' : 'Your code'}</p>
        <CodeEditor id={id} value={draft.code} onChange={(code) => onChange({ ...draft, code })} language={exercise.language} label={`Code for: ${exercise.title}`} readOnly={locked} />
        {exercise.type === 'debug' && !locked && <p className="mt-2 text-[0.8125rem] text-ink-muted">Add a comment saying what the bug was: your explanation counts.</p>}
      </div>
    )
  if (exercise.type === 'mini-challenge' && exercise.language)
    return (
      <div>
        <p className="mb-2 text-sm font-medium text-ink">Your solution</p>
        <CodeEditor id={id} value={draft.text} onChange={(text) => onChange({ ...draft, text })} language={exercise.language} label={`Solution for: ${exercise.title}`} readOnly={locked} />
      </div>
    )
  const p = textPrompts[exercise.type] ?? { label: 'Your answer', rows: 6, placeholder: '' }
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {p.label}
      </label>
      <textarea
        id={id}
        value={draft.text}
        readOnly={locked}
        rows={p.rows}
        maxLength={8000}
        placeholder={p.placeholder}
        onChange={(e) => onChange({ ...draft, text: e.target.value })}
        className={cn(
          'mt-2 block w-full resize-y rounded-lg bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed text-ink ring-1 ring-line outline-none placeholder:text-ink-muted/70 focus:ring-2 focus:ring-lavender',
          exercise.type === 'predict-output' && 'font-mono text-[0.8125rem]',
          locked && 'bg-sunken',
        )}
      />
    </div>
  )
}

/* ---------- Hints ---------- */

const hintNames = ['A clue', 'The concept', 'Guidance']

export function Hints({ exercise, onNext, pending, disabled }: { exercise: Exercise; onNext: () => void; pending: boolean; disabled: boolean }) {
  if (!exercise.hintCount) return null
  const more = exercise.hints.length < exercise.hintCount
  return (
    <section aria-label="Hints" className="rounded-lg bg-lavender/[0.07] px-4 py-3 ring-1 ring-lavender/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <Lightbulb aria-hidden className="size-4 text-lavender-ink" />
          Hints <span className="font-normal text-ink-muted">{exercise.hints.length} of {exercise.hintCount}</span>
        </p>
        {more && !disabled && (
          <Button variant="ghost" size="sm" onClick={onNext} disabled={pending}>
            {pending && <Spinner />}
            {exercise.hints.length ? 'Next hint' : 'Show a hint'}
          </Button>
        )}
      </div>
      {exercise.hints.length > 0 && (
        <ol className="mt-2 space-y-2">
          {exercise.hints.map((h, i) => (
            <li key={i} className="text-[0.9375rem] leading-relaxed text-ink">
              <span className="mr-2 text-[0.75rem] font-semibold tracking-wide text-lavender-ink uppercase">{hintNames[i] ?? `Hint ${i + 1}`}</span>
              {h}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* ---------- How it was marked ---------- */

const statusMeta: Record<Result['status'], { label: string; icon: typeof Check; className: string }> = {
  correct: { label: 'Correct', icon: CircleCheck, className: 'text-success' },
  partial: { label: 'Partly right', icon: CircleDot, className: 'text-accent-ink' },
  incorrect: { label: 'Not quite', icon: CircleAlert, className: 'text-danger' },
  ungraded: { label: 'Not marked yet', icon: CircleHelp, className: 'text-ink-muted' },
}

export function MethodLabel({ result, codeAnswer }: { result: Result; codeAnswer: boolean }) {
  if (result.method === 'execution')
    return (
      <span className="inline-flex items-center gap-1.5">
        <Cpu aria-hidden className="size-3.5" />
        Tests run in a code sandbox
      </span>
    )
  if (result.method === 'auto')
    return (
      <span className="inline-flex items-center gap-1.5">
        <Check aria-hidden className="size-3.5" />
        Marked against the answer key
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1.5">
      <Sparkles aria-hidden className="size-3.5" />
      {codeAnswer ? 'AI review — your code was not run' : 'AI review'}
    </span>
  )
}

function List({ title, items, tone }: { title: string; items: string[]; tone?: 'good' | 'gap' }) {
  if (!items.length) return null
  return (
    <div>
      <h4 className="text-[0.75rem] font-semibold tracking-wide text-ink-muted uppercase">{title}</h4>
      <ul className="mt-1.5 space-y-1">
        {items.map((x, i) => (
          <li key={i} className="flex gap-2 text-[0.9375rem] leading-relaxed text-ink">
            <span aria-hidden className={cn('mt-2.5 size-1.5 shrink-0 rounded-full', tone === 'good' ? 'bg-success' : tone === 'gap' ? 'bg-danger/70' : 'bg-lavender')} />
            {x}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Prose({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="text-[0.75rem] font-semibold tracking-wide text-ink-muted uppercase">{title}</h4>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

export function FeedbackPanel({
  exercise,
  answer,
  problem,
  onRegrade,
  regrading,
}: {
  exercise: Exercise
  answer: Answer
  problem: string | null
  onRegrade: () => void
  regrading: boolean
}) {
  const result = answer.result
  if (!result) return null
  const meta = statusMeta[result.status]
  const Icon = meta.icon
  const codeAnswer = codeAnswerTypes.has(exercise.type) || (exercise.type === 'mini-challenge' && Boolean(exercise.language))
  const f = result.feedback
  return (
    <section aria-label="Feedback" aria-live="polite" className="border-t border-line pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={cn('flex items-center gap-2 text-lg font-semibold', meta.className)}>
          <Icon aria-hidden className="size-5" />
          {meta.label}
          {result.score !== null && result.status === 'partial' && <span className="text-sm font-normal text-ink-muted">({Math.round(result.score * 100)}%)</span>}
        </p>
        {result.status !== 'ungraded' && (
          <p className="text-[0.8125rem] text-ink-muted">
            <MethodLabel result={result} codeAnswer={codeAnswer} />
          </p>
        )}
      </div>
      {answer.solutionShown && result.status !== 'ungraded' && (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">You looked at the solution first, so this counts as one to review again.</p>
      )}

      {result.status === 'ungraded' && (
        <FormAlert tone="info" className="mt-4" title="Your answer is saved">
          {problem ?? 'The AI couldn’t mark it just now.'}{' '}
          <button type="button" onClick={onRegrade} disabled={regrading} className="inline-flex items-center gap-1.5 font-medium text-ink underline underline-offset-4">
            {regrading ? <Spinner /> : <RotateCw aria-hidden className="size-3.5" />}
            Try marking it again
          </button>
        </FormAlert>
      )}

      {result.tests && (
        <div className="mt-4 overflow-hidden rounded-lg ring-1 ring-line">
          <p className="flex items-center gap-2 border-b border-line bg-sunken px-4 py-2 text-[0.8125rem] font-medium text-ink">
            <FlaskConical aria-hidden className="size-4" />
            {result.tests.passed} of {result.tests.total} tests passed
          </p>
          <ul className="divide-y divide-line font-mono text-[0.8125rem]">
            {result.tests.results.map((t, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2">
                {t.passed ? <Check aria-label="Passed" className="size-3.5 text-success" /> : <X aria-label="Failed" className="size-3.5 text-danger" />}
                <span className="text-ink">{t.call}</span>
                <span className="text-ink-muted">expected {t.expected}</span>
                {!t.passed && <span className="text-danger">{t.error || `got ${t.actual || 'nothing'}`}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.status !== 'ungraded' && (
        <div className="mt-5 space-y-5">
          {f.summary && !/^(correct|not quite|partly right)\.?$/i.test(f.summary.trim()) && <p className="text-[0.9688rem] leading-relaxed text-ink">{f.summary}</p>}
          <div className="grid gap-5 md:grid-cols-2">
            <List title="What you did well" items={f.didWell} tone="good" />
            <List title="What was missing" items={f.missing} tone="gap" />
          </div>
          {f.betterApproach && (
            <Prose title="A better approach">
              <Markdown text={f.betterApproach} className="text-[0.9375rem]" />
            </Prose>
          )}
          {f.revise.length > 0 && (
            <p className="text-[0.875rem] text-ink-muted">
              <span className="font-medium text-ink">Revise: </span>
              {f.revise.join(', ')}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/** The answer key, explanation and model answer: shown once the question is answered or the learner asks. */
export function RevealPanel({ exercise }: { exercise: Exercise }) {
  const r = exercise.reveal
  if (!r) return null
  const keyNote = keyCheckLabels[exercise.keyCheck]
  const textAnswer = exercise.type === 'short-answer' || exercise.type === 'predict-output'
  return (
    <section aria-label="Explanation" className="space-y-5 rounded-lg bg-sunken/70 px-5 py-5 ring-1 ring-line">
      {textAnswer && r.answer.length > 0 && (
        <Prose title={exercise.type === 'predict-output' ? 'It prints' : r.answer.length > 1 ? 'Accepted answers' : 'Answer'}>
          {exercise.type === 'predict-output' ? <CodeView source={r.answer[0]!} language={null} label="output" /> : <p className="text-[0.9375rem] text-ink">{r.answer.join(' · ')}</p>}
        </Prose>
      )}
      {r.explanation && (
        <Prose title="Why">
          <Markdown text={r.explanation} className="text-[0.9375rem]" />
        </Prose>
      )}
      {r.criteria.length > 0 && <List title="What a good answer covers" items={r.criteria} />}
      {r.solution && !['single-choice', 'multi-choice', 'true-false'].includes(exercise.type) && (
        <Prose title={codeAnswerTypes.has(exercise.type) ? 'Reference solution' : 'Model answer'}>
          {codeAnswerTypes.has(exercise.type) || (exercise.type === 'mini-challenge' && exercise.language) ? (
            <CodeView source={r.solution} language={exercise.language} />
          ) : (
            <Markdown text={r.solution} className="text-[0.9375rem]" />
          )}
        </Prose>
      )}
      {keyNote && <p className="text-[0.75rem] text-ink-muted">{keyNote}.</p>}
    </section>
  )
}
