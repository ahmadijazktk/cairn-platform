import { ArrowRight, ChevronDown, ExternalLink, MessageSquareText, RotateCw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormAlert } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { PrimaryPathControl } from '@/features/careers/PrimaryPathControl'
import type { AIStatus } from '@/features/assistant/aiApi'
import { formatDateTime } from '@/features/quizzes/quizMeta'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { discoveryApi } from './discoveryApi'
import { type AssessmentListItem, type Band, bandLabels, type CareerResult } from './types'

const topicHref = (career: string, topicKey: string) => `${routes.roadmapFor(career)}?topic=${encodeURIComponent(topicKey)}`

const bandTone: Record<Band, string> = {
  strong: 'bg-ink text-canvas',
  good: 'bg-lavender/20 text-lavender-ink',
  possible: 'bg-sunken text-ink-muted ring-1 ring-line',
}

function BandTag({ band }: { band: Band }) {
  return <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium', bandTone[band])}>{bandLabels[band]}</span>
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className="text-label font-medium text-ink-muted uppercase">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-[0.9375rem] leading-relaxed text-ink">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <span aria-hidden className="mt-2.5 size-1 shrink-0 rounded-full bg-lavender-ink" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

const aiNotes: Record<CareerResult['aiStatus'], string> = {
  used: '',
  'not-configured': 'AI is not set up on this server, so CAIRN’s own rules wrote these reasons from your answers.',
  limit: 'You had used today’s AI analyses, so CAIRN’s own rules wrote these reasons from your answers.',
  error: 'The AI service could not be reached, so CAIRN’s own rules wrote these reasons from your answers.',
  invalid: 'The AI reply could not be used, so CAIRN’s own rules wrote these reasons from your answers.',
}

/** How the result was made, and a way to ask the AI to explain it when that is possible. */
function SourceNote({ result, ai, onExplain }: { result: CareerResult; ai: AIStatus | null; onExplain: (r: CareerResult) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canExplain = result.source === 'rules' && ai?.available === true && ai.discovery.remaining > 0

  async function explain() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const { result: updated } = await discoveryApi.explain(result.assessmentId)
      onExplain(updated)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The AI explanation could not be made. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="rounded-xl bg-sunken px-4 py-3 text-sm leading-relaxed text-ink-muted ring-1 ring-line">
      {result.source === 'ai' ? (
        <p>
          <span className="font-medium text-ink">Reasons written by AI</span> ({result.provider}
          {result.model ? `, ${result.model}` : ''}) from your answers and CAIRN’s career data. The shortlist itself comes from CAIRN’s
          matching rules, and the next steps below are taken from CAIRN’s roadmaps and library.
        </p>
      ) : (
        <p>
          <span className="font-medium text-ink">Reasons written by CAIRN’s rules.</span> {aiNotes[result.aiStatus]}
        </p>
      )}
      {canExplain && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void explain()} aria-disabled={pending || undefined}>
          <Sparkles aria-hidden />
          {pending ? 'Asking the AI…' : 'Explain these results with AI'}
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** What changed between this result and the one before it. */
type PreviousResult = NonNullable<AssessmentListItem['result']> & { assessmentId: string }

function Comparison({ result, previous }: { result: CareerResult; previous: PreviousResult }) {
  const now = [result.primary.career, ...result.alternatives.map((a) => a.career)]
  const before = [previous.primary.career, ...previous.alternatives.map((a) => a.career)]
  const titles = new Map([...[result.primary, ...result.alternatives], ...[previous.primary, ...previous.alternatives]].map((c) => [c.career, c.title]))
  const added = now.filter((c) => !before.includes(c))
  const dropped = before.filter((c) => !now.includes(c))
  const samePrimary = previous.primary.career === result.primary.career
  return (
    <section aria-labelledby="compare" className="border-t border-line pt-8">
      <h2 id="compare" className="text-h3 font-semibold text-ink">
        Compared with your previous result
      </h2>
      <p className="mt-1 text-sm text-ink-muted">From {formatDateTime(previous.createdAt)}.</p>
      <dl className="mt-4 grid gap-4 text-[0.9375rem] sm:grid-cols-3">
        <div>
          <dt className="text-label font-medium text-ink-muted uppercase">Top recommendation</dt>
          <dd className="mt-1 text-ink">{samePrimary ? `Unchanged: ${result.primary.title}` : `${previous.primary.title} → ${result.primary.title}`}</dd>
        </div>
        <div>
          <dt className="text-label font-medium text-ink-muted uppercase">New this time</dt>
          <dd className="mt-1 text-ink">{added.length ? added.map((c) => titles.get(c)).join(', ') : 'Nothing new'}</dd>
        </div>
        <div>
          <dt className="text-label font-medium text-ink-muted uppercase">No longer suggested</dt>
          <dd className="mt-1 text-ink">{dropped.length ? dropped.map((c) => titles.get(c)).join(', ') : 'Nothing dropped'}</dd>
        </div>
      </dl>
      <Link to={routes.discoveryAssessment(previous.assessmentId)} className="mt-4 inline-block text-sm font-medium text-ink hover:text-accent-ink">
        Open the previous result
      </Link>
    </section>
  )
}

interface ResultViewProps {
  result: CareerResult
  ai: AIStatus | null
  previous: PreviousResult | null
  onResultChange: (r: CareerResult) => void
}

export function ResultView({ result, ai, previous, onResultChange }: ResultViewProps) {
  const navigate = useNavigate()
  const [retaking, setRetaking] = useState(false)
  const [retakeError, setRetakeError] = useState<string | null>(null)
  const { primary, nextSteps } = result

  async function retake() {
    if (retaking) return
    setRetaking(true)
    setRetakeError(null)
    try {
      const { assessment } = await discoveryApi.start(true)
      navigate(routes.discoveryAssessment(assessment.id))
    } catch (err) {
      setRetakeError(err instanceof ApiError ? err.message : 'A new assessment could not be started.')
      setRetaking(false)
    }
  }

  return (
    <div className="space-y-12">
      <header>
        <p className="text-sm text-ink-muted">{formatDateTime(result.createdAt)}</p>
        <h1 className="mt-1 text-h2 font-semibold text-ink">Your career discovery results</h1>
        <p className="mt-3 max-w-[46rem] text-lede leading-relaxed text-ink-muted">{result.summary}</p>
        <div className="mt-5 max-w-[46rem]">
          <SourceNote result={result} ai={ai} onExplain={onResultChange} />
        </div>
      </header>

      <section aria-labelledby="primary" className="card overflow-hidden">
        <div className="tone-inverse bg-canvas px-6 py-7 text-ink sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-label font-medium text-ink-muted uppercase">Recommended path</p>
            <BandTag band={primary.band} />
          </div>
          <h2 id="primary" className="mt-2 text-h2 font-semibold">
            {primary.title}
          </h2>
          <p className="mt-3 max-w-[46rem] leading-relaxed text-ink-muted">{primary.why}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <PrimaryPathControl slug={primary.career} title={primary.title} />
            <ButtonLink to={routes.path(primary.career)} variant="secondary">
              Read the career guide
            </ButtonLink>
          </div>
        </div>
        <div className="grid gap-7 px-6 py-7 sm:px-8 md:grid-cols-2">
          <List title="Matches your interests" items={primary.matchingInterests} />
          <List title="Skills you already have" items={primary.existingSkills} />
          <List title="Skills to develop" items={primary.skillsToDevelop} />
          <List title="Challenges to expect" items={primary.challenges} />
          <div className="md:col-span-2">
            <h3 className="text-label font-medium text-ink-muted uppercase">Where to start</h3>
            <p className="mt-2 max-w-[46rem] text-[0.9375rem] leading-relaxed text-ink">{primary.startingPoint}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="next-steps">
        <h2 id="next-steps" className="text-h3 font-semibold text-ink">
          Your first steps in {primary.title}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Taken from CAIRN’s roadmap and library for this path.</p>
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          {nextSteps.topics.length > 0 && (
            <div>
              <h3 className="text-label font-medium text-ink-muted uppercase">First roadmap topics</h3>
              <ol className="mt-3 divide-y divide-line rounded-xl ring-1 ring-line">
                {nextSteps.topics.map((t, i) => (
                  <li key={t.topicKey}>
                    <Link to={topicHref(t.career, t.topicKey)} className="flex items-center gap-4 px-4 py-3 hover:bg-sunken">
                      <span className="w-5 text-sm text-ink-muted tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.9375rem] text-ink">{t.title}</span>
                        <span className="block text-xs text-ink-muted">{t.stageTitle}</span>
                      </span>
                      <ArrowRight aria-hidden className="size-4 text-ink-muted" />
                    </Link>
                  </li>
                ))}
              </ol>
              <ButtonLink to={routes.roadmapFor(primary.career)} variant="ghost" size="sm" className="mt-2 -ml-3">
                See the full roadmap
                <ArrowRight aria-hidden />
              </ButtonLink>
            </div>
          )}
          <div className="space-y-8">
            {nextSteps.technologies.length > 0 && (
              <div>
                <h3 className="text-label font-medium text-ink-muted uppercase">Foundational technologies</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {nextSteps.technologies.map((t) => (
                    <li key={t} className="rounded-md bg-sunken px-2.5 py-1 text-sm text-ink ring-1 ring-line">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nextSteps.resources.length > 0 && (
              <div>
                <h3 className="text-label font-medium text-ink-muted uppercase">Resources in the CAIRN library</h3>
                <ul className="mt-3 space-y-2">
                  {nextSteps.resources.map((r) => (
                    <li key={r.slug}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2 text-[0.9375rem] text-ink hover:text-accent-ink">
                        <span className="min-w-0">
                          {r.title}
                          <span className="ml-2 text-xs text-ink-muted">
                            {r.provider} · {r.type}
                          </span>
                        </span>
                        <ExternalLink aria-hidden className="mt-1 size-3.5 shrink-0 text-ink-muted" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nextSteps.projects.length > 0 && (
              <div>
                <h3 className="text-label font-medium text-ink-muted uppercase">Beginner projects</h3>
                <ul className="mt-3 space-y-2">
                  {nextSteps.projects.map((p) => (
                    <li key={p.slug}>
                      <Link to={routes.project(p.slug)} className="text-[0.9375rem] text-ink hover:text-accent-ink">
                        {p.title}
                      </Link>
                      <span className="ml-2 text-xs text-ink-muted capitalize">
                        {p.difficulty} · about {p.hours} hours
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="alternatives">
        <h2 id="alternatives" className="text-h3 font-semibold text-ink">
          Alternatives worth exploring
        </h2>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {result.alternatives.map((alt) => (
            <li key={alt.career} className="grid gap-4 py-6 md:grid-cols-[14rem_minmax(0,1fr)]">
              <div>
                <h3 className="font-semibold text-ink">{alt.title}</h3>
                <BandTag band={alt.band} />
                <div className="mt-3 flex flex-col items-start gap-1">
                  <Link to={routes.path(alt.career)} className="text-sm font-medium text-ink hover:text-accent-ink">
                    Career guide
                  </Link>
                  {alt.startTopic && (
                    <Link to={topicHref(alt.career, alt.startTopic.topicKey)} className="text-sm text-ink-muted hover:text-ink">
                      Start with {alt.startTopic.title}
                    </Link>
                  )}
                </div>
              </div>
              <div className="space-y-3 text-[0.9375rem] leading-relaxed">
                <p className="text-ink">{alt.why}</p>
                <p className="text-ink-muted">
                  <span className="font-medium text-ink">How it differs: </span>
                  {alt.difference}
                </p>
                {alt.sharedStrengths.length > 0 && (
                  <p className="text-ink-muted">
                    <span className="font-medium text-ink">Shared strengths: </span>
                    {alt.sharedStrengths.join(', ')}
                  </p>
                )}
                <PrimaryPathControl slug={alt.career} title={alt.title} size="sm" />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ranking">
        <h2 id="ranking" className="text-h3 font-semibold text-ink">
          How every path matched
        </h2>
        <p className="mt-1 max-w-[46rem] text-sm leading-relaxed text-ink-muted">
          Grouped roughly by how well your answers line up with each path’s typical interests, skills and working style. This is an
          approximate guide from a short questionnaire, not a measured score or a prediction of success.
        </p>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          {(['strong', 'good', 'possible'] as const).map((band) => {
            const careers = result.ranking.filter((r) => r.band === band)
            return (
              <div key={band}>
                <h3 className="text-sm font-medium text-ink">{bandLabels[band]}</h3>
                {careers.length ? (
                  <ul className="mt-2 space-y-1">
                    {careers.map((c) => (
                      <li key={c.career}>
                        <Link to={routes.path(c.career)} className="text-[0.9375rem] text-ink-muted hover:text-ink">
                          {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-ink-muted">None</p>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {previous && <Comparison result={result} previous={previous} />}

      <details className="group border-t border-line pt-6">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-ink">
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
          Your answers
        </summary>
        <dl className="mt-4 grid gap-x-8 gap-y-3 text-[0.9375rem] sm:grid-cols-2">
          {result.answerSummary.map((a) => (
            <div key={a.question}>
              <dt className="text-sm text-ink-muted">{a.question}</dt>
              <dd className="text-ink">{a.answer}</dd>
            </div>
          ))}
        </dl>
      </details>

      <footer className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[34rem] text-sm leading-relaxed text-ink-muted">
          These results are a starting point, not a verdict. Explore any path that interests you, and retake the assessment as your
          interests change. Earlier results stay in your history.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to={`${routes.assistant}?mode=recommend`} variant="secondary">
            <MessageSquareText aria-hidden />
            Talk it through
          </ButtonLink>
          <Button variant="secondary" onClick={() => void retake()} aria-disabled={retaking || undefined}>
            <RotateCw aria-hidden />
            {retaking ? 'Starting…' : 'Retake the assessment'}
          </Button>
        </div>
      </footer>
      {retakeError && <FormAlert tone="error">{retakeError}</FormAlert>}
    </div>
  )
}
