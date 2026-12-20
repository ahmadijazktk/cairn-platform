import { createContext, useContext } from 'react'

export interface UnreadState {
  unread: number
  /** Re-checks now (after reading or deleting notifications elsewhere). */
  refresh: () => void
  /** Sets the count from a response that already carries it. */
  set: (unread: number) => void
}

export const UnreadContext = createContext<UnreadState>({ unread: 0, refresh: () => undefined, set: () => undefined })

export const useUnread = () => useContext(UnreadContext)
