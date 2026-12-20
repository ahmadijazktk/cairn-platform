import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { type Difficulty, difficultyLabels } from '@/features/careers/taxonomy'
import { cn } from '@/lib/cn'
import { IconTile } from './Layout'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children: ReactNode
  action?: ReactNode
  className?: string
}

/** Shown when a search or filter returns nothing; always offers a way out. */
export function EmptyState({ icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn('card flex flex-col items-center px-6 py-14 text-center', className)}>
      <IconTile icon={icon} tone="neutral" size="lg" />
      <h3 className="mt-5 text-h3 font-semibold text-ink">{title}</h3>
      <div className="mt-2 max-w-[30rem] text-[0.9375rem] leading-relaxed text-pretty text-ink-muted">{children}</div>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

const barHeights = ['h-1.5', 'h-2.5', 'h-3.5']

/** Three rising bars, like a signal meter, plus the written difficulty label. */
export function DifficultyMeter({
  level,
  showLabel = true,
  className,
}: {
  level: Difficulty
  showLabel?: boolean
  className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span aria-hidden className="flex items-end gap-[3px]">
        {barHeights.map((height, i) => (
          <span
            key={height}
            className={cn('w-[5px] rounded-[2px]', height, i < level ? 'bg-ink' : 'bg-line-strong')}
          />
        ))}
      </span>
      <span className={cn(!showLabel && 'sr-only')}>{difficultyLabels[level]}</span>
    </span>
  )
}

export interface Crumb {
  label: string
  to?: string
}

/** Breadcrumb trail; the last item is the current page. */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={item.label} className="flex items-center gap-1.5">
              {item.to && !last ? (
                <Link to={item.to} className="rounded-sm transition-colors hover:text-ink">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={cn(last && 'font-medium text-ink')}>
                  {item.label}
                </span>
              )}
              {!last && <ChevronRight aria-hidden className="size-3.5 text-ink-muted/70" strokeWidth={2} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
