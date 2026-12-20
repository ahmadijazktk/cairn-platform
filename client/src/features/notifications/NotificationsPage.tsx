import { BellOff, CheckCheck, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { NotificationItem } from './NotificationItem'
import { type AppNotification, type NotificationPage, notificationsApi } from './notificationsApi'
import { useUnread } from './unreadContext'

type Filter = 'all' | 'unread'

export function NotificationsPage() {
  usePageTitle('Notifications')
  const unread = useUnread()
  const [filter, setFilter] = useState<Filter>('all')
  const first = useQuery(`notifications:${filter}`, (signal) => notificationsApi.list(1, filter, signal))
  const { status, data } = first

  return (
    <PageShell>
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Notifications</h1>
          <p className="mt-1.5 text-[0.9375rem] text-ink-muted">Replies, follows, your progress, reminders and partners. Kept for six months.</p>
        </div>
        <ButtonLink to={routes.notificationSettings} variant="ghost" size="sm" className="self-start md:self-auto">
          <Settings aria-hidden />
          Notification settings
        </ButtonLink>
      </header>

      <div role="tablist" aria-label="Show" className="mt-8 flex gap-1 border-b border-line">
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn('-mb-px border-b-2 px-3 pb-3 text-sm transition-colors', filter === f ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink')}
          >
            {f === 'all' ? 'All' : `Unread${unread.unread ? ` (${unread.unread})` : ''}`}
          </button>
        ))}
      </div>

      {status === 'error' ? (
        <LoadError className="mt-6" title="Notifications didn’t load" message={first.error?.message ?? 'Please try again.'} onRetry={first.retry} />
      ) : !data ? (
        <div role="status" aria-label="Loading notifications" className="mt-6 max-w-[46rem] animate-pulse space-y-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3">
              <div className="size-8 rounded-full bg-sunken" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded bg-sunken" />
                <div className="h-3 w-3/4 rounded bg-sunken" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        // A fresh first page (new filter, or a reload) starts the list again.
        <NotificationFeed
          key={`${filter}:${data.total}:${data.unread}:${data.notifications.map((n) => n.id).join()}`}
          initial={data}
          filter={filter}
          stale={status === 'loading'}
          onReload={first.retry}
        />
      )}
    </PageShell>
  )
}

function NotificationFeed({ initial, filter, stale, onReload }: { initial: NotificationPage; filter: Filter; stale: boolean; onReload: () => void }) {
  const unread = useUnread()
  const [items, setItems] = useState<AppNotification[]>(initial.notifications)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(initial.hasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)
  const setCount = unread.set

  useEffect(() => {
    setCount(initial.unread)
  }, [initial.unread, setCount])

  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.')

  const more = async () => {
    setLoadingMore(true)
    setError(null)
    try {
      const next = await notificationsApi.list(page + 1, filter)
      const shown = new Set(items.map((n) => n.id))
      setItems((list) => [...list, ...next.notifications.filter((n) => !shown.has(n.id))])
      setPage(page + 1)
      setHasMore(next.hasMore)
    } catch (err) {
      fail(err)
    } finally {
      setLoadingMore(false)
    }
  }

  const onRead = async (n: AppNotification, read: boolean) => {
    setItems((list) => (filter === 'unread' && read ? list.filter((x) => x.id !== n.id) : list.map((x) => (x.id === n.id ? { ...x, read } : x))))
    try {
      setCount((await notificationsApi.setRead(n.id, read)).unread)
    } catch (err) {
      fail(err)
      onReload()
    }
  }

  const onRemove = async (n: AppNotification) => {
    setItems((list) => list.filter((x) => x.id !== n.id))
    try {
      setCount((await notificationsApi.remove(n.id)).unread)
    } catch (err) {
      fail(err)
      onReload()
    }
  }

  const readAll = async () => {
    setBusy(true)
    setError(null)
    try {
      setCount((await notificationsApi.readAll()).unread)
      setItems((list) => (filter === 'unread' ? [] : list.map((x) => ({ ...x, read: true }))))
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  const clearRead = async () => {
    setBusy(true)
    setError(null)
    try {
      setCount((await notificationsApi.clearRead()).unread)
      setConfirmClear(false)
      onReload()
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  const anyRead = items.some((n) => n.read)

  return (
    <div className="max-w-[46rem]">
      <div className="flex flex-wrap justify-end gap-1 py-2">
        <Button variant="ghost" size="sm" onClick={readAll} disabled={busy || unread.unread === 0}>
          <CheckCheck aria-hidden />
          Mark all read
        </Button>
        {filter === 'all' && (
          <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)} disabled={busy || !anyRead}>
            Clear read
          </Button>
        )}
      </div>

      {error && <FormAlert tone="error" title={error} className="mb-2" />}

      {items.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-3">
          <BellOff aria-hidden className="size-6 text-ink-muted" strokeWidth={1.85} />
          <p className="text-[0.9375rem] text-ink">{filter === 'unread' ? 'You’re all caught up.' : 'No notifications yet.'}</p>
          <p className="max-w-[32rem] text-sm text-ink-muted">
            When someone replies to you, follows you or asks to be your accountability partner, or when you reach a goal or achievement, it appears here.
          </p>
        </div>
      ) : (
        <ul className={cn('divide-y divide-line pl-3', stale && 'opacity-60')}>
          {items.map((n) => (
            <NotificationItem key={n.id} notification={n} onRead={onRead} onRemove={onRemove} />
          ))}
        </ul>
      )}
      {hasMore && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={more} disabled={loadingMore}>
          {loadingMore && <Spinner />}
          Show older notifications
        </Button>
      )}

      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear read notifications?" description="Notifications you’ve read are deleted. Unread ones stay. This can’t be undone.">
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmClear(false)}>
            Keep them
          </Button>
          <Button onClick={clearRead} disabled={busy}>
            {busy && <Spinner />}
            Clear read
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
