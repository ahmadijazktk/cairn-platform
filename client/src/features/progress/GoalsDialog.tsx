import { type FormEvent, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, SelectField, SubmitButton } from '@/components/ui/Form'
import { formatMinutes } from '@/lib/dates'
import { useFormAction } from '@/lib/useFormAction'
import { progressApi } from './progressApi'
import type { Goals, GoalsInput } from './types'

const DAILY = [10, 15, 20, 30, 45, 60, 90, 120]
const WEEKLY = [60, 90, 120, 180, 240, 300, 420, 600, 900]
const COUNTS = [1, 2, 3, 4, 5, 6, 8, 10]

const withSaved = (presets: number[], saved: number | null) => [...new Set([...presets, ...(saved ? [saved] : [])])].sort((a, b) => a - b)
const str = (n: number | null) => (n ? String(n) : '')
const num = (s: string) => (s ? Number(s) : null)

interface GoalsDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (goals: Goals) => void
  goals: Goals
}

/**
 * Goals the learner sets for themselves: time (from logged sessions), learning
 * days, and weekly counts of things they complete in CAIRN. Every target is
 * optional, and goals can be paused without losing them.
 */
export function GoalsDialog({ open, onClose, onSaved, goals }: GoalsDialogProps) {
  const { pending, formError, fieldErrors, run, check } = useFormAction()
  const [form, setForm] = useState({
    dailyMinutes: str(goals.dailyMinutes),
    weeklyMinutes: str(goals.weeklyMinutes),
    daysPerWeek: str(goals.daysPerWeek),
    topics: str(goals.weekly.topics),
    lessons: str(goals.weekly.lessons),
    quizzes: str(goals.weekly.quizzes),
    milestones: str(goals.weekly.milestones),
    paused: goals.paused,
  })
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: event.target.value }))

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const next: GoalsInput = {
      dailyMinutes: num(form.dailyMinutes),
      weeklyMinutes: num(form.weeklyMinutes),
      daysPerWeek: num(form.daysPerWeek),
      weekly: { topics: num(form.topics), lessons: num(form.lessons), quizzes: num(form.quizzes), milestones: num(form.milestones) },
      paused: form.paused,
    }
    const tooSmall = next.dailyMinutes && next.weeklyMinutes && next.weeklyMinutes < next.dailyMinutes
    if (!check(tooSmall ? { weeklyMinutes: 'The weekly time should be at least as long as the daily time.' } : {})) return
    const result = await run(() => progressApi.saveGoals(next))
    if (result) {
      onSaved(result.goals)
      onClose()
    }
  }

  const countSelect = (key: 'topics' | 'lessons' | 'quizzes' | 'milestones', label: string, unit: string) => (
    <SelectField label={label} name={key} value={form[key]} error={fieldErrors[`weekly.${key}`] ?? fieldErrors[key]} onChange={set(key)}>
      <option value="">No target</option>
      {withSaved(COUNTS, num(form[key])).map((n) => (
        <option key={n} value={n}>
          {n} {n === 1 ? unit : `${unit}s`} a week
        </option>
      ))}
    </SelectField>
  )

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Your learning goals"
      description="Pick targets you could keep on an ordinary week. Every one is optional. Time comes from sessions you log; the counts come from what you complete in CAIRN."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-6">
        {formError && <FormAlert tone="error" title={formError} />}

        <fieldset>
          <legend className="text-sm font-semibold text-ink">Time and rhythm</legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <SelectField label="Daily study time" name="dailyMinutes" value={form.dailyMinutes} error={fieldErrors.dailyMinutes} onChange={set('dailyMinutes')}>
              <option value="">No daily goal</option>
              {withSaved(DAILY, num(form.dailyMinutes)).map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)} a day
                </option>
              ))}
            </SelectField>
            <SelectField label="Learning days" name="daysPerWeek" value={form.daysPerWeek} error={fieldErrors.daysPerWeek} onChange={set('daysPerWeek')}>
              <option value="">No target</option>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? 'day' : 'days'} a week
                </option>
              ))}
            </SelectField>
            <SelectField label="Weekly study time" name="weeklyMinutes" value={form.weeklyMinutes} error={fieldErrors.weeklyMinutes} onChange={set('weeklyMinutes')}>
              <option value="">No weekly goal</option>
              {withSaved(WEEKLY, num(form.weeklyMinutes)).map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)} a week
                </option>
              ))}
            </SelectField>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-ink">What you complete each week</legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {countSelect('topics', 'Roadmap topics', 'topic')}
            {countSelect('lessons', 'Course lessons', 'lesson')}
            {countSelect('quizzes', 'Quizzes', 'quiz')}
            {countSelect('milestones', 'Project milestones', 'milestone')}
          </div>
        </fieldset>

        <label className="flex items-start gap-3 rounded-xl bg-sunken/60 px-4 py-3">
          <input
            type="checkbox"
            name="paused"
            checked={form.paused}
            onChange={(e) => setForm((f) => ({ ...f, paused: e.target.checked }))}
            className="mt-1 size-4 accent-[#142641]"
          />
          <span>
            <span className="block text-sm font-medium text-ink">Pause my goals</span>
            <span className="block text-[0.8125rem] text-ink-muted">Keeps your targets but stops tracking them and stops reminders, for a busy week or a break.</span>
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-11 rounded-full px-5 text-[0.9375rem] text-ink-muted hover:text-ink">
            Cancel
          </button>
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save goals
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  )
}
