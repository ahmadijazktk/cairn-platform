import type { LucideIcon } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** The single page container: shared max-width and horizontal margins. */
export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('container-page', className)} {...props} />
}

/** Page section with the standard vertical rhythm. */
export function Section({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn('py-20 md:py-28', className)} {...props} />
}

interface BadgeProps {
  icon?: LucideIcon
  children: ReactNode
  className?: string
}

/** Small pill label used above section headings. */
export function Badge({ icon: Icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full bg-surface py-1.5 pr-3.5 pl-2 text-[0.8125rem] font-medium text-ink shadow-soft ring-1 ring-line',
        !Icon && 'pl-3.5',
        className,
      )}
    >
      {Icon && (
        <span className="flex size-5 items-center justify-center rounded-full bg-accent/12 text-accent-ink">
          <Icon aria-hidden className="size-3" strokeWidth={2.25} />
        </span>
      )}
      {children}
    </span>
  )
}

type TileTone = 'accent' | 'lavender' | 'ink' | 'neutral'

const tileTones: Record<TileTone, string> = {
  accent: 'bg-accent/12 text-accent-ink',
  lavender: 'bg-lavender/18 text-lavender-ink',
  ink: 'bg-ink text-canvas',
  neutral: 'bg-sunken text-ink',
}

interface IconTileProps {
  icon: LucideIcon
  tone?: TileTone
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const tileSizes = {
  sm: 'size-8 rounded-lg [&_svg]:size-4',
  md: 'size-11 rounded-xl [&_svg]:size-5',
  lg: 'size-14 rounded-2xl [&_svg]:size-6',
}

/** A rounded square holding an icon; the consistent icon treatment across the site. */
export function IconTile({ icon: Icon, tone = 'accent', size = 'md', className }: IconTileProps) {
  return (
    <span className={cn('flex shrink-0 items-center justify-center', tileSizes[size], tileTones[tone], className)}>
      <Icon aria-hidden strokeWidth={1.85} />
    </span>
  )
}

interface SectionHeaderProps {
  id: string
  badge: string
  badgeIcon: LucideIcon
  title: ReactNode
  description?: ReactNode
  align?: 'center' | 'start'
  className?: string
}

export function SectionHeader({
  id,
  badge,
  badgeIcon,
  title,
  description,
  align = 'center',
  className,
}: SectionHeaderProps) {
  const centered = align === 'center'
  return (
    <div className={cn('flex flex-col', centered ? 'items-center text-center' : 'items-start', className)}>
      <Badge icon={badgeIcon}>{badge}</Badge>
      <h2 id={id} className={cn('mt-5 text-h2 font-semibold text-balance text-ink', centered && 'max-w-[22ch]')}>
        {title}
      </h2>
      {description && (
        <p className={cn('mt-4 max-w-[38rem] text-lede text-pretty text-ink-muted')}>{description}</p>
      )}
    </div>
  )
}

/** Thin labelled progress bar used in previews. */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-sunken', className)}>
      <div className="h-full rounded-full bg-ink" style={{ width: `${value}%` }} />
    </div>
  )
}
