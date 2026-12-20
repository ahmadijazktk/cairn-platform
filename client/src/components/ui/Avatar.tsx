import { assetUrl } from '@/lib/api'
import { cn } from '@/lib/cn'

const sizes = {
  sm: 'size-8 rounded-full text-xs',
  md: 'size-11 rounded-xl text-sm',
  lg: 'size-24 rounded-[1.75rem] text-[1.75rem]',
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase() || '?'
}

/** A profile picture, or the person's initials on lavender when there is none. */
export function Avatar({
  name,
  url,
  size = 'md',
  className,
}: {
  name: string
  url: string | null
  size?: keyof typeof sizes
  className?: string
}) {
  if (url) {
    return (
      <img
        src={assetUrl(url)}
        alt=""
        className={cn('shrink-0 bg-sunken object-cover ring-1 ring-line', sizes[size], className)}
      />
    )
  }

  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center bg-lavender/25 font-semibold tracking-tight text-lavender-ink select-none',
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
