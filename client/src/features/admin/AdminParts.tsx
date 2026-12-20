import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field, FormAlert, controlClass } from '@/components/ui/Form'
import { PageShell } from '@/features/dashboard/PageShell'
import { addDays, localToday } from '@/lib/dates'
import { cn } from '@/lib/cn'
import type { Range } from './adminApi'

/** The frame of every staff page: a title, a short explanation and optional actions. */
export function AdminPage({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-[48rem]">
          <p className="text-label font-medium tracking-wide text-ink-muted uppercase">Staff</p>
          <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{title}</h1>
          {description && <div className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="mt-8">{children}</div>
    </PageShell>
  )
}

const pillTones: Record<string, string> = {
  published: 'bg-success/12 text-ink ring-success/30',
  active: 'bg-success/12 text-ink ring-success/30',
  draft: 'bg-sunken text-ink-muted ring-line',
  archived: 'bg-sunken text-ink-muted ring-line line-through decoration-ink-muted/50',
  suspended: 'bg-danger/10 text-ink ring-danger/30',
  admin: 'bg-[#142641] text-white ring-[#142641]',
  moderator: 'bg-lavender/25 text-ink ring-lavender/50',
  learner: 'bg-sunken text-ink-muted ring-line',
  seed: 'bg-sunken text-ink-muted ring-line',
}

/** A small label for a status, role or ownership value. */
export function Pill({ value, label }: { value: string; label?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap capitalize ring-1', pillTones[value] ?? 'bg-sunken text-ink-muted ring-line')}>
      {label ?? value}
    </span>
  )
}

/** "Edited here" vs "From the content files", for content that can be authored either way. */
export function OwnerPill({ managedBy }: { managedBy: 'seed' | 'admin' }) {
  return managedBy === 'admin' ? <Pill value="moderator" label="Edited in admin" /> : <Pill value="seed" label="From content files" />
}

const presets = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
]

/** Start and end dates (inclusive), with quick presets. */
export function RangePicker({ value, onChange }: { value: Range; onChange: (range: Range) => void }) {
  const today = localToday()
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div role="group" aria-label="Quick ranges" className="flex flex-wrap gap-1.5">
        {presets.map((p) => {
          const from = addDays(today, -(p.days - 1))
          const active = value.to === today && value.from === from
          return (
            <button
              key={p.days}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ from, to: today })}
              className={cn('h-9 rounded-full px-3.5 text-sm ring-1 transition-colors', active ? 'bg-ink text-canvas ring-ink' : 'bg-surface text-ink-muted ring-line hover:text-ink')}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-muted">
        From
        <input type="date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} className={cn(controlClass, 'h-9 w-auto px-3 text-sm')} />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink-muted">
        To
        <input type="date" value={value.to} min={value.from} max={today} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} className={cn(controlClass, 'h-9 w-auto px-3 text-sm')} />
      </label>
    </div>
  )
}

export function StatTile({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-[1.625rem] leading-tight font-semibold tracking-[-0.02em] text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-[0.8125rem] leading-snug text-ink-muted">{detail}</p>}
    </div>
  )
}

/** Wide tables scroll sideways on small screens instead of squeezing their columns. */
export function TableWrap({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="card overflow-x-auto focus-visible:outline-2 focus-visible:outline-accent">
      <table className="w-full min-w-[40rem] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:px-4 [&_th]:py-3 [&_th]:font-medium [&_th]:text-ink-muted [&_thead]:border-b [&_thead]:border-line [&_tbody_tr]:border-b [&_tbody_tr]:border-line [&_tbody_tr:last-child]:border-0">
        {children}
      </table>
    </div>
  )
}

/** One item per line, for lists of short texts. Empty lines are dropped when saving (see `cleanLines`). */
export function LinesField({ label, value, onChange, hint, error, rows = 4, optional }: { label: string; value: string[]; onChange: (lines: string[]) => void; hint?: ReactNode; error?: string; rows?: number; optional?: boolean }) {
  return (
    <Field label={label} hint={hint ?? 'One per line.'} error={error} optional={optional}>
      {(ids) => <textarea {...ids} rows={rows} value={value.join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} className={cn(controlClass, 'resize-y px-4 py-3 leading-relaxed')} />}
    </Field>
  )
}

