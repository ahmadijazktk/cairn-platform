import { Info, Megaphone, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePlatformInfo } from './platformApi'

const DISMISSED_KEY = 'cairn:dismissed-announcement'

const toneClass = {
  info: 'border-lavender/40 bg-lavender/12 text-ink',
  success: 'border-success/30 bg-success/10 text-ink',
  warning: 'border-[#C98A1B]/35 bg-[#C98A1B]/10 text-ink',
} as const

function readDismissed() {
  try {
    return sessionStorage.getItem(DISMISSED_KEY)
  } catch {
    return null
  }
}

/**
 * Site-wide notices set by an admin: a maintenance notice (always shown while
 * active) and an announcement that can be hidden for the rest of the visit.
 */
export function PlatformNotices({ className }: { className?: string }) {
  const info = usePlatformInfo()
  const [dismissed, setDismissed] = useState(readDismissed)
  if (!info) return null
  const a = info.announcement
  const showAnnouncement = a && dismissed !== a.message
  if (!info.maintenance && !showAnnouncement) return null

  function dismiss(message: string) {
    setDismissed(message)
    try {
      sessionStorage.setItem(DISMISSED_KEY, message)
    } catch {
      /* Private mode: it just comes back on the next page load. */
    }
  }

  const external = a?.linkUrl?.startsWith('https://')
  return (
    <div className={cn('space-y-2', className)}>
      {info.maintenance && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-[#C98A1B]/35 bg-[#C98A1B]/10 px-4 py-3 text-sm text-ink">
          <Wrench aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-semibold">Planned maintenance: </span>
            {info.maintenance.message}
          </p>
        </div>
      )}
      {a && showAnnouncement && (
        <div role="status" className={cn('flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm', toneClass[a.tone])}>
          {a.tone === 'info' ? <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> : <Megaphone aria-hidden className="mt-0.5 size-4 shrink-0" />}
          <p className="flex-1">
            {a.message}
            {a.linkUrl && (
              <>
                {' '}
                {external ? (
                  <a href={a.linkUrl} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                    {a.linkLabel || 'Learn more'}
                  </a>
                ) : (
                  <Link to={a.linkUrl} className="font-medium underline underline-offset-2">
                    {a.linkLabel || 'Learn more'}
                  </Link>
                )}
              </>
            )}
          </p>
          <button type="button" onClick={() => dismiss(a.message)} aria-label="Hide this announcement" className="-m-1.5 rounded-lg p-1.5 text-ink-muted hover:bg-ink/5 hover:text-ink">
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
