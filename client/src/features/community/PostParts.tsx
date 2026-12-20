import { Bookmark } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { routes } from '@/config/site'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { communityApi } from './communityApi'
import { postTypeMeta, reactionKinds, reactionMeta, timeAgo } from './meta'
import type { Author, PostType, ReactionKind, Reactions } from './types'

/** Who wrote something, their path, and when. */
export function AuthorLine({ author, at, edited, size = 'sm', className }: { author: Author; at: string; edited?: string | null; size?: 'sm' | 'md'; className?: string }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <Link to={routes.communityMember(author.id)} className="shrink-0" tabIndex={-1} aria-hidden>
        <Avatar name={author.name} url={author.avatarUrl} size={size} />
      </Link>
      <p className="min-w-0 text-[0.8125rem] leading-snug text-ink-muted">
        <Link to={routes.communityMember(author.id)} className="font-medium text-ink hover:underline">
          {author.name}
        </Link>
        {author.career && <span className="hidden sm:inline"> · {author.career.title}</span>}
        <span className="block sm:inline">
          <span className="hidden sm:inline"> · </span>
          <time dateTime={at}>{timeAgo(at)}</time>
          {edited && <span title={`Edited ${timeAgo(edited)}`}> · edited</span>}
        </span>
      </p>
    </div>
  )
}

export function TypeLabel({ type, className }: { type: PostType; className?: string }) {
  return <span className={cn('text-xs font-medium tracking-wide text-lavender-ink uppercase', className)}>{postTypeMeta[type].label}</span>
}

export function TagList({ tags, className }: { tags: string[]; className?: string }) {
  if (!tags.length) return null
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="Tags">
      {tags.map((t) => (
        <li key={t}>
          <Link to={`${routes.communityHub}?tag=${encodeURIComponent(t)}`} className="rounded-md bg-sunken px-2 py-0.5 font-mono text-xs text-ink-muted ring-1 ring-line hover:text-ink">
            #{t}
          </Link>
        </li>
      ))}
    </ul>
  )
}

interface ReactionBarProps {
  target: 'post' | 'comment'
  id: string
  reactions: Reactions
  mine: ReactionKind[]
  /** Your own content: counts are shown, but you can't react to it. */
  own: boolean
  compact?: boolean
  onChange?: (reactions: Reactions, mine: ReactionKind[]) => void
}

/** Helpful / Insightful / Congrats, each toggled independently. Counts come from the server. */
export function ReactionBar({ target, id, reactions, mine, own, compact, onChange }: ReactionBarProps) {
  const [state, setState] = useState({ reactions, mine })
  const [busy, setBusy] = useState<ReactionKind | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function toggle(kind: ReactionKind) {
    if (busy || own) return
    setBusy(kind)
    setError(null)
    try {
      const r = await communityApi.react(target, id, kind, !state.mine.includes(kind))
      setState({ reactions: r.reactions, mine: r.myReactions })
      onChange?.(r.reactions, r.myReactions)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {reactionKinds.map((kind) => {
        const on = state.mine.includes(kind)
        const count = state.reactions[kind]
        if (own && count === 0) return null
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={own ? undefined : on}
            disabled={own}
            title={own ? 'Reactions from other members' : reactionMeta[kind].verb}
            onClick={() => void toggle(kind)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md text-[0.8125rem] transition-colors disabled:cursor-default',
              compact ? 'h-7 px-2' : 'h-8 px-2.5',
              on ? 'bg-lavender/15 font-medium text-lavender-ink ring-1 ring-lavender-ink/30' : 'text-ink-muted ring-1 ring-line enabled:hover:text-ink enabled:hover:ring-line-strong',
              busy === kind && 'opacity-60',
            )}
          >
            {reactionMeta[kind].label}
            {count > 0 && <span className="tabular-nums">{count}</span>}
          </button>
        )
      })}
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  )
}

export function BookmarkButton({ id, bookmarked, onChange, className }: { id: string; bookmarked: boolean; onChange?: (on: boolean) => void; className?: string }) {
  const [on, setOn] = useState(bookmarked)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? 'Remove from saved posts' : 'Save post'}
      title={failed ? 'That didn’t save. Try again.' : on ? 'Saved' : 'Save for later'}
      onClick={async () => {
        if (busy) return
        setBusy(true)
        setFailed(false)
        try {
          await communityApi.bookmark(id, !on)
          setOn(!on)
          onChange?.(!on)
        } catch {
          setFailed(true)
        } finally {
          setBusy(false)
        }
      }}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] transition-colors',
        on ? 'text-lavender-ink' : 'text-ink-muted hover:text-ink',
        failed && 'text-danger',
        className,
      )}
    >
      <Bookmark aria-hidden className={cn('size-4', on && 'fill-current')} />
      <span className="hidden sm:inline">{on ? 'Saved' : 'Save'}</span>
    </button>
  )
}
