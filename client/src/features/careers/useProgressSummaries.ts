import { useEffect, useState } from 'react'
import type { ApiError } from '@/lib/api'
import { careersApi } from './careersApi'
import type { RoadmapSummary } from './types'

type State =
  | { status: 'loading'; data: null }
  | { status: 'ready'; data: RoadmapSummary[] }
  | { status: 'error'; data: null; error: ApiError | Error }

/** The signed-in learner's roadmap summaries: every path they have progress on, plus their primary. Always fresh. */
export function useProgressSummaries(key: string) {
  const [state, setState] = useState<State & { key: string }>({ status: 'loading', data: null, key })

  useEffect(() => {
    const controller = new AbortController()
    careersApi.listProgress(controller.signal).then(
      (data) => setState({ status: 'ready', data, key }),
      (error: Error) => {
        if (error.name === 'AbortError') return
        setState({ status: 'error', data: null, error, key })
      },
    )
    return () => controller.abort()
  }, [key])

  return state.key === key ? state : ({ status: 'loading', data: null } as const)
}
