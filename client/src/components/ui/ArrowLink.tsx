import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'

interface ArrowLinkProps {
  to: string
  children: ReactNode
  className?: string
}

/** Inline text link with a directional arrow, used for secondary actions. */
export function ArrowLink({ to, children, className }: ArrowLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        'group inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-ink transition-colors duration-150 hover:text-accent-ink',
        className,
      )}
    >
      {children}
      <ArrowRight
        aria-hidden
        className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        strokeWidth={2}
      />
    </Link>
  )
}
