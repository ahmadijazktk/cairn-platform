import { Award, Bell, CalendarClock, Check, MessageSquare, ShieldAlert, Sparkles, Trash2, Users } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { timeAgo } from '@/features/community/meta'
import { cn } from '@/lib/cn'
import type { AppNotification, NotificationCategory } from './notificationsApi'

const categoryIcon: Record<NotificationCategory, typeof Bell> = {
  community: MessageSquare,
  learning: Sparkles,
  achievements: Award,
  reminders: CalendarClock,
  weeklySummary: CalendarClock,
  partners: Users,
  account: ShieldAlert,
}

interface NotificationItemProps {
  notification: AppNotification
  onRead: (n: AppNotification, read: boolean) => void
  onRemove?: (n: AppNotification) => void
  compact?: boolean
}

/**
 * One notification. Opening it marks it read and goes to what it is about;
 * read state and removal have their own small controls.
 */
export function NotificationItem({ notification: n, onRead, onRemove, compact }: NotificationItemProps) {
  const navigate = useNavigate()
  const Icon = categoryIcon[n.category] ?? Bell

  const open = () => {
    if (!n.read) onRead(n, true)
    if (n.link) void navigate(n.link)
  }

  return (
    <li className={cn('group relative flex gap-3 py-4', !n.read && 'before:absolute before:top-[1.6rem] before:-left-3 before:size-1.5 before:rounded-full before:bg-lavender')}>
      {n.actor ? (
        <Avatar name={n.actor.name} url={n.actor.avatarUrl} size="sm" />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-muted">
          <Icon aria-hidden className="size-4" strokeWidth={1.85} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <button type="button" onClick={open} className="block w-full text-left focus-visible:outline-offset-4">
          <span className={cn('block text-[0.9375rem]', n.read ? 'text-ink' : 'font-semibold text-ink')}>
            {n.title}
            {!n.read && <span className="sr-only"> (unread)</span>}
          </span>
          <span className={cn('mt-0.5 block text-sm leading-relaxed text-ink-muted', compact && 'line-clamp-2')}>{n.message}</span>
        </button>
        <p className="mt-1 text-xs text-ink-muted">
          <time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time>
          {n.emailed && ' · also emailed'}
        </p>
      </div>
      {!compact && (
        <div className="flex shrink-0 items-start gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onRead(n, !n.read)}
            aria-label={n.read ? `Mark “${n.title}” as unread` : `Mark “${n.title}” as read`}
            title={n.read ? 'Mark as unread' : 'Mark as read'}
            className="flex size-8 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink"
          >
            {n.read ? <span aria-hidden className="size-2 rounded-full border border-current" /> : <Check aria-hidden className="size-4" strokeWidth={2} />}
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(n)}
              aria-label={`Delete “${n.title}”`}
              title="Delete"
              className="flex size-8 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-danger"
            >
              <Trash2 aria-hidden className="size-4" strokeWidth={1.85} />
            </button>
          )}
        </div>
      )}
    </li>
  )
}
