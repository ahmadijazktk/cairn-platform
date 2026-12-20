import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './api'

export type ResourceState<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: null; error: ApiError }

const loading = { status: 'loading', data: null, error: null } as const

/**
 * Caches read-only API content (such as the career catalogue) for the session,
 * so moving between pages does not refetch it. Failed loads are not cached.
 */
export function createResourceCache<T>(fetcher: (key: string) => Promise<T>) {
  const values = new Map<string, T>()
  const pending = new Map<string, Promise<T>>()

  function load(key: string): Promise<T> {
    if (values.has(key)) return Promise.resolve(values.get(key) as T)
    let request = pending.get(key)
    if (!request) {
      request = fetcher(key).then(
        (value) => {
          values.set(key, value)
          pending.delete(key)
          return value
        },
        (error: unknown) => {
          pending.delete(key)
          throw error
        },
      )
      pending.set(key, request)
    }
    return request
  }

  const stateFor = (key: string | null): ResourceState<T> =>
    key !== null && values.has(key) ? { status: 'ready', data: values.get(key) as T, error: null } : loading

  /** Loads `key` (null waits). Returns the current state and a retry function. */
  function useResource(key: string | null) {
    const [state, setState] = useState<{ key: string | null; value: ResourceState<T> }>(() => ({
      key,
      value: stateFor(key),
    }))
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
      if (key === null) return
      let active = true
      load(key).then(
        (data) => active && setState({ key, value: { status: 'ready', data, error: null } }),
        (error: unknown) =>
          active &&
          setState({
            key,
            value: {
              status: 'error',
              data: null,
              error: error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong.'),
            },
          }),
      )
      return () => {
        active = false
      }
    }, [key, attempt])

    const retry = useCallback(() => {
      setState({ key, value: loading })
      setAttempt((n) => n + 1)
    }, [key])

    // A new key shows its cached value (or loading) straight away, never the old key's data.
    const value = state.key === key ? state.value : stateFor(key)
    return { ...value, retry }
  }

  return { load, useResource, peek: (key: string) => values.get(key) }
}
