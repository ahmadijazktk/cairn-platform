import { ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { levelLabels, plural } from './quizMeta'
import type { RoadmapQuizzes } from './types'

const linkClass = 'font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

function bestNote(progress: RoadmapQuizzes['progress'][string] | undefined) {
  if (progress?.inProgressId) return 'unfinished'
  if (!progress?.attempts) return null
  return `best ${progress.best}%${progress.passed ? ', passed' : ''}`
}

/**
 * Quizzes that ask about one topic, and how the learner did on that topic in
 * their latest attempts. Results never change completion: that stays the
 * learner's call; at most we suggest a second look.
 */
export function TopicQuizzes({ topicKey, done, data }: { topicKey: string; done: boolean; data: RoadmapQuizzes | null }) {
  const quizzes = data?.topics[topicKey] ?? []
  if (!data || quizzes.length === 0) return null
  const result = data.topicResults[topicKey]

  return (
    <div>
      <h5 className="text-label font-medium text-ink-muted uppercase">Check your understanding</h5>
      <ul className="mt-2 space-y-1.5">
        {quizzes.map((quiz) => {
          const note = bestNote(data.progress[quiz.slug])
          return (
            <li key={quiz.slug} className="flex items-start gap-2 text-sm">
              <ClipboardCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-lavender-ink" strokeWidth={2} />
              <span className="text-ink-muted">
                <Link to={routes.quiz(quiz.slug)} className={linkClass}>
                  {quiz.title}
                </Link>{' '}
                · {plural(quiz.questions, 'question')} on this topic{note && ` · ${note}`}
              </span>
            </li>
          )
        })}
      </ul>
      {result && (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          {done && result.percent < 60
            ? `Your latest quiz answers on this topic were ${result.correct} of ${result.total} correct. It may be worth revisiting before moving on.`
            : `Your latest quiz answers on this topic: ${result.correct} of ${result.total} correct.`}
        </p>
      )}
    </div>
  )
}

/** The stage's own assessment, if it has one. */
export function StageQuizzes({ stageKey, data }: { stageKey: string; data: RoadmapQuizzes | null }) {
  const quizzes = data?.stages[stageKey] ?? []
  if (!data || quizzes.length === 0) return null
  return (
    <div className="mt-6 rounded-xl px-4 py-3.5 text-sm ring-1 ring-line">
      <p className="font-medium text-ink">Stage check</p>
      <ul className="mt-1.5 space-y-1.5">
        {quizzes.map((quiz) => {
          const note = bestNote(data.progress[quiz.slug])
          return (
            <li key={quiz.slug} className="text-ink-muted">
              <Link to={routes.quiz(quiz.slug)} className={linkClass}>
                {quiz.title}
              </Link>{' '}
              · {levelLabels[quiz.difficulty]} · {plural(quiz.questionCount, 'question')}
              {note ? ` · ${note}` : ' · not taken yet'}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
