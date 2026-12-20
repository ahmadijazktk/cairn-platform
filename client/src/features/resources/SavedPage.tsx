import { Bookmark } from 'lucide-react'
import { useState } from 'react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { useBookmarks } from './bookmarks'
import { ResourceRow } from './ResourceRow'
import { resourcesApi } from './resourcesApi'
import { typeLabels, type ResourceType } from './types'

/** The learner's saved resources. Unsaving keeps the row until the page is left, so a mis-click can be undone. */
export function SavedPage() {
  usePageTitle('Saved resources')
  const user = useCurrentUser()
  const saved = useQuery(user.id, (signal) => resourcesApi.bookmarks(signal))
  const bookmarks = useBookmarks()
  const [type, setType] = useState<ResourceType | ''>('')

  const items = saved.data ?? []
  const types = [...new Set(items.map((item) => item.resource.type))]
  const visible = type ? items.filter((item) => item.resource.type === type) : items
  const stillSaved = items.filter((item) => !bookmarks.ready || bookmarks.isSaved(item.resource.slug)).length

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[2.25rem]">Saved resources</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            {saved.data ? `${stillSaved} saved. ` : ''}Resources you’ve bookmarked from the library and your roadmap.
          </p>
        </div>
        <ButtonLink to={routes.resources} variant="secondary">
          Browse resources
        </ButtonLink>
      </div>

      {bookmarks.error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {bookmarks.error}
        </p>
      )}

      {saved.status === 'error' ? (
        <LoadError className="mt-8" title="Your saved resources didn’t load" message={saved.error.message} onRetry={saved.retry} />
      ) : !saved.data ? (
        <div aria-busy className="card mt-8 h-48 animate-pulse" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          className="mt-8"
          action={<ButtonLink to={routes.resources}>Browse resources</ButtonLink>}
        >
          Use the bookmark on any resource, in the library or under a roadmap topic, to keep it here.
        </EmptyState>
      ) : (
        <>
          {types.length > 1 && (
            <div role="group" aria-label="Filter by type" className="mt-8 flex flex-wrap gap-2">
              {(['', ...types] as const).map((value) => (
                <button
                  key={value || 'all'}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                  className={
                    type === value
                      ? 'h-8 rounded-full bg-ink px-3 text-sm font-medium text-canvas'
                      : 'h-8 rounded-full bg-surface px-3 text-sm font-medium text-ink ring-1 ring-line hover:ring-line-strong'
                  }
                >
                  {value ? typeLabels[value] : 'All'}
                </button>
              ))}
            </div>
          )}
          <ul className="card mt-4 divide-y divide-line overflow-hidden">
            {visible.map((item) => (
              <ResourceRow key={item.resource.slug} resource={item.resource} />
            ))}
          </ul>
        </>
      )}
    </PageShell>
  )
}
