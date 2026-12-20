import { routes } from '@/config/site'
import { Link } from 'react-router'
import { NotificationItem } from '@/features/notifications/NotificationItem'
import { type AppNotification, notificationsApi } from '@/features/notifications/notificationsApi'
import { useUnread } from '@/features/notifications/unreadContext'

/** The three newest notifications, beside the dashboard. */
export function RecentNotifications({ items }: { items: AppNotification[] }) {
  const unread = useUnread()
  const onRead = (n: AppNotification, read: boolean) => {
    notificationsApi.setRead(n.id, read).then((r) => unread.set(r.unread), () => undefined)
  }

  return (
    <section aria-labelledby="recent-notes-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="recent-notes-title" className="text-h3 font-semibold text-ink">
          Notifications
        </h2>
        <Link to={routes.notifications} className="text-sm text-ink-muted hover:text-ink">
          {unread.unread ? `${unread.unread} unread` : 'View all'}
        </Link>
      </div>
      {items.length ? (
        <ul className="mt-1 divide-y divide-line pl-3">
          {items.map((n) => (
            <NotificationItem key={n.id} notification={n} onRead={onRead} compact />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">Nothing yet. Replies, follows, goals and achievements will show here.</p>
      )}
    </section>
  )
}
