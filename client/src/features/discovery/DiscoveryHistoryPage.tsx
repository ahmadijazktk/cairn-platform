import { ArrowRight, Signpost, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/Feedback'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { formatDateTime } from '@/features/quizzes/quizMeta'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { discoveryApi } from './discoveryApi'
import type { AssessmentListItem } from './types'

/** Every assessment the learner has taken, newest first, with a way to start again. */
export function DiscoveryHistoryPage() {
  usePageTitle('Career discovery')
  const navigate = useNavigate()
  const list = useQuery('discovery-list', (signal) => discoveryApi.list(signal))
  const [pending, setPending] = useState<'new' | 'retake' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [discarding, setDiscarding] = useState<AssessmentListItem | null>(null)
  const [discardPending, setDiscardPending] = useState(false)

  const assessments = list.data?.assessments ?? []
  const draft = assessments.find((a) => a.status === 'draft') ?? null
  const done = assessments.filter((a) => a.status === 'submitted')

  async function start(prefill: boolean) {
    if (pending) return
    setPending(prefill ? 'retake' : 'new')
    setError(null)
    try {
      const { assessment } = await discoveryApi.start(prefill)
      navigate(routes.discoveryAssessment(assessment.id))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The assessment could not be started. Please try again.')
      setPending(null)
    }
  }

  async function discard() {
    if (!discarding || discardPending) return
    setDiscardPending(true)
    try {
      await discoveryApi.discard(discarding.id)
      list.replace({ assessments: assessments.filter((a) => a.id !== discarding.id) })
      setDiscarding(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The draft could not be discarded.')
      setDiscarding(null)
    } finally {
      setDiscardPending(false)
    }
  }

  return (
    <PageShell>
      <header className="flex flex-col gap-5 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-h2 font-semibold text-ink">Career discovery</h1>
          <p className="mt-2 max-w-[38rem] text-[0.9375rem] leading-relaxed text-ink-muted">
            Answer a short set of questions about your interests, skills and goals, and get a recommended path with alternatives and
            first steps. Every result you get is kept here.
          </p>
        </div>
        {list.status === 'ready' && !draft && (
          <div className="flex flex-wrap gap-3">
            {done.length > 0 && (
              <Button variant="secondary" onClick={() => void start(true)} aria-disabled={pending !== null || undefined}>
                {pending === 'retake' ? 'Starting…' : 'Retake with my last answers'}
              </Button>
            )}
            <Button onClick={() => void start(false)} aria-disabled={pending !== null || undefined}>
              {pending === 'new' ? 'Starting…' : done.length ? 'Start fresh' : 'Start the assessment'}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </header>
      {error && (
        <FormAlert tone="error" className="mt-6">
          {error}
        </FormAlert>
      )}

      {list.status === 'error' ? (
        <LoadError className="mt-8" title="Your assessments didn’t load" message={list.error.message} onRetry={list.retry} />
      ) : list.status === 'loading' && !list.data ? (
        <div role="status" className="flex items-center gap-3 py-16 text-sm text-ink-muted">
          <Spinner /> Loading your assessments…
        </div>
      ) : (
        <>
          {draft && (
            <section aria-label="Assessment in progress" className="mt-8 flex flex-col gap-4 rounded-xl bg-lavender/10 px-5 py-5 ring-1 ring-lavender-ink/25 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-ink">You have an assessment in progress</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Started {formatDateTime(draft.createdAt)} · your answers so far are saved.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={() => setDiscarding(draft)}>
                  <Trash2 aria-hidden />
                  Discard
                </Button>
                <ButtonLink to={routes.discoveryAssessment(draft.id)} size="sm">
                  Continue
                  <ArrowRight aria-hidden />
                </ButtonLink>
              </div>
            </section>
          )}

          {done.length === 0 ? (
            !draft && (
              <EmptyState icon={Signpost} title="No results yet" className="mt-8">
                It takes about five minutes. You can go back and change answers before you see your results.
              </EmptyState>
            )
          ) : (
            <section aria-labelledby="past" className="mt-10">
              <h2 id="past" className="text-label font-medium text-ink-muted uppercase">
                Your results
              </h2>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {done.map((a, i) => (
                  <li key={a.id}>
                    <Link to={routes.discoveryAssessment(a.id)} className="group flex items-center gap-4 py-4 hover:bg-sunken/60 sm:px-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">
                          {a.result?.primary.title ?? 'Result unavailable'}
                          {i === 0 && <span className="ml-2 rounded-full bg-lavender/20 px-2 py-0.5 text-xs font-medium text-lavender-ink">Latest</span>}
                        </p>
                        <p className="mt-0.5 text-sm text-ink-muted">
                          {a.submittedAt ? formatDateTime(a.submittedAt) : ''}
                          {a.result && a.result.alternatives.length > 0 && ` · also ${a.result.alternatives.map((x) => x.title).join(', ')}`}
                          {a.result && ` · ${a.result.source === 'ai' ? 'AI-written reasons' : 'rule-based reasons'}`}
                        </p>
                      </div>
                      <ArrowRight aria-hidden className="size-4 text-ink-muted transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Dialog
        open={discarding !== null}
        onClose={() => setDiscarding(null)}
        title="Discard this assessment?"
        description="Your answers in this unfinished assessment will be deleted. Results you’ve already received are not affected."
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setDiscarding(null)}>
            Keep it
          </Button>
          <Button onClick={() => void discard()} aria-disabled={discardPending || undefined}>
            {discardPending ? 'Discarding…' : 'Discard'}
          </Button>
        </div>
      </Dialog>
    </PageShell>
  )
}
