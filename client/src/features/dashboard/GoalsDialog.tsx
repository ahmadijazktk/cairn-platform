import { type FormEvent, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, SelectField, SubmitButton } from '@/components/ui/Form'
import { formatMinutes } from '@/lib/dates'
import { useFormAction } from '@/lib/useFormAction'
import { dashboardApi, type LearningGoals } from './dashboardApi'

const DAILY = [10, 15, 20, 30, 45, 60, 90, 120]
const WEEKLY = [60, 90, 120, 180, 240, 300, 420, 600, 900]

interface GoalsDialogProps {
  open: boolean
  onClose: () => void
  onSaved: () => void
  goals: LearningGoals
}

export function GoalsDialog({ open, onClose, onSaved, goals }: GoalsDialogProps) {
  const { pending, formError, fieldErrors, run, check } = useFormAction()
  const [daily, setDaily] = useState(goals.dailyMinutes ? String(goals.dailyMinutes) : '')
  const [weekly, setWeekly] = useState(goals.weeklyMinutes ? String(goals.weeklyMinutes) : '')

  // Keep any value already saved selectable, even if it isn't a preset.
  const dailyOptions = [...new Set([...DAILY, ...(goals.dailyMinutes ? [goals.dailyMinutes] : [])])].sort((a, b) => a - b)
  const weeklyOptions = [...new Set([...WEEKLY, ...(goals.weeklyMinutes ? [goals.weeklyMinutes] : [])])].sort((a, b) => a - b)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const next: LearningGoals = {
      dailyMinutes: daily ? Number(daily) : null,
      weeklyMinutes: weekly ? Number(weekly) : null,
    }
    const tooSmall = next.dailyMinutes && next.weeklyMinutes && next.weeklyMinutes < next.dailyMinutes
    if (!check(tooSmall ? { weeklyMinutes: 'The weekly goal should be at least as long as the daily goal.' } : {})) return

    const result = await run(() => dashboardApi.saveGoals(next))
    if (result) {
      onSaved()
      onClose()
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Your learning goals"
      description="Pick targets you can keep on an ordinary week. You can change them any time, or switch one off."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}
        <SelectField label="Daily goal" name="dailyMinutes" value={daily} error={fieldErrors.dailyMinutes} onChange={(e) => setDaily(e.target.value)}>
          <option value="">No daily goal</option>
          {dailyOptions.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatMinutes(minutes)} a day
            </option>
          ))}
        </SelectField>
        <SelectField label="Weekly goal" name="weeklyMinutes" value={weekly} error={fieldErrors.weeklyMinutes} onChange={(e) => setWeekly(e.target.value)}>
          <option value="">No weekly goal</option>
          {weeklyOptions.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatMinutes(minutes)} a week
            </option>
          ))}
        </SelectField>
        <div className="flex justify-end gap-2 pt-1">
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
