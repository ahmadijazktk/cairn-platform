import { Link } from 'react-router'
import { routes } from '@/config/site'
import { formatDate, levelLabels, plural, topicLink } from '@/features/quizzes/quizMeta'
import type { QuizDashboard } from '@/features/quizzes/types'

const linkClass = 'text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink'

function Recommended({ quizzes }: { quizzes: QuizDashboard['recommended'] }) {
  if (quizzes.length === 0) return null
  return (
    <ul className="mt-3 space-y-2.5">
      {quizzes.map((quiz) => (
        <li key={quiz.slug}>
          <Link to={routes.quiz(quiz.slug)} className="font-medium text-ink hover:text-accent-ink">
            {quiz.title}
          </Link>
          <span className="block text-xs text-ink-muted">
            {levelLabels[quiz.difficulty]} · {plural(quiz.questionCount, 'question')} · about {quiz.minutes} min
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Quiz results on the dashboard: only counts and topics taken from the learner's own submitted attempts. */
export function QuizPanel({ quizzes }: { quizzes: QuizDashboard }) {
  const empty = quizzes.attempts === 0

  return (
    <section aria-labelledby="quiz-panel" className="card overflow-hidden">
      <div className="flex items-baseline justify-between gap-3 px-6 pt-6">
        <h2 id="quiz-panel" className="font-semibold text-ink">
          Quizzes
        </h2>
        <Link to={empty ? routes.quizzes : routes.quizResults} className={linkClass}>
          {empty ? 'Browse quizzes' : 'Your results'}
        </Link>
      </div>

      {empty ? (
        <div className="px-6 pt-2 pb-6">
          <p className="text-sm text-ink-muted">
            {quizzes.inProgress[0] ? (
              <>
                You have an unfinished quiz:{' '}
                <Link to={routes.quiz(quizzes.inProgress[0].quizSlug)} className={linkClass}>
                  resume {quizzes.inProgress[0].quizTitle}
                </Link>
                .
              </>
            ) : (
              'No quizzes taken yet. Each one checks a few roadmap topics and explains every answer, so you know what to revise.'
            )}
          </p>
          {quizzes.recommended.length > 0 && (
            <>
              <h3 className="mt-5 text-label font-medium text-ink-muted uppercase">Good places to start</h3>
              <Recommended quizzes={quizzes.recommended} />
            </>
          )}
        </div>
      ) : (
        <>
          <p className="px-6 pt-1 text-sm text-ink-muted">
            {plural(quizzes.completed, 'quiz', 'quizzes')} completed · {plural(quizzes.attempts, 'attempt')} · {quizzes.passed} passed
          </p>
          <div className="mt-4 grid border-t border-line md:grid-cols-2">
            <div className="p-6">
              <h3 className="text-label font-medium text-ink-muted uppercase">Recent attempts</h3>
              <ul className="mt-3 space-y-3">
                {quizzes.inProgress.map((a) => (
                  <li key={a.id} className="text-sm">
                    <Link to={routes.quiz(a.quizSlug)} className="font-medium text-ink hover:text-accent-ink">
                      {a.quizTitle}
                    </Link>
                    <span className="block text-xs font-medium text-lavender-ink">Unfinished · resume</span>
                  </li>
                ))}
                {quizzes.recent.map((a) => (
                  <li key={a.id} className="text-sm">
                    <Link to={routes.quizAttempt(a.id)} className="font-medium text-ink hover:text-accent-ink">
                      {a.quizTitle}
                    </Link>
                    <span className="block text-xs text-ink-muted tabular-nums">
                      {formatDate(a.submittedAt!)} · {a.score?.percent}%{a.passed ? ' · Passed' : ''}
                    </span>
                  </li>
                ))}
              </ul>
              {quizzes.bestRecent && (
                <p className="mt-4 text-xs text-ink-muted">
                  Best recent result: <span className="font-medium text-ink">{quizzes.bestRecent.quizTitle}</span>, {quizzes.bestRecent.score?.percent}%
                </p>
              )}
            </div>
            <div className="border-t border-line p-6 md:border-t-0 md:border-l">
              {quizzes.needsRevision.length > 0 ? (
                <>
                  <h3 className="text-label font-medium text-ink-muted uppercase">Topics to revise</h3>
                  <ul className="mt-3 space-y-3">
                    {quizzes.needsRevision.map((t) => (
                      <li key={`${t.career}/${t.topicKey}`} className="text-sm">
                        <Link to={topicLink(t)} className="font-medium text-ink hover:text-accent-ink">
                          {t.title}
                        </Link>
                        <span className="block text-xs text-ink-muted tabular-nums">
                          {t.correct} of {t.total} correct{t.quiz ? ` in ${t.quiz.title}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : quizzes.recommended.length > 0 ? (
                <>
                  <h3 className="text-label font-medium text-ink-muted uppercase">Try next</h3>
                  <Recommended quizzes={quizzes.recommended} />
                </>
              ) : (
                <p className="text-sm text-ink-muted">No topics need revision based on your latest attempts.</p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
