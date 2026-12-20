import { Flag, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Form'
import { IconTile } from '@/components/ui/Layout'
import { ApiError } from '@/lib/api'
import { formatDayMonth, formatMinutes, formatRelativeDay } from '@/lib/dates'
import { dashboardApi, type LearningSummary, type StudySession } from './dashboardApi'

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 px-4 py-5 sm:px-6 md:px-7">
      <dt className="text-[0.8125rem] text-ink-muted sm:text-sm">{label}</dt>
      <dd className="mt-1 text-[1.125rem] leading-tight font-semibold tracking-tight whitespace-nowrap text-ink tabular-nums sm:text-[1.5rem]">
        {value}
      </dd>
      <dd className="mt-0.5 text-xs text-ink-muted">{note}</dd>
    </div>
  )
}

/** One logged session. Removing it takes two clicks, so a slip doesn't lose a record. */
function SessionRow({ session, today, onRemoved }: { session: StudySession; today: string; onRemoved: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async () => {
    setBusy(true)
    setError(null)
    try {
      await dashboardApi.deleteSession(session.id)
      onRemoved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove it.')
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem] font-medium text-ink">{session.topic}</p>
        <p className="text-[0.8125rem] text-ink-muted">
          {formatRelativeDay(session.date, today)} · {formatMinutes(session.minutes)}
        </p>
        {error && <p className="text-[0.8125rem] text-danger">{error}</p>}
      </div>
      {confirming ? (
        <span className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={remove} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-danger/10 px-2.5 text-xs font-medium text-danger hover:bg-danger/15">
            {busy && <Spinner className="size-3" />}
            Remove
          </button>
          <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="h-8 rounded-lg px-2.5 text-xs text-ink-muted hover:bg-sunken hover:text-ink">
            Keep
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Remove “${session.topic}” from ${formatRelativeDay(session.date, today)}`}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sunken hover:text-ink"
        >
          <Trash2 aria-hidden className="size-4" strokeWidth={1.85} />
        </button>
      )}
    </li>
  )
}

interface LearningRecordProps {
  learning: LearningSummary
  onLog: () => void
  onChanged: () => void
}

/**
 * Totals, recent activity and milestones, all computed from sessions the
 * learner logged. Roadmap progress is explained, not estimated.
 */
export function LearningRecord({ learning, onLog, onChanged }: LearningRecordProps) {
  const { totals, recentSessions, milestones, today } = learning
  const hasSessions = totals.sessions > 0

  return (
    <section aria-labelledby="record-title" className="card overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-6 md:px-7 md:pt-7">
        <h2 id="record-title" className="text-h3 font-semibold text-ink">
          Your learning record
        </h2>
        <p className="text-xs text-ink-muted">From the sessions you’ve logged</p>
      </div>

      <dl className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line">
        <Figure label="Time logged" value={formatMinutes(totals.minutes)} note="all time" />
        <Figure label="Sessions" value={String(totals.sessions)} note="completed" />
        <Figure label="Active days" value={String(totals.activeDays)} note="with study logged" />
      </dl>

      <div className="grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:divide-x md:divide-line">
        <div className="px-6 py-5 md:px-7">
          <h3 className="text-sm font-semibold text-ink">Recent activity</h3>
          {hasSessions ? (
            <ul className="mt-1 divide-y divide-line">
              {recentSessions.map((session) => (
                <SessionRow key={session.id} session={session} today={today} onRemoved={onChanged} />
              ))}
            </ul>
          ) : (
            <div className="mt-4 flex flex-col items-start gap-4">
              <IconTile icon={NotebookPen} tone="neutral" />
              <p className="text-sm leading-relaxed text-ink-muted">
                Nothing here yet. Each study session you log appears here, with the newest first. Course lessons
                and roadmap topics keep their own progress, so time is only counted when you log it.
              </p>
              <Button size="sm" onClick={onLog}>
                <Plus aria-hidden />
                Log your first session
              </Button>
            </div>
          )}
        </div>

        <div className="border-t border-line px-6 py-5 md:border-t-0 md:px-7">
          <h3 className="text-sm font-semibold text-ink">Milestones</h3>
          <ol className="mt-3 space-y-3">
            {milestones.map((milestone) => (
              <li key={milestone.id} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lavender/20 text-lavender-ink">
                  <Flag aria-hidden className="size-3.5" strokeWidth={2} />
                </span>
                <span>
                  <span className="block text-sm text-ink">{milestone.label}</span>
                  <span className="block text-xs text-ink-muted">{formatDayMonth(milestone.date)}</span>
                </span>
              </li>
            ))}
          </ol>
          {!hasSessions && (
            <p className="mt-4 text-xs leading-relaxed text-ink-muted">Your first logged hour becomes your next milestone.</p>
          )}
        </div>
      </div>

      <p className="border-t border-line bg-sunken/50 px-6 py-3.5 text-[0.8125rem] text-ink-muted md:px-7">
        Logged time is separate from roadmap progress, which comes only from the topics you mark complete.
      </p>
    </section>
  )
}
