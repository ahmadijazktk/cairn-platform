import { Plus, X } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { controlClass, Field } from '@/components/ui/Form'
import { PROFILE_LIMITS } from '@/features/auth/profileOptions'

interface SkillsInputProps {
  values: string[]
  onChange: (values: string[]) => void
  suggestions: string[]
  suggestionSource?: string
  error?: string
}

/** Type a skill and press Enter (or comma) to add it. Suggestions come from the chosen career path. */
export function SkillsInput({ values, onChange, suggestions, suggestionSource, error }: SkillsInputProps) {
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const full = values.length >= PROFILE_LIMITS.skills
  const has = (skill: string) => values.some((value) => value.toLowerCase() === skill.toLowerCase())

  const add = (raw: string) => {
    const skill = raw.trim().replace(/\s+/g, ' ')
    if (!skill) return
    if (skill.length > PROFILE_LIMITS.skillLength) return setMessage('Keep each skill under 40 characters.')
    if (has(skill)) return setMessage(`“${skill}” is already on your list.`)
    if (full) return setMessage(`You can list up to ${PROFILE_LIMITS.skills} skills.`)
    onChange([...values, skill])
    setDraft('')
    setMessage(null)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      add(draft)
    } else if (event.key === 'Backspace' && !draft && values.length) {
      onChange(values.slice(0, -1))
    }
  }

  const openSuggestions = suggestions.filter((skill) => !has(skill)).slice(0, 10)

  return (
    <div>
      <Field
        label="Add a skill"
        error={error ?? message ?? undefined}
        hint={`Press Enter to add. ${values.length} of ${PROFILE_LIMITS.skills} used.`}
      >
        {(ids) => (
          <div className="flex gap-2">
            <input
              {...ids}
              name="skills"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                setMessage(null)
              }}
              onKeyDown={onKeyDown}
              placeholder="e.g. Python, Figma, SQL"
              autoComplete="off"
              maxLength={PROFILE_LIMITS.skillLength + 5}
              className={`${controlClass} h-12 px-4`}
            />
            <Button variant="secondary" className="h-12" onClick={() => add(draft)} disabled={!draft.trim()}>
              <Plus aria-hidden />
              Add
            </Button>
          </div>
        )}
      </Field>

      {values.length > 0 && (
        <ul aria-label="Your skills" className="mt-4 flex flex-wrap gap-2">
          {values.map((skill) => (
            <li key={skill} className="inline-flex items-center gap-1 rounded-lg bg-sunken py-1 pr-1 pl-2.5 text-sm font-medium text-ink">
              {skill}
              <button
                type="button"
                onClick={() => onChange(values.filter((value) => value !== skill))}
                className="flex size-6 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-line hover:text-ink"
                aria-label={`Remove ${skill}`}
              >
                <X aria-hidden className="size-3.5" strokeWidth={2.25} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {openSuggestions.length > 0 && !full && (
        <div className="mt-5">
          <p className="text-[0.8125rem] text-ink-muted">
            Common in {suggestionSource ?? 'tech'}. Select to add:
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {openSuggestions.map((skill) => (
              <li key={skill}>
                <button
                  type="button"
                  onClick={() => add(skill)}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-[0.8125rem] text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
                >
                  <Plus aria-hidden className="size-3" strokeWidth={2.25} />
                  {skill}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
