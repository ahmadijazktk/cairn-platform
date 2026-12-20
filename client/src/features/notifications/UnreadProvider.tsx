import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { notificationsApi } from './notificationsApi'
import { UnreadContext } from './unreadContext'

/** How often the app checks for new notifications while the tab is visible. */
const POLL_MS = 60_000

/**
 * Keeps the unread count for the signed-in app. Checking also lets the server
 * create any reminder that is due, so reminders appear without a background
 * worker. Polling pauses while the tab is hidden.
 */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const [unread, setUnread] = useState(0)

  const refresh = useCallback(() => {
    notificationsApi.unreadCount().then(
      (r) => setUnread(r.unread),
      () => undefined, // a missed check is retried on the next tick
    )
  }, [])

  useEffect(() => {
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const value = useMemo(() => ({ unread, refresh, set: setUnread }), [unread, refresh])
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>
}

