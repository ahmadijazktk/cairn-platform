import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/Form'
import { type StartingLevel, startingLevels, type WeeklyPace, weeklyPaces } from '@/features/careers/taxonomy'
import type { RoadmapProgress } from '@/features/careers/types'
import { cn } from '@/lib/cn'
import { levelGuidance } from './roadmapView'

interface RoadmapPreferencesProps {
  preferences: RoadmapProgress['preferences']
  saving: boolean
  onSave: (preferences: { startingLevel: StartingLevel | null; weeklyPace: WeeklyPace | null }) => Promise<boolean>
}

/**
 * Where the learner is starting from and how much time they have. These shape
 * how the roadmap is presented and the time estimate; they never mark topics
 * complete on the learner's behalf.
 */
export function RoadmapPreferences({ preferences, saving, onSave }: RoadmapPreferencesProps) {
  const unset = preferences.startingLevel === null
  const [editing, setEditing] = useState(false)
  const [level, setLevel] = useState<StartingLevel | null>(preferences.startingLevel)
  const [pace, setPace] = useState<WeeklyPace | ''>(preferences.weeklyPace ?? '')

  const startEditing = () => {
    setLevel(preferences.startingLevel)
    setPace(preferences.weeklyPace ?? '')
    setEditing(true)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (await onSave({ startingLevel: level, weeklyPace: pace || null })) setEditing(false)
  }

  if (!unset && !editing) {
    const levelLabel = startingLevels.find((item) => item.value === preferences.startingLevel)?.label
    const paceLabel = weeklyPaces.find((item) => item.value === preferences.weeklyPace)?.label
    const guidance = levelGuidance[preferences.startingLevel as StartingLevel]
    return (
      <section aria-labelledby="preferences-title" className="flex flex-col gap-4 border-y border-line py-5 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[46rem]">
          <h2 id="preferences-title" className="text-sm font-semibold text-ink">
            {guidance.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">{guidance.body}</p>
          <p className="mt-2 text-[0.8125rem] text-ink-muted">
            Starting level: <span className="font-medium text-ink">{levelLabel}</span>
            <span aria-hidden> · </span>
            Pace: <span className="font-medium text-ink">{paceLabel ?? 'not set'}</span>
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={startEditing} className="self-start">
          Change
        </Button>
      </section>
    )
  }

  return (
    <section aria-labelledby="preferences-title" className="rounded-3xl bg-sunken/70 p-5 md:p-7">
      <h2 id="preferences-title" className="text-h3 font-semibold text-ink">
        {unset ? 'Where are you starting from?' : 'Your starting point'}
      </h2>
      <p className="mt-1.5 max-w-[42rem] text-sm leading-relaxed text-ink-muted">
        This changes how the roadmap is laid out for you. It never marks topics as done; you choose what you already
        know.
      </p>
      <form onSubmit={onSubmit} className="mt-5">
        <fieldset>
          <legend className="sr-only">Starting level</legend>
          <div className="grid gap-2 md:grid-cols-3">
            {startingLevels.map((option) => (
              <label
                key={option.value}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-xl bg-surface p-4 ring-1 transition-shadow',
                  level === option.value ? 'ring-2 ring-ink' : 'ring-line hover:ring-line-strong',
                )}
              >
                <input
                  type="radio"
                  name="starting-level"
                  value={option.value}
                  checked={level === option.value}
                  onChange={() => setLevel(option.value)}
                  className="mt-1 size-4 accent-ink"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SelectField
            label="Time you can give each week"
            optional
            value={pace}
            onChange={(event) => setPace(event.target.value as WeeklyPace | '')}
            className="sm:w-72"
          >
            <option value="">Not sure yet</option>
            {weeklyPaces.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
          <div className="flex gap-3">
            {!unset && (
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
            <Button type="submit" aria-disabled={saving || !level || undefined} disabled={!level}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </form>
    </section>
  )
}
