import { ArrowRight, Compass } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormAlert } from '@/components/ui/Form'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { routes } from '@/config/site'
import { useAuth } from '@/features/auth/authContext'
import type { RedirectState } from '@/features/auth/RouteGuards'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { discoveryApi } from './discoveryApi'

/** The public front door of career discovery: what it asks, how results are made, and a way in. */
export function AssessmentIntroPage() {
  usePageTitle('Career discovery')
  const { status } = useAuth()
  const navigate = useNavigate()
  const questionnaire = useQuery('questionnaire', (signal) => discoveryApi.questionnaire(signal))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const steps = questionnaire.data?.steps ?? []
  const questionCount = steps.reduce((n, s) => n + s.questions.length, 0)

  async function start() {
    setPending(true)
    setError(null)
    try {
      const { assessment } = await discoveryApi.start(false)
      navigate(routes.discoveryAssessment(assessment.id))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The assessment could not be started. Please try again.')
      setPending(false)
    }
  }

  const signUpState: RedirectState = { from: { pathname: routes.assessment, search: '' } }

  return (
    <>
      <PageHeader
        badge="Career discovery"
        badgeIcon={Compass}
        title="Find the technology careers that fit how you think"
        description="A short assessment about what interests you, what you can already do, how you like to work and what you want. You get a recommended path, alternatives worth exploring, and the first steps to take."
      >
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
          {status === 'authenticated' ? (
            <>
              <Button size="lg" onClick={() => void start()} aria-disabled={pending || undefined}>
                {pending ? 'Starting…' : 'Start the assessment'}
                <ArrowRight aria-hidden />
              </Button>
              <ButtonLink to={routes.discovery} variant="secondary" size="lg">
                Your previous results
              </ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink to={routes.signUp} state={signUpState} size="lg">
                Create a free account to start
                <ArrowRight aria-hidden />
              </ButtonLink>
              <ButtonLink to={routes.signIn} state={signUpState} variant="secondary" size="lg">
                Sign in
              </ButtonLink>
            </>
          )}
        </div>
        {error && (
          <FormAlert tone="error" className="mt-4 max-w-[34rem]">
            {error}
          </FormAlert>
        )}
      </PageHeader>

      <Container className="pb-20 md:pb-28">
        <div className="grid gap-12 border-t border-line pt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="what-it-asks">
            <h2 id="what-it-asks" className="text-label font-medium text-ink-muted uppercase">
              What it asks
            </h2>
            {questionnaire.status === 'error' ? (
              <p className="mt-4 text-sm text-ink-muted">The questions didn’t load. You can still start the assessment.</p>
            ) : (
              <ol className="mt-4 divide-y divide-line">
                {steps.map((step, i) => (
                  <li key={step.key} className="flex gap-5 py-5">
                    <span className="w-6 shrink-0 text-sm text-ink-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <h3 className="font-semibold text-ink">{step.title}</h3>
                      <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-muted">{step.questions.map((q) => q.prompt).join(' ')}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <aside className="space-y-6 text-sm leading-relaxed text-ink-muted">
            <div>
              <h2 className="text-label font-medium uppercase">How long</h2>
              <p className="mt-2 text-ink">{questionCount ? `${questionCount} questions in ${steps.length} short steps. ` : ''}About five minutes. Your answers save as you go, and you can go back and change any of them.</p>
            </div>
            <div>
              <h2 className="text-label font-medium uppercase">How results are made</h2>
              <p className="mt-2">
                Your answers are matched against CAIRN’s description of each of the 13 career paths to make a shortlist. When AI is
                enabled, it explains the best fits using your answers; otherwise CAIRN’s own rules do, and the results page says which.
              </p>
            </div>
            <div>
              <h2 className="text-label font-medium uppercase">What it is not</h2>
              <p className="mt-2">
                A guide, not a professional aptitude test. Every recommendation shows its reasons so you can judge them, and you can
                explore or choose any path you like.
              </p>
            </div>
          </aside>
        </div>
      </Container>
    </>
  )
}
