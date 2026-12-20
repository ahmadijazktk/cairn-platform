import { cn } from '@/lib/cn'

export interface ChipOption<T extends string> {
  value: T
  label: string
  count?: number
}

interface ChipGroupProps<T extends string> {
  label: string
  options: Array<ChipOption<T>>
  value: T
  onChange: (value: T) => void
  className?: string
}

function chipClass(selected: boolean) {
  return cn(
    'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150',
    selected ? 'bg-ink text-canvas shadow-button' : 'bg-surface text-ink ring-1 ring-line hover:ring-line-strong',
  )
}

/** A single-choice row of toggle chips. Each chip exposes its state with aria-pressed. */
export function ChipGroup<T extends string>({ label, options, value, onChange, className }: ChipGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={chipClass(selected)}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cn('text-xs tabular-nums', selected ? 'text-canvas/70' : 'text-ink-muted')}>
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

interface MultiChipGroupProps<T extends string> {
  label: string
  options: Array<ChipOption<T>>
  values: T[]
  onChange: (values: T[]) => void
  className?: string
}

/** A multiple-choice row of toggle chips, in the same style as ChipGroup. */
export function MultiChipGroup<T extends string>({ label, options, values, onChange, className }: MultiChipGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => {
        const selected = values.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected ? values.filter((v) => v !== option.value) : [...values, option.value])}
            className={chipClass(selected)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
