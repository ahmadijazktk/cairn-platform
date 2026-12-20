import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from '@/features/auth/authContext'
import { resourcesApi } from './resourcesApi'

/*
 * The signed-in learner's saved resource slugs, shared by every save button on
 * the page. Loaded once per account; a toggle updates the screen straight away
 * and is undone if the server refuses it.
 */
interface Snapshot {
  owner: string | null
  status: 'idle' | 'loading' | 'ready' | 'error'
  slugs: ReadonlySet<string>
  pending: ReadonlySet<string>
  error: string | null
}

let snapshot: Snapshot = { owner: null, status: 'idle', slugs: new Set(), pending: new Set(), error: null }
const listeners = new Set<() => void>()

function update(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function loadFor(owner: string | null) {
  if (snapshot.owner === owner && snapshot.status !== 'idle' && snapshot.status !== 'error') return
  update({ owner, status: owner ? 'loading' : 'idle', slugs: new Set(), pending: new Set(), error: null })
  if (!owner) return
  resourcesApi.bookmarkSlugs().then(
    (slugs) => snapshot.owner === owner && update({ status: 'ready', slugs: new Set(slugs) }),
    () => snapshot.owner === owner && update({ status: 'error' }),
  )
}

async function toggle(slug: string) {
  const owner = snapshot.owner
  if (!owner || snapshot.pending.has(slug)) return
  const wasSaved = snapshot.slugs.has(slug)
  const withSlug = (set: ReadonlySet<string>, add: boolean) => {
    const next = new Set(set)
    if (add) next.add(slug)
    else next.delete(slug)
    return next
  }
  update({ slugs: withSlug(snapshot.slugs, !wasSaved), pending: withSlug(snapshot.pending, true), error: null })
  try {
    await (wasSaved ? resourcesApi.unsave(slug) : resourcesApi.save(slug))
    if (snapshot.owner === owner) update({ pending: withSlug(snapshot.pending, false) })
  } catch {
    if (snapshot.owner === owner)
      update({
        slugs: withSlug(snapshot.slugs, wasSaved),
        pending: withSlug(snapshot.pending, false),
        error: wasSaved ? 'That resource could not be removed. Try again.' : 'That resource could not be saved. Try again.',
      })
  }
}

export function useBookmarks() {
  const { user, status } = useAuth()
  const owner = status === 'authenticated' && user ? user.id : null
  useEffect(() => {
    if (status !== 'loading') loadFor(owner)
  }, [owner, status])
  const state = useSyncExternalStore(subscribe, () => snapshot)
  const current = state.owner === owner
  return {
    signedIn: owner !== null,
    ready: current && state.status === 'ready',
    isSaved: (slug: string) => current && state.slugs.has(slug),
    isPending: (slug: string) => current && state.pending.has(slug),
    error: current ? state.error : null,
    toggle,
  }
}
