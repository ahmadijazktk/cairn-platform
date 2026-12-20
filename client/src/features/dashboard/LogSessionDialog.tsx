import { type FormEvent, useState } from 'react'
import { ChipGroup } from '@/components/ui/Chips'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, SubmitButton, TextField } from '@/components/ui/Form'
import { addDays, localToday } from '@/lib/dates'
import { useFormAction } from '@/lib/useFormAction'
import { dashboardApi } from './dashboardApi'

const DURATIONS = ['15', '30', '45', '60', '90', 'other'] as const
type Duration = (typeof DURATIONS)[number]
const durationOptions = DURATIONS.map((value) => ({ value, label: value === 'other' ? 'Other' : `${value} min` }))

interface LogSessionDialogProps {
  open: boolean
  onClose: () => void
  onLogged: () => void
  /** Short topic ideas, e.g. the chosen path's technologies. */
  suggestions: string[]
}

/** Records a study session the learner did. Progress on the dashboard is built from these. */
export function LogSessionDialog({ open, onClose, onLogged, suggestions }: LogSessionDialogProps) {
  const today = localToday()
  const { pending, formError, fieldErrors, run, check, clearFieldError } = useFormAction()
  const [topic, setTopic] = useState('')
  const [date, setDate] = useState(today)
  const [duration, setDuration] = useState<Duration>('30')
  const [customMinutes, setCustomMinutes] = useState('')

  const reset = () => {
    setTopic('')
    setDate(localToday())
    setDuration('30')
    setCustomMinutes('')
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const minutes = duration === 'other' ? Number(customMinutes) : Number(duration)
    const errors: Record<string, string> = {}
    if (topic.trim().length < 2) errors.topic = 'Say what you worked on.'
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 720) errors.minutes = 'Enter between 5 and 720 minutes.'
    if (!date) errors.date = 'Choose a date.'
    if (!check(errors)) return

    const result = await run(() => dashboardApi.logSession({ date, minutes, topic: topic.trim() }))
    if (result) {
      reset()
      onLogged()
      onClose()
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Log a study session"
      description="Record something you actually did. Your dashboard progress is built only from these entries."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {formError && <FormAlert tone="error" title={formError} />}
        <div>
          <TextField
            label="What did you work on?"
            name="topic"
            value={topic}
            maxLength={80}
            placeholder="e.g. CSS grid layout, SQL joins"
            error={fieldErrors.topic}
            onChange={(event) => {
              setTopic(event.target.value)
              clearFieldError('topic')
            }}
          />
          {suggestions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {suggestions.slice(0, 6).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setTopic(suggestion)
                    clearFieldError('topic')
                  }}
                  className="rounded-full border border-dashed border-line-strong px-2.5 py-1 text-xs text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">How long?</legend>
          <ChipGroup label="Duration" options={durationOptions} value={duration} onChange={(value) => {
            setDuration(value)
            clearFieldError('minutes')
          }} />
          {duration === 'other' && (
            <TextField
              label="Minutes"
              name="minutes"
              type="number"
              inputMode="numeric"
              min={5}
              max={720}
              className="mt-4 max-w-[10rem]"
              value={customMinutes}
              onChange={(event) => {
                setCustomMinutes(event.target.value)
                clearFieldError('minutes')
              }}
            />
          )}
          {fieldErrors.minutes && <p className="mt-2 text-sm text-danger">{fieldErrors.minutes}</p>}
        </fieldset>

        <TextField
          label="Date"
          name="date"
          type="date"
          value={date}
          max={today}
          min={addDays(today, -60)}
          error={fieldErrors.date}
          hint="You can log sessions from the last 60 days."
          onChange={(event) => {
            setDate(event.target.value)
            clearFieldError('date')
          }}
        />

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="h-11 rounded-full px-5 text-[0.9375rem] text-ink-muted hover:text-ink">
            Cancel
          </button>
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save session
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  )
}
