import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'

export type QueryState<T> =
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: null; error: ApiError }

/**
 * Fetches personal or filtered API data, fresh for every new `key` (null
 * waits). While a new key loads, the previous data stays available so lists
 * do not flash empty between pages. Stale responses are discarded.
 */
export function useQuery<T>(key: string | null, fetcher: (signal: AbortSignal) => Promise<T>) {
  const fetcherRef = useRef(fetcher)
  const [state, setState] = useState<{ key: string | null; value: QueryState<T> }>({
    key: null,
    value: { status: 'loading', data: null, error: null },
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    fetcherRef.current(controller.signal).then(
      (data) => setState({ key, value: { status: 'ready', data, error: null } }),
      (error: unknown) => {
        if (controller.signal.aborted) return
        setState({
          key,
          value: {
            status: 'error',
            data: null,
            error: error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong.'),
          },
        })
      },
    )
    return () => controller.abort()
  }, [key, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  /** Replaces the loaded data after a change made on this page (for example, completing a lesson). */
  const replace = useCallback((data: T) => setState((s) => ({ key: s.key, value: { status: 'ready', data, error: null } })), [])

  const current: QueryState<T> =
    state.key === key ? state.value : { status: 'loading', data: state.value.data, error: null }
  return { ...current, retry, replace }
}
