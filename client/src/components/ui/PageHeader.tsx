import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Badge, Container } from './Layout'

interface PageHeaderProps {
  badge?: string
  badgeIcon?: LucideIcon
  title: ReactNode
  description?: ReactNode
  /** Rendered above the badge, e.g. breadcrumbs. */
  eyebrow?: ReactNode
  /** Rendered below the description, e.g. actions or a search field. */
  children?: ReactNode
  align?: 'center' | 'start'
  className?: string
}

/** The opening block of an inner page: badge, page title (h1) and lede. */
export function PageHeader({
  badge,
  badgeIcon,
  title,
  description,
  eyebrow,
  children,
  align = 'start',
  className,
}: PageHeaderProps) {
  const centered = align === 'center'
  return (
    <header className={cn('pt-12 pb-12 md:pt-20 md:pb-16', className)}>
      <Container className={cn('flex flex-col', centered ? 'items-center text-center' : 'items-start')}>
        {eyebrow}
        {badge && (
          <Badge icon={badgeIcon} className={cn(Boolean(eyebrow) && 'mt-8')}>
            {badge}
          </Badge>
        )}
        <h1
          className={cn(
            'mt-6 text-display font-semibold text-balance text-ink',
            centered ? 'max-w-[18ch]' : 'max-w-[20ch]',
          )}
        >
          {title}
        </h1>
        {description && (
          <p className={cn('mt-5 max-w-[40rem] text-lede text-pretty text-ink-muted')}>{description}</p>
        )}
        {children}
      </Container>
    </header>
  )
}
