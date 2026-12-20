import { useCallback, useEffect, useState } from 'react'
import { careersApi } from '@/features/careers/careersApi'
import type { StartingLevel, WeeklyPace } from '@/features/careers/taxonomy'
import type { RoadmapProgress } from '@/features/careers/types'
import { ApiError } from '@/lib/api'

type LoadState =
  | { slug: string; status: 'loading'; progress: null; error: null }
  | { slug: string; status: 'ready'; progress: RoadmapProgress; error: null }
  | { slug: string; status: 'error'; progress: null; error: string }

const messageOf = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/**
 * The signed-in learner's progress on one roadmap. Every change goes to the
 * server and the screen shows the progress the server calculates and returns,
 * so nothing on screen is ever simulated.
 */
export function useRoadmapProgress(slug: string) {
  const [state, setState] = useState<LoadState>({ slug, status: 'loading', progress: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const [pendingTopics, setPendingTopics] = useState<ReadonlySet<string>>(new Set())
  const [savingPreferences, setSavingPreferences] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    careersApi.progress(slug, controller.signal).then(
      (progress) => setState({ slug, status: 'ready', progress, error: null }),
      (error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setState({ slug, status: 'error', progress: null, error: messageOf(error, 'Your progress could not be loaded.') })
      },
    )
    return () => controller.abort()
  }, [slug, attempt])

  const current: LoadState = state.slug === slug ? state : { slug, status: 'loading', progress: null, error: null }

  const apply = useCallback(
    (progress: RoadmapProgress) => setState({ slug: progress.careerSlug, status: 'ready', progress, error: null }),
    [],
  )

  const setTopic = useCallback(
    async (topicKey: string, done: boolean) => {
      if (pendingTopics.has(topicKey)) return
      setActionError(null)
      setPendingTopics((keys) => new Set(keys).add(topicKey))
      try {
        apply(done ? await careersApi.complete(slug, topicKey) : await careersApi.uncomplete(slug, topicKey))
      } catch (error) {
        setActionError(messageOf(error, 'That change could not be saved. Please try again.'))
      } finally {
        setPendingTopics((keys) => {
          const next = new Set(keys)
          next.delete(topicKey)
          return next
        })
      }
    },
    [slug, pendingTopics, apply],
  )

  const savePreferences = useCallback(
    async (preferences: { startingLevel?: StartingLevel | null; weeklyPace?: WeeklyPace | null }) => {
      setActionError(null)
      setSavingPreferences(true)
      try {
        apply(await careersApi.savePreferences(slug, preferences))
        return true
      } catch (error) {
        setActionError(messageOf(error, 'Your preferences could not be saved.'))
        return false
      } finally {
        setSavingPreferences(false)
      }
    },
    [slug, apply],
  )

  const retry = useCallback(() => {
    setState({ slug, status: 'loading', progress: null, error: null })
    setAttempt((n) => n + 1)
  }, [slug])

  return {
    ...current,
    pendingTopics,
    savingPreferences,
    actionError,
    dismissError: () => setActionError(null),
    setTopic,
    savePreferences,
    retry,
  }
}
