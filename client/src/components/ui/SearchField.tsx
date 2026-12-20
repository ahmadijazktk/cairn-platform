import { Search, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { cn } from '@/lib/cn'

interface SearchFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}

/** A labelled search input with a clear button. The label is visually hidden. */
export function SearchField({ label, value, onChange, placeholder, className }: SearchFieldProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-[1.125rem] -translate-y-1/2 text-ink-muted"
        strokeWidth={2}
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="h-12 w-full rounded-full bg-surface pr-12 pl-11 text-[0.9375rem] text-ink shadow-soft ring-1 ring-line transition-shadow duration-150 outline-none placeholder:text-ink-muted/80 hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-sunken hover:text-ink"
        >
          <X aria-hidden className="size-4" strokeWidth={2} />
          <span className="sr-only">Clear search</span>
        </button>
      )}
    </div>
  )
}