/** A compact text input for dense editors. */
export function MiniField({ label, value, onChange, type = 'text', className, placeholder, error }: { label: string; value: string | number; onChange: (value: string) => void; type?: 'text' | 'number' | 'url'; className?: string; placeholder?: string; error?: string }) {
  return (
    <Field label={label} error={error} className={className}>
      {(ids) => <input {...ids} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn(controlClass, 'h-10 px-3 text-sm')} />}
    </Field>
  )
}

export function MiniArea({ label, value, onChange, rows = 3, className }: { label: string; value: string; onChange: (value: string) => void; rows?: number; className?: string }) {
  return (
    <Field label={label} className={className}>
      {(ids) => <textarea {...ids} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={cn(controlClass, 'resize-y px-3 py-2 text-sm leading-relaxed')} />}
    </Field>
  )
}

interface ListEditorProps<T> {
  items: T[]
  onChange: (items: T[]) => void
  /** What one item is called, for button labels ("Add stage"). */
  noun: string
  title: (item: T, index: number) => string
  create: () => T
  render: (item: T, update: (next: T) => void, index: number) => ReactNode
  /** Starts every item collapsed except new ones. */
  collapsible?: boolean
  min?: number
}

/** An ordered list of structured items that can be added, removed and moved. */
export function ListEditor<T>({ items, onChange, noun, title, create, render, collapsible = true, min = 0 }: ListEditorProps<T>) {
  const [open, setOpen] = useState<Set<number>>(() => new Set(collapsible ? [] : items.map((_, i) => i)))
  const move = (from: number, to: number) => {
    const next = [...items]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item as T)
    onChange(next)
    setOpen((s) => {
      const n = new Set<number>()
      for (const i of s) n.add(i === from ? to : i === to ? from : i)
      return n
    })
  }
  return (
    <div>
      <ol className="space-y-2">
        {items.map((item, index) => {
          const isOpen = !collapsible || open.has(index)
          return (
            <li key={index} className="rounded-xl bg-surface ring-1 ring-line">
              <div className="flex items-center gap-2 px-3 py-2">
                <span className="w-6 shrink-0 text-right text-xs text-ink-muted tabular-nums">{index + 1}.</span>
                {collapsible ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen((s) => (s.has(index) ? new Set([...s].filter((i) => i !== index)) : new Set([...s, index])))}
                    className="min-w-0 flex-1 truncate py-1 text-left text-sm font-medium text-ink hover:underline"
                  >
                    {title(item, index) || `Untitled ${noun}`}
                  </button>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{title(item, index) || `Untitled ${noun}`}</span>
                )}
                <div className="flex shrink-0 gap-0.5">
                  <IconButton label={`Move ${noun} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                    <ArrowUp aria-hidden className="size-4" />
                  </IconButton>
                  <IconButton label={`Move ${noun} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
                    <ArrowDown aria-hidden className="size-4" />
                  </IconButton>
                  <IconButton label={`Remove ${noun} ${index + 1}`} disabled={items.length <= min} onClick={() => onChange(items.filter((_, i) => i !== index))}>
                    <Trash2 aria-hidden className="size-4" />
                  </IconButton>
                </div>
              </div>
              {isOpen && <div className="border-t border-line px-4 py-4">{render(item, (next) => onChange(items.map((it, i) => (i === index ? next : it))), index)}</div>}
            </li>
          )
        })}
      </ol>
      <Button
        size="sm"
        variant="secondary"
        className="mt-3"
        onClick={() => {
          onChange([...items, create()])
          setOpen((s) => new Set([...s, items.length]))
        }}
      >
        <Plus aria-hidden />
        Add {noun}
      </Button>
    </div>
  )
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="flex size-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent">
      {children}
    </button>
  )
}

/** Asks before a destructive or wide-reaching action. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
  pending,
  error,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void
  pending?: boolean
  error?: string | null
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="space-y-4 text-[0.9375rem] leading-relaxed text-ink-muted">{children}</div>
      {error && (
        <FormAlert tone="error" className="mt-4">
          {error}
        </FormAlert>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button aria-disabled={pending || undefined} onClick={onConfirm}>
          {pending ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}

/** A heading for a block of fields in a long editor. */
export function EditorSection({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          {description && <div className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</div>}
        </div>
        {actions}
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

