import { ArrowLeft, Check, ChevronDown, Plus, Sparkles, X } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/Chips'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { defaultFamilies, difficultyLabels, durationLabel, families as allFamilies, familyMeta, focusMeta, practiceApi, practiceRoutes } from './practiceApi'
import type { Difficulty, ExerciseFamily, Focus, GenerateInput, PracticeSources } from './types'

const MAX_TOPICS = 12

function Step({ n, title, hint, children }: { n: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line pt-7 pb-9 md:grid-cols-[3.5rem_minmax(0,1fr)]">
      <p aria-hidden className="font-mono text-[0.8125rem] text-lavender-ink">
        {n}
      </p>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {hint && <p className="mt-1 max-w-[36rem] text-[0.875rem] leading-relaxed text-ink-muted">{hint}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </section>
  )
}

function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center">
      <p className="text-sm font-medium text-ink">{label}</p>
      {children}
    </div>
  )
}

/** A collapsible group of checkable topics: a roadmap stage or a course module. */
function PickGroup({
  title,
  items,
  picked,
  onToggle,
  defaultOpen,
}: {
  title: string
  items: Array<{ id: string; title: string; done: boolean }>
  picked: Set<string>
  onToggle: (id: string) => void
  defaultOpen: boolean
}) {
  const count = items.filter((i) => picked.has(i.id)).length
  return (
    <details open={defaultOpen} className="group border-b border-line last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-[0.9375rem] text-ink [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 truncate font-medium">{title}</span>
        <span className="flex shrink-0 items-center gap-2 text-[0.8125rem] text-ink-muted">
          {count > 0 && <span className="rounded-md bg-lavender/15 px-1.5 text-lavender-ink">{count} chosen</span>}
          {items.filter((i) => i.done).length}/{items.length} done
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <ul className="grid gap-1 pb-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-[0.875rem] hover:bg-ink/[0.04]">
              <input type="checkbox" checked={picked.has(item.id)} onChange={() => onToggle(item.id)} className="mt-0.5 size-4 shrink-0 accent-[var(--ink)]" />
              <span className="min-w-0 text-ink">
                {item.title}
                {item.done && <span className="ml-1.5 text-[0.75rem] text-success">completed</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  )
}

function LearningPicker({
  sources,
  career,
  onCareer,
  roadmapPicks,
  onRoadmap,
  lessonPicks,
  onLesson,
}: {
  sources: PracticeSources | null
  career: string | null
  onCareer: (c: string | null) => void
  roadmapPicks: Set<string>
  onRoadmap: (key: string) => void
  lessonPicks: Set<string>
  onLesson: (id: string) => void
}) {
  if (!sources)
    return (
      <div role="status" aria-label="Loading your roadmap and courses" className="animate-pulse space-y-2">
        <div className="h-11 rounded-lg bg-sunken" />
        <div className="h-24 rounded-lg bg-sunken" />
      </div>
    )
  const roadmap = sources.roadmap && sources.roadmap.career === career ? sources.roadmap : null
  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="career" className="text-sm font-medium text-ink">
          Career path
        </label>
        <select
          id="career"
          value={career ?? ''}
          onChange={(e) => onCareer(e.target.value || null)}
          className="mt-2 block h-11 w-full max-w-[24rem] rounded-lg bg-surface px-3 text-[0.9375rem] text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-lavender"
        >
          <option value="">No specific career</option>
          {sources.careers.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
              {c.slug === sources.primaryCareer ? ' (your path)' : c.hasProgress ? ' (in progress)' : ''}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[0.8125rem] text-ink-muted">Exercises are written for this career: design careers get design work, not code.</p>
      </div>

      {career && roadmap && (
        <div>
          <p className="text-sm font-medium text-ink">Roadmap topics</p>
          <div className="mt-2 rounded-lg bg-surface px-4 ring-1 ring-line">
            {roadmap.stages.map((stage, i) => (
              <PickGroup
                key={stage.key}
                title={stage.title}
                items={stage.topics.map((t) => ({ id: t.key, title: t.title, done: t.done }))}
                picked={roadmapPicks}
                onToggle={onRoadmap}
                defaultOpen={i === 0 || stage.topics.some((t) => t.done && !stage.topics.every((x) => x.done))}
              />
            ))}
          </div>
        </div>
      )}
      {career && !roadmap && <p className="text-sm text-ink-muted">Loading this career’s roadmap…</p>}

      <div>
        <p className="text-sm font-medium text-ink">Course lessons</p>
        {sources.courses.length ? (
          <div className="mt-2 rounded-lg bg-surface px-4 ring-1 ring-line">
            {sources.courses.map((course) =>
              course.modules.map((m, i) => (
                <PickGroup
                  key={`${course.slug}/${m.key}`}
                  title={`${course.title} · ${m.title}`}
                  items={m.lessons.map((l) => ({ id: `${course.slug}/${l.key}`, title: l.title, done: l.done }))}
                  picked={lessonPicks}
                  onToggle={onLesson}
                  defaultOpen={i === 0 && sources.courses.length === 1}
                />
              )),
            )}
          </div>
        ) : (
          <p className="mt-1.5 text-[0.875rem] text-ink-muted">
            You aren’t enrolled in a course yet. Lessons from courses you join will appear here.
          </p>
        )}
      </div>
    </div>
  )
}

export function GeneratorPage() {
  usePageTitle('Create practice')
  const navigate = useNavigate()
  const [params] = useSearchParams()

  // Prefill from a recommendation or "generate again" link.
  const [manualTopics, setManualTopics] = useState<string[]>(() => (params.get('topics') ?? '').split('|').map((t) => t.trim()).filter(Boolean).slice(0, MAX_TOPICS))
  const [topicInput, setTopicInput] = useState('')
  const [notes, setNotes] = useState('')
  const [careerChoice, setCareerChoice] = useState<string | null | undefined>(() => (params.has('career') ? params.get('career') || null : undefined))
  const [roadmapPicks, setRoadmapPicks] = useState(() => new Set((params.get('roadmap') ?? '').split(',').filter(Boolean)))
  const [lessonPicks, setLessonPicks] = useState(() => new Set<string>())
  const [count, setCount] = useState<GenerateInput['count']>(() => ([5, 10, 15, 20].includes(Number(params.get('count'))) ? Number(params.get('count')) : 10) as GenerateInput['count'])
  const [difficulty, setDifficulty] = useState<Difficulty>(() => (['beginner', 'intermediate', 'advanced'].includes(params.get('difficulty') ?? '') ? (params.get('difficulty') as Difficulty) : 'beginner'))
  const [duration, setDuration] = useState<GenerateInput['duration']>(0)
  const [chosenFamilies, setChosenFamilies] = useState<ExerciseFamily[] | null>(() => {
    const f = (params.get('families') ?? '').split(',').filter((x): x is ExerciseFamily => (allFamilies as string[]).includes(x))
    return f.length ? f : null
  })
  const [focus, setFocus] = useState<Focus>('understanding')
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'generating' } | { kind: 'error'; code: string; message: string; fields: Record<string, string> }>({ kind: 'idle' })

  const status = useQuery('practice-status', (signal) => practiceApi.status(signal))
  const sourceCareer = careerChoice === undefined ? null : careerChoice
  const sources = useQuery(`practice-sources:${sourceCareer ?? ''}`, (signal) => practiceApi.sources(sourceCareer, signal))
  const career = careerChoice === undefined ? (sources.data?.roadmap?.career ?? sources.data?.primaryCareer ?? null) : careerChoice
  const familyList = chosenFamilies ?? defaultFamilies(career)

  const roadmapTitles = new Map((sources.data?.roadmap?.career === career ? sources.data.roadmap.stages : []).flatMap((s) => s.topics.map((t) => [t.key, t.title] as const)))
  const lessonTitles = new Map<string, string>((sources.data?.courses ?? []).flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => [`${c.slug}/${l.key}`, l.title] as const))))
  const pickedRoadmap = [...roadmapPicks].filter((k) => roadmapTitles.has(k))
  const pickedLessons = [...lessonPicks].filter((k) => lessonTitles.has(k))
  const allTopics = [...manualTopics, ...pickedRoadmap.map((k) => roadmapTitles.get(k)!), ...pickedLessons.map((k) => lessonTitles.get(k)!)]

  const addTopic = () => {
    const parts = topicInput.split(',').map((t) => t.trim().slice(0, 60)).filter(Boolean)
    if (!parts.length) return
    setManualTopics((ts) => [...ts, ...parts.filter((p) => !ts.some((t) => t.toLowerCase() === p.toLowerCase()))].slice(0, MAX_TOPICS))
    setTopicInput('')
  }
  const toggle = (set: Set<string>, value: string) => {
    const next = new Set(set)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    return next
  }

  const ai = status.data?.ai
  const allowance = ai?.available ? ai.sets : null
  const noAI = status.status === 'ready' && !ai?.available
  const outOfSets = allowance !== null && allowance.remaining <= 0
  const generating = state.kind === 'generating'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (generating) return
    if (!allTopics.length) {
      setState({ kind: 'error', code: 'NO_TOPICS', message: 'Add at least one topic, or choose some from your roadmap or courses.', fields: {} })
      return
    }
    if (!familyList.length) {
      setState({ kind: 'error', code: 'NO_TYPES', message: 'Choose at least one kind of exercise.', fields: {} })
      return
    }
    setState({ kind: 'generating' })
    try {
      const body: GenerateInput = {
        manualTopics,
        notes: notes.trim(),
        career,
        roadmapTopics: pickedRoadmap,
        lessons: pickedLessons.map((id) => {
          const [course, lesson] = id.split('/') as [string, string]
          return { course, lesson }
        }),
        count,
        difficulty,
        duration,
        families: familyList,
        focus,
      }
      const r = await practiceApi.generate(body)
      navigate(practiceRoutes.set(r.setId), { state: { fresh: !r.reused, reused: r.reused } })
    } catch (err) {
      const apiError = err instanceof ApiError ? err : null
      setState({ kind: 'error', code: apiError?.code ?? 'UNKNOWN', message: apiError?.message ?? 'Something went wrong. Please try again.', fields: apiError?.fieldErrors ?? {} })
      status.retry()
    }
  }

  const totalMinutes = count * (difficulty === 'beginner' ? 2 : difficulty === 'intermediate' ? 3 : 5)

  return (
    <PageShell>
      <Link to={practiceRoutes.home} className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" />
        Practice
      </Link>
      <header className="mt-5 max-w-[44rem]">
        <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.025em] text-ink md:text-[2.5rem]">Create your own practice</h1>
        <p className="mt-3 text-[1rem] leading-relaxed text-ink-muted">
          Tell CAIRN what you’ve learned. The AI writes exercises for exactly those topics, at your level, and every exercise is checked before you see it.
        </p>
      </header>

      {noAI && (
        <FormAlert tone="info" className="mt-8 max-w-[44rem]" title="AI practice isn’t available right now">
          This CAIRN server has no AI provider set up, so new sets can’t be generated. Your saved sets and history still work.{' '}
          <Link to={practiceRoutes.home} className="font-medium text-ink underline underline-offset-4">
            Back to Practice
          </Link>
        </FormAlert>
      )}

      <form onSubmit={submit} className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14" noValidate>
        <div className="min-w-0">
          <Step n="01" title="What have you learned?" hint="Type topics or concepts, one at a time or separated by commas. Add a note about what was covered or what you find hard.">
            <div className="flex gap-2">
              <input
                aria-label="Add a topic"
                value={topicInput}
                maxLength={200}
                placeholder="e.g. JavaScript closures, SQL joins, color contrast"
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addTopic()
                  }
                }}
                disabled={manualTopics.length >= MAX_TOPICS}
                className="h-11 min-w-0 flex-1 rounded-lg bg-surface px-3.5 text-[0.9375rem] text-ink ring-1 ring-line outline-none placeholder:text-ink-muted/70 focus:ring-2 focus:ring-lavender"
              />
              <button type="button" onClick={addTopic} className="inline-flex h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-medium text-ink ring-1 ring-line hover:ring-line-strong">
                <Plus aria-hidden className="size-4" />
                Add
              </button>
            </div>
            {manualTopics.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Your topics">
                {manualTopics.map((t) => (
                  <li key={t} className="inline-flex items-center gap-1 rounded-md bg-ink py-1 pr-1 pl-2.5 text-[0.8125rem] text-canvas">
                    {t}
                    <button type="button" aria-label={`Remove ${t}`} onClick={() => setManualTopics((ts) => ts.filter((x) => x !== t))} className="rounded p-0.5 hover:bg-canvas/15">
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {state.kind === 'error' && state.fields.manualTopics && <p className="mt-2 text-sm text-danger">{state.fields.manualTopics}</p>}
            <label htmlFor="notes" className="mt-6 block text-sm font-medium text-ink">
              Notes <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="notes"
              value={notes}
              maxLength={1000}
              rows={3}
              placeholder="What the lesson covered, or what you keep getting wrong"
              onChange={(e) => setNotes(e.target.value)}
              className="mt-2 block w-full resize-y rounded-lg bg-surface px-3.5 py-3 text-[0.9375rem] leading-relaxed text-ink ring-1 ring-line outline-none placeholder:text-ink-muted/70 focus:ring-2 focus:ring-lavender"
            />
            <p className="mt-1 text-right text-[0.75rem] text-ink-muted">{notes.length}/1000</p>
          </Step>

          <Step n="02" title="From your learning" hint="Pick roadmap topics and course lessons to practise. Combine them with your own topics if you like.">
            {sources.status === 'error' ? (
              <p className="text-sm text-danger">
                Your roadmap and courses couldn’t load.{' '}
                <button type="button" onClick={sources.retry} className="font-medium underline underline-offset-4">
                  Try again
                </button>
              </p>
            ) : (
              <LearningPicker
                sources={sources.data}
                career={career}
                onCareer={(c) => {
                  setCareerChoice(c)
                  setRoadmapPicks(new Set())
                }}
                roadmapPicks={roadmapPicks}
                onRoadmap={(k) => setRoadmapPicks((s) => toggle(s, k))}
                lessonPicks={lessonPicks}
                onLesson={(k) => setLessonPicks((s) => toggle(s, k))}
              />
            )}
          </Step>

          <Step n="03" title="Settings" hint="The defaults are balanced for your career. Change anything you like.">
            <div className="divide-y divide-line">
              <SettingRow label="Questions">
                <ChipGroup label="Number of questions" value={String(count)} onChange={(v) => setCount(Number(v) as GenerateInput['count'])} options={[5, 10, 15, 20].map((n) => ({ value: String(n), label: String(n) }))} />
              </SettingRow>
              <SettingRow label="Difficulty">
                <ChipGroup label="Difficulty" value={difficulty} onChange={setDifficulty} options={(['beginner', 'intermediate', 'advanced'] as const).map((d) => ({ value: d, label: difficultyLabels[d] }))} />
              </SettingRow>
              <SettingRow label="Time">
                <ChipGroup label="Time limit" value={String(duration)} onChange={(v) => setDuration(Number(v) as GenerateInput['duration'])} options={[0, 15, 30, 60].map((n) => ({ value: String(n), label: durationLabel(n) }))} />
              </SettingRow>
              <SettingRow label="Focus">
                <ChipGroup label="Focus" value={focus} onChange={setFocus} options={(Object.keys(focusMeta) as Focus[]).map((f) => ({ value: f, label: focusMeta[f] }))} />
              </SettingRow>
              <div className="py-4">
                <p className="text-sm font-medium text-ink">Kinds of exercise</p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {allFamilies.map((f) => {
                    const on = familyList.includes(f)
                    return (
                      <li key={f}>
                        <label className={cn('flex h-full cursor-pointer items-start gap-3 rounded-lg px-3.5 py-3 ring-1 transition-[background-color,box-shadow]', on ? 'bg-lavender/10 ring-lavender' : 'bg-surface ring-line hover:ring-line-strong')}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => setChosenFamilies(on ? familyList.filter((x) => x !== f) : [...familyList, f])}
                            className="mt-0.5 size-4 shrink-0 accent-[var(--ink)]"
                          />
                          <span>
                            <span className="block text-[0.9375rem] font-medium text-ink">{familyMeta[f].label}</span>
                            <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-muted">{familyMeta[f].detail}</span>
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </Step>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-8 lg:self-start" aria-label="Summary">
          <div className="rounded-2xl bg-ink p-6 text-canvas">
            <p className="text-[0.75rem] font-semibold tracking-wide text-canvas/60 uppercase">Your set</p>
            <p className="mt-3 text-[1.375rem] leading-tight font-semibold">
              {count} {difficultyLabels[difficulty].toLowerCase()} exercises
            </p>
            <p className="mt-1 text-sm text-canvas/70">
              {durationLabel(duration)}
              {duration === 0 && ` · about ${totalMinutes} min`} · {focusMeta[focus].toLowerCase()}
            </p>

            <div className="mt-5 border-t border-canvas/15 pt-4">
              <p className="text-[0.75rem] font-medium text-canvas/60">Topics</p>
              {allTopics.length ? (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {allTopics.slice(0, 14).map((t, i) => (
                    <li key={`${t}-${i}`} className="rounded-md bg-canvas/10 px-2 py-0.5 text-[0.8125rem]">
                      {t}
                    </li>
                  ))}
                  {allTopics.length > 14 && <li className="px-1 text-[0.8125rem] text-canvas/60">+{allTopics.length - 14} more</li>}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm text-canvas/70">None yet. Add one, or pick from your roadmap.</p>
              )}
            </div>
            <div className="mt-4 border-t border-canvas/15 pt-4">
              <p className="text-[0.75rem] font-medium text-canvas/60">Kinds</p>
              <p className="mt-1.5 text-sm">{familyList.length ? familyList.map((f) => familyMeta[f].label).join(', ') : 'None chosen'}</p>
            </div>

            {state.kind === 'error' && (
              <div role="alert" className="mt-5 rounded-lg bg-canvas/10 px-3.5 py-3 text-sm leading-relaxed">
                <p className="font-medium">{state.code === 'AI_DAILY_LIMIT' ? 'Daily limit reached' : state.code === 'RATE_LIMITED' ? 'Slow down a little' : 'Not generated'}</p>
                <p className="mt-0.5 text-canvas/80">{state.message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={generating || noAI || outOfSets}
              aria-busy={generating || undefined}
              className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-canvas text-[0.9375rem] font-medium text-ink transition-[background-color,translate] hover:bg-canvas/90 active:translate-y-px disabled:opacity-50"
            >
              {generating ? <Spinner /> : <Sparkles aria-hidden className="size-4" />}
              {generating ? 'Writing your exercises…' : state.kind === 'error' && state.code === 'PRACTICE_GENERATION_FAILED' ? 'Try again' : 'Generate practice set'}
            </button>
            {generating && (
              <p className="mt-3 text-[0.8125rem] leading-relaxed text-canvas/75" role="status">
                This usually takes 10–40 seconds. Each exercise’s answer key is checked a second time, and anything that fails CAIRN’s checks is left out.
              </p>
            )}
            {allowance && !generating && (
              <p className="mt-3 text-[0.8125rem] text-canvas/65">
                {allowance.remaining} of {allowance.limit} new sets left today.
                {outOfSets && ' Practising your saved sets doesn’t use this allowance.'}
              </p>
            )}
          </div>
          {outOfSets && (
            <div className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
              <Check aria-hidden className="size-4" />
              <ButtonLink to={practiceRoutes.home} variant="ghost" size="sm">
                Practise a saved set instead
              </ButtonLink>
            </div>
          )}
        </aside>
      </form>
    </PageShell>
  )
}
