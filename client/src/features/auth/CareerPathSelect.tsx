import type { ReactNode, SelectHTMLAttributes } from 'react'
import { SelectField } from '@/components/ui/Form'
import { useCareers } from '@/features/careers/careersApi'
import { fields } from '@/features/careers/taxonomy'

interface CareerPathSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'children'> {
  label?: string
  hint?: ReactNode
  error?: string
}

/** Every career path from the catalogue, grouped by field, with "not decided" as the empty choice. */
export function CareerPathSelect({ label = 'Career path', hint, error, value, ...props }: CareerPathSelectProps) {
  const careers = useCareers()
  const list = careers.data ?? []
  // Keep a saved choice selectable while the list is still loading.
  const pendingValue = typeof value === 'string' && value && !list.some((career) => career.slug === value) ? value : null
  const loadHint =
    careers.status === 'error' ? 'We couldn’t load the career paths. Refresh the page to try again.' : hint

  return (
    <SelectField
      label={label}
      hint={loadHint}
      error={error}
      optional
      value={value}
      disabled={careers.status === 'loading' || props.disabled}
      {...props}
    >
      <option value="">{careers.status === 'loading' ? 'Loading career paths…' : 'I haven’t decided yet'}</option>
      {pendingValue && <option value={pendingValue}>{pendingValue}</option>}
      {fields.map((field) => {
        const inField = list.filter((career) => career.field === field.id)
        if (inField.length === 0) return null
        return (
          <optgroup key={field.id} label={field.name}>
            {inField.map((career) => (
              <option key={career.slug} value={career.slug}>
                {career.title}
              </option>
            ))}
          </optgroup>
        )
      })}
    </SelectField>
  )
}
