import { useSearchParams } from 'react-router'

/**
 * Filter state kept in the URL, so filtered views can be bookmarked and shared,
 * and survive the back button. An empty value removes the parameter.
 */
export function useFilterParams<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()

  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<K, string>
  const activeCount = keys.filter((key) => key !== 'q' && params.get(key)).length

  const set = (key: K, value: string) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  /** Sets several keys in one history entry, such as a filter together with `page`. */
  const setMany = (patch: Partial<Record<K, string>>) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch) as Array<[K, string | undefined]>) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  const reset = () => setParams(new URLSearchParams(), { replace: true })

  return { values, set, setMany, reset, activeCount }
}
