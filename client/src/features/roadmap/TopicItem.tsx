import { Check, ChevronDown, Clock, MessageSquareText } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { assistantLink } from '@/features/assistant/assistantApi'
import type { RoadmapTopic } from '@/features/careers/types'
import { TopicProjects } from '@/features/projects/RoadmapProjects'
import type { RoadmapProjects } from '@/features/projects/types'
import { TopicQuizzes } from '@/features/quizzes/RoadmapQuizzes'
import type { RoadmapQuizzes } from '@/features/quizzes/types'
import { cn } from '@/lib/cn'
import { formatHours, topicElementId, type TopicState } from './roadmapView'
import { TopicLearning } from './TopicLearning'

interface TopicItemProps {
  /** The roadmap's career slug, for the topic's recommended resources. */
  career: string
  topic: RoadmapTopic
  state: TopicState
  pending: boolean
  open: boolean
  prerequisites: Array<{ key: string; title: string; done: boolean }>
  onToggleOpen: () => void
  onSetDone: (done: boolean) => void
  onJumpTo: (topicKey: string) => void
  /** Quizzes on this roadmap and the learner's results; null while loading or if they failed to load. */
  quizzes: RoadmapQuizzes | null
  /** Projects that practise topics on this roadmap; null while loading or if they failed to load. */
  projects: RoadmapProjects | null
}

/** One topic: a completion toggle, its title, and details that expand in place. */
export function TopicItem({ career, topic, state, pending, open, prerequisites, onToggleOpen, onSetDone, onJumpTo, quizzes, projects }: TopicItemProps) {
  const done = state === 'completed'
  const detailsId = `${topicElementId(topic.key)}-details`
  const missing = prerequisites.filter((item) => !item.done)

  return (
    <li id={topicElementId(topic.key)} className="scroll-mt-24 border-t border-line first:border-t-0">
      <div className={cn('flex items-start gap-3 py-3.5 sm:gap-4', state === 'current' && '-mx-3 rounded-xl bg-lavender/8 px-3 sm:-mx-4 sm:px-4')}>
        <button
          type="button"
          aria-pressed={done}
          aria-label={done ? `Mark “${topic.title}” as not complete` : `Mark “${topic.title}” as complete`}
          aria-disabled={pending || undefined}
          onClick={() => !pending && onSetDone(!done)}
          className={cn(
            'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full transition-colors duration-150',
            done && 'bg-ink text-canvas hover:bg-ink/85',
            state === 'current' && 'bg-surface ring-2 ring-lavender hover:bg-lavender/15',
            state === 'upcoming' && 'bg-surface ring-1 ring-line-strong hover:ring-ink-muted',
            pending && 'animate-pulse',
          )}
        >
          {done && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
          {state === 'current' && <span aria-hidden className="size-2 rounded-full bg-lavender" />}
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={onToggleOpen}
            className="group flex w-full items-start justify-between gap-3 rounded-sm text-left"
          >
            <span className="min-w-0">
              <span className={cn('font-medium text-ink', done && 'text-ink-muted')}>{topic.title}</span>
              {state === 'current' && (
                <span className="ml-2 inline-block rounded-full bg-lavender/20 px-2 py-0.5 align-[1px] text-[0.6875rem] font-semibold tracking-wide text-lavender-ink uppercase">
                  Up next
                </span>
              )}
              {topic.optional && (
                <span className="ml-2 inline-block rounded-full bg-sunken px-2 py-0.5 align-[1px] text-[0.6875rem] font-medium text-ink-muted">
                  Optional
                </span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-ink-muted tabular-nums">
              <span className="hidden sm:inline">{formatHours(topic.hours)}</span>
              <span className="sm:hidden">{topic.hours} h</span>
              <ChevronDown
                aria-hidden
                className={cn('size-4 transition-transform duration-200 group-hover:text-ink', open && 'rotate-180')}
              />
            </span>
          </button>
          {!open && <p className="mt-0.5 line-clamp-1 text-sm text-ink-muted">{topic.summary}</p>}

          {open && (
            <div id={detailsId} className="mt-3 space-y-4 pb-1 text-[0.9375rem] leading-relaxed">
              <p className="text-ink">{topic.summary}</p>
              <div>
                <h5 className="text-label font-medium text-ink-muted uppercase">Why it matters</h5>
                <p className="mt-1 text-ink">{topic.why}</p>
              </div>
              <div>
                <h5 className="text-label font-medium text-ink-muted uppercase">Key concepts</h5>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {topic.concepts.map((concept) => (
                    <li key={concept} className="rounded-md bg-sunken px-2 py-1 text-[0.8125rem] font-medium text-ink">
                      {concept}
                    </li>
                  ))}
                </ul>
              </div>
              {prerequisites.length > 0 && (
                <div>
                  <h5 className="text-label font-medium text-ink-muted uppercase">Builds on</h5>
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                    {prerequisites.map((item) => (
                      <li key={item.key} className="flex items-center gap-1.5">
                        {item.done ? (
                          <Check aria-hidden className="size-3.5 text-success" strokeWidth={2.5} />
                        ) : (
                          <span aria-hidden className="size-2 rounded-full ring-1 ring-line-strong" />
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpTo(item.key)}
                          className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                        >
                          {item.title}
                        </button>
                        <span className="sr-only">{item.done ? '(completed)' : '(not completed yet)'}</span>
                      </li>
                    ))}
                  </ul>
                  {!done && missing.length > 0 && (
                    <p className="mt-2 text-[0.8125rem] text-ink-muted">
                      You can study this now; it will be easier once {missing.length === 1 ? 'that topic is' : 'those topics are'} done.
                    </p>
                  )}
                </div>
              )}
              <div>
                <h5 className="text-label font-medium text-ink-muted uppercase">You’ll be able to</h5>
                <p className="mt-1 text-ink">{topic.outcome}</p>
              </div>
              <TopicLearning career={career} topicKey={topic.key} />
              <TopicQuizzes topicKey={topic.key} done={done} data={quizzes} />
              <TopicProjects topicKey={topic.key} data={projects} />
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="sm"
                  variant={done ? 'secondary' : 'primary'}
                  aria-disabled={pending || undefined}
                  onClick={() => !pending && onSetDone(!done)}
                >
                  {done ? 'Mark as not complete' : 'Mark as complete'}
                </Button>
                <Link
                  to={assistantLink({ mode: 'explain', career, topic: topic.key })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-ink/5 hover:text-ink"
                >
                  <MessageSquareText aria-hidden className="size-4" />
                  Ask the assistant
                </Link>
                <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-ink-muted">
                  <Clock aria-hidden className="size-3.5" strokeWidth={2} />
                  About {formatHours(topic.hours)} of focused study
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
