import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { cn } from '@/lib/cn'
import type { Conversation } from './types'

const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

function when(iso: string) {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? timeFormat.format(d) : dayFormat.format(d)
}

interface ConversationListProps {
  conversations: Conversation[] | null
  error: string | null
  onRetry: () => void
  activeId: string | null
  onNavigate?: () => void
}

/** The learner's conversations, most recently active first. */
export function ConversationList({ conversations, error, onRetry, activeId, onNavigate }: ConversationListProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 p-3">
        <Link
          to={routes.assistant}
          onClick={onNavigate}
          className="flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink ring-1 ring-line transition-colors hover:bg-ink/5"
        >
          <Plus aria-hidden className="size-4" />
          New conversation
        </Link>
      </div>
      <h2 className="px-5 pt-2 pb-2 text-label font-medium text-ink-muted uppercase">History</h2>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {error ? (
          <div className="px-3 text-sm text-ink-muted">
            <p>Your conversations didn’t load.</p>
            <button type="button" onClick={onRetry} className="mt-1 font-medium text-ink underline underline-offset-2">
              Try again
            </button>
          </div>
        ) : conversations === null ? (
          <p role="status" className="flex items-center gap-2 px-3 text-sm text-ink-muted">
            <Spinner /> Loading…
          </p>
        ) : conversations.length === 0 ? (
          <p className="px-3 text-sm leading-relaxed text-ink-muted">No conversations yet. They’re saved here so you can come back to them.</p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <Link
                  to={routes.assistantConversation(c.id)}
                  onClick={onNavigate}
                  aria-current={c.id === activeId ? 'page' : undefined}
                  className={cn(
                    'block rounded-lg px-3 py-2.5 transition-colors',
                    c.id === activeId ? 'bg-lavender/15' : 'hover:bg-ink/5',
                  )}
                >
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{c.title}</span>
                    <span className="shrink-0 text-xs text-ink-muted tabular-nums">{when(c.lastMessageAt)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-ink-muted">{c.preview || 'No messages yet'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
