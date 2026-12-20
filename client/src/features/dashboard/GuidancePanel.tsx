import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { assistantLink } from '@/features/assistant/assistantApi'
import type { RoadmapSummary } from '@/features/careers/types'
import type { DiscoverySummary } from '@/features/discovery/types'
import { formatDate } from '@/features/quizzes/quizMeta'

const linkClass = 'group inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-accent-ink'

/** Career discovery and the learning assistant, from the learner's real state. */
export function GuidancePanel({ discovery, roadmap }: { discovery: DiscoverySummary; roadmap: RoadmapSummary | null }) {
  const { latest, draftId } = discovery
  const resume = roadmap?.resume ?? null
  return (
    <section aria-labelledby="guidance-title" className="card divide-y divide-line">
      <div className="p-6">
        <h2 id="guidance-title" className="font-semibold text-ink">
          Career discovery
        </h2>
        {draftId ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">You have an assessment in progress. Your answers so far are saved.</p>
            <Link to={routes.discoveryAssessment(draftId)} className={`${linkClass} mt-3`}>
              Continue the assessment <ArrowRight aria-hidden className="size-4" />
            </Link>
          </>
        ) : latest ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Your latest result ({formatDate(latest.createdAt)}) recommended <span className="font-medium text-ink">{latest.primary.title}</span>
              {latest.alternatives.length > 0 && `, with ${latest.alternatives.map((a) => a.title).join(' and ')} as alternatives`}.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <Link to={routes.discoveryAssessment(latest.assessmentId)} className={linkClass}>
                View results <ArrowRight aria-hidden className="size-4" />
              </Link>
              <Link to={routes.discovery} className="text-sm text-ink-muted hover:text-ink">
                History and retake
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">Not sure which path suits you? A five-minute assessment suggests paths that fit your interests and skills.</p>
            <Link to={routes.discovery} className={`${linkClass} mt-3`}>
              Take the assessment <ArrowRight aria-hidden className="size-4" />
            </Link>
          </>
        )}
      </div>
      <div className="p-6">
        <h2 className="font-semibold text-ink">Learning assistant</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Ask about concepts, code, errors, interviews or your projects. It knows your path and progress.
        </p>
        <div className="mt-3 flex flex-col items-start gap-2">
          {resume && roadmap && (
            <Link to={assistantLink({ mode: 'explain', career: roadmap.careerSlug, topic: resume.topicKey })} className={linkClass}>
              Ask about {resume.title} <ArrowRight aria-hidden className="size-4" />
            </Link>
          )}
          <Link to={routes.assistant} className={resume ? 'text-sm text-ink-muted hover:text-ink' : linkClass}>
            Open the assistant {!resume && <ArrowRight aria-hidden className="size-4" />}
          </Link>
        </div>
      </div>
    </section>
  )
}
