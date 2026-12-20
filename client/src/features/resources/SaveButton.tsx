import { Bookmark, BookmarkCheck } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { routes } from '@/config/site'
import type { RedirectState } from '@/features/auth/RouteGuards'
import { cn } from '@/lib/cn'
import { useBookmarks } from './bookmarks'

const base =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full text-xs font-medium transition-colors duration-150 ' +
  'outline-none focus-visible:ring-2 focus-visible:ring-accent [&_svg]:size-4'

/**
 * Saves a resource to the learner's list. Guests are taken to sign in and
 * brought back to the same page afterwards.
 */
export function SaveButton({ slug, title, withLabel = false, className }: { slug: string; title: string; withLabel?: boolean; className?: string }) {
  const bookmarks = useBookmarks()
  const location = useLocation()
  const size = withLabel ? 'h-8 px-3' : 'size-9 justify-center'

  if (!bookmarks.signedIn) {
    const state: RedirectState = { from: { pathname: location.pathname, search: location.search, hash: location.hash } }
    return (
      <Link
        to={routes.signIn}
        state={state}
        aria-label={`Sign in to save “${title}”`}
        title="Sign in to save"
        className={cn(base, size, 'text-ink-muted hover:bg-sunken hover:text-ink', className)}
      >
        <Bookmark aria-hidden strokeWidth={2} />
        {withLabel && 'Save'}
      </Link>
    )
  }

  const saved = bookmarks.isSaved(slug)
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove “${title}” from saved` : `Save “${title}”`}
      title={saved ? 'Saved' : 'Save'}
      disabled={!bookmarks.ready}
      onClick={() => void bookmarks.toggle(slug)}
      className={cn(
        base,
        size,
        saved ? 'bg-lavender/18 text-lavender-ink hover:bg-lavender/28' : 'text-ink-muted hover:bg-sunken hover:text-ink',
        'disabled:opacity-40',
        className,
      )}
    >
      {saved ? <BookmarkCheck aria-hidden strokeWidth={2} /> : <Bookmark aria-hidden strokeWidth={2} />}
      {withLabel && (saved ? 'Saved' : 'Save')}
    </button>
  )
}
