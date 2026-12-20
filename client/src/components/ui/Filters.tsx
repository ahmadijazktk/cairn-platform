import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

export interface FacetOption {
  value: string
  label: string
  note?: string
}

interface FacetListProps {
  legend: string
  options: FacetOption[]
  value: string
  /** Live result counts per option; options with no results stay visible but quiet. */
  counts?: Record<string, number>
  onChange: (value: string) => void
}

/** A vertical single-choice filter list with result counts. Choosing the selected option clears it. */
export function FacetList({ legend, options, value, counts, onChange }: FacetListProps) {
  return (
    <fieldset>
      <legend className="text-label font-medium text-ink-muted uppercase">{legend}</legend>
      <ul className="mt-3 space-y-0.5">
        {options.map((option) => {
          const selected = value === option.value
          const count = counts?.[option.value] ?? 0
          return (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(selected ? '' : option.value)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150',
                  selected ? 'bg-ink font-medium text-canvas' : 'text-ink hover:bg-sunken',
                  !selected && counts && count === 0 && 'text-ink-muted',
                )}
              >
                <span>
                  {option.label}
                  {option.note && (
                    <span className={cn('block text-xs', selected ? 'text-canvas/70' : 'text-ink-muted')}>{option.note}</span>
                  )}
                </span>
                {counts && (
                  <span className={cn('text-xs tabular-nums', selected ? 'text-canvas/70' : 'text-ink-muted')}>{count}</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}

interface FilterSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  /** Visually hide the label (it stays available to screen readers). */
  hideLabel?: boolean
  className?: string
}

/** A compact labelled select for long option lists (career paths, technologies, sort order). */
export function FilterSelect({ label, value, onChange, children, hideLabel, className }: FilterSelectProps) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className={cn('text-label font-medium text-ink-muted uppercase', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className={cn('relative', !hideLabel && 'mt-3')}>
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full cursor-pointer appearance-none rounded-lg bg-surface pr-9 pl-3 text-sm text-ink ring-1 ring-line outline-none hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-accent"
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted" />
      </div>
    </div>
  )
}

/** Previous / next paging with the current position. Hidden when everything fits on one page. */
export function Pagination({
  page,
  pageCount,
  onChange,
  className,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
  className?: string
}) {
  if (pageCount <= 1) return null
  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-between gap-4', className)}>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft aria-hidden />
        Previous
      </Button>
      <p className="text-sm text-ink-muted tabular-nums" aria-live="polite">
        Page {page} of {pageCount}
      </p>
      <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        Next
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  )
}
