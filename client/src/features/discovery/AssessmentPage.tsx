import { useParams } from 'react-router'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { aiApi } from '@/features/assistant/aiApi'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { AssessmentRunner } from './AssessmentRunner'
import { discoveryApi } from './discoveryApi'
import { ResultView } from './ResultView'

/** One assessment: the questions while it is a draft, its results once submitted. */
export function AssessmentPage() {
  const { id = '' } = useParams()
  const data = useQuery(`assessment:${id}`, (signal) => discoveryApi.get(id, signal))
  const questionnaire = useQuery('questionnaire', (signal) => discoveryApi.questionnaire(signal))
  const submitted = data.data?.assessment.status === 'submitted'
  const ai = useQuery(submitted ? `ai-status:${id}` : null, (signal) => aiApi.status(signal))
  const history = useQuery(submitted ? `discovery-list:${id}` : null, (signal) => discoveryApi.list(signal))
  usePageTitle(submitted ? 'Your career discovery results' : 'Career discovery')

  if (data.status === 'error' || questionnaire.status === 'error') {
    const err = data.error ?? questionnaire.error
    return (
      <PageShell>
        <LoadError
          title={err?.status === 404 ? 'Assessment not found' : 'This assessment didn’t load'}
          message={err?.status === 404 ? 'It may have been discarded. Your other assessments are in your history.' : (err?.message ?? 'Please try again.')}
          onRetry={() => {
            data.retry()
            questionnaire.retry()
          }}
        />
      </PageShell>
    )
  }
  if (!data.data || !questionnaire.data || data.data.assessment.id !== id) {
    return (
      <PageShell>
        <div role="status" className="flex items-center gap-3 py-20 text-sm text-ink-muted">
          <Spinner /> Loading the assessment…
        </div>
      </PageShell>
    )
  }

  const { assessment, result } = data.data
  // The most recent earlier result, for comparison.
  const previous = (history.data?.assessments ?? [])
    .filter((a) => a.id !== assessment.id && a.result && a.submittedAt && assessment.submittedAt && a.submittedAt < assessment.submittedAt)
    .map((a) => ({ ...a.result!, assessmentId: a.id }))[0] ?? null

  return (
    <PageShell>
      <Breadcrumbs
        className="mb-6"
        items={[
          { label: 'Career discovery', to: routes.discovery },
          { label: result ? 'Results' : 'Assessment' },
        ]}
      />
      {assessment.status === 'submitted' && result ? (
        <ResultView
          key={result.id}
          result={result}
          ai={ai.data}
          previous={previous}
          onResultChange={(r) => data.replace({ assessment, result: r })}
        />
      ) : (
        <AssessmentRunner questionnaire={questionnaire.data} assessment={assessment} onSubmitted={(next) => data.replace(next)} />
      )}
    </PageShell>
  )
}
