import { useId } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { MARK_PATHS } from './markPaths'

interface CairnMarkProps {
  className?: string
  /** "ink" for light backgrounds; "inverse" for navy backgrounds (app icon). */
  tone?: 'ink' | 'inverse'
}

export function CairnMark({ className, tone = 'ink' }: CairnMarkProps) {
  const maskId = useId()

  return (
    <svg viewBox="0 0 66 50" aria-hidden className={cn('h-6 w-auto', className)}>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="66" height="50">
          <rect width="66" height="50" fill="#fff" />
          <path d={MARK_PATHS.road} fill="#000" />
        </mask>
      </defs>
      <path
        d={MARK_PATHS.mountain}
        mask={`url(#${maskId})`}
        className={tone === 'inverse' ? 'fill-white' : 'fill-ink'}
      />
      <path d={MARK_PATHS.stone} className="fill-lavender" />
    </svg>
  )
}

/** The app-icon form: the mark on a navy rounded square. */
export function CairnAppIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-flex items-center justify-center rounded-[28%] bg-[#142641]', className)}
    >
      <CairnMark tone="inverse" className="h-[52%]" />
    </span>
  )
}

export function Logo({ className, to = '/', label = 'CAIRN home' }: { className?: string; to?: string; label?: string }) {
  return (
    <Link to={to} aria-label={label} className={cn('inline-flex items-center gap-2 rounded-md text-ink', className)}>
      <CairnMark className="h-[1.375rem]" />
      <span className="text-[1.3125rem] leading-none font-semibold tracking-[-0.045em]">cairn</span>
    </Link>
  )
}
