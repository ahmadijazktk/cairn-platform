import { MessagesSquare, PenLine, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { SearchField } from '@/components/ui/SearchField'
import { adminRoutes, can } from '@/features/admin/access'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import { usePlatformInfo } from '@/features/platform/platformApi'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { communityApi, type FeedParams, feedQuery } from './communityApi'
import { plural, postTypeMeta, postTypes } from './meta'
import { PostItem } from './PostItem'
import type { PostSummary, PostType } from './types'

const views = [
  { value: 'latest', label: 'Latest' },
  { value: 'trending', label: 'Trending' },
  { value: 'questions', label: 'Questions' },
  { value: 'following', label: 'Following' },
  { value: 'saved', label: 'Saved' },
] as const
type View = (typeof views)[number]['value']

const emptyCopy: Record<View, { title: string; body: string }> = {
  latest: { title: 'No posts yet', body: 'Be the first to start a discussion, ask a question or share what you’re building.' },
  trending: { title: 'Nothing trending yet', body: 'Posts with recent replies and reactions from the last 30 days appear here.' },
  questions: { title: 'No questions here yet', body: 'Stuck on something? Ask it. Someone on the same path has probably been there.' },
  following: { title: 'Nothing from people you follow', body: 'Follow members from their profile to see their posts here.' },
  saved: { title: 'No saved posts', body: 'Use Save on any post to keep it here for later.' },
}

/* The same defaults the server uses until an admin writes custom rules. */
const defaultRules = ['Be kind and specific.', 'Share what you tried when you ask for help.', 'Don’t post anyone’s private information.', 'Report anything that breaks these rules.']

const selectClass = 'h-10 cursor-pointer rounded-lg bg-surface px-3 text-sm text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-lavender-ink'

/** The community feed: views, search and filters live in the URL, so they can be shared and survive reloads. */
export function CommunityPage() {
  usePageTitle('Community')
  const user = useCurrentUser()
  const platform = usePlatformInfo()
  const [params, setParams] = useSearchParams()
  const view = (views.some((v) => v.value === params.get('view')) ? params.get('view') : 'latest') as View
  const filters: FeedParams = {
    view,
    career: params.get('career') ?? undefined,
    type: view === 'questions' ? undefined : (params.get('type') ?? undefined),
    tag: params.get('tag') ?? undefined,
    q: params.get('q') ?? undefined,
    unanswered: view === 'questions' && params.get('unanswered') === 'true',
  }
  const key = feedQuery(filters)
  const first = useQuery(`feed:${key}`, (signal) => communityApi.feed({ ...filters, page: 1 }, signal))
  const spaces = useQuery('community-spaces', (signal) => communityApi.spaces(signal))
  const tags = useQuery(`community-tags:${filters.career ?? ''}`, (signal) => communityApi.tags(filters.career, signal))
  const me = useQuery(`member:${user.id}`, (signal) => communityApi.member(user.id, signal))
  const [more, setMore] = useState<{ key: string; posts: PostSummary[]; page: number; hasMore: boolean } | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)
  const [search, setSearch] = useState(filters.q ?? '')
  const notice = (useLocation().state as { notice?: string } | null)?.notice ?? null

  // Search updates the URL after a pause in typing.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if ((params.get('q') ?? '') === search.trim()) return
      setParam('q', search.trim() || null)
    }, 350)
    return () => window.clearTimeout(t)
  })

  function setParam(name: string, value: string | null, reset: string[] = []) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    for (const r of reset) next.delete(r)
    setParams(next, { replace: name === 'q' })
  }

  const extra = more?.key === key ? more : null
  const posts = [...(first.data?.posts ?? []), ...(extra?.posts ?? [])]
  const hasMore = extra ? extra.hasMore : (first.data?.hasMore ?? false)

  async function loadMore() {
    if (loadingMore) return
    setLoadingMore(true)
    setMoreError(null)
    try {
      const page = (extra?.page ?? 1) + 1
      const data = await communityApi.feed({ ...filters, page })
      setMore({ key, posts: [...(extra?.posts ?? []), ...data.posts], page, hasMore: data.hasMore })
    } catch (err) {
      setMoreError(err instanceof ApiError ? err.message : 'More posts didn’t load.')
    } finally {
      setLoadingMore(false)
    }
  }

  const space = filters.career ? spaces.data?.spaces.find((s) => s.slug === filters.career) : null
  const activeFilters = [
    filters.career && { label: space?.title ?? filters.career, clear: () => setParam('career', null) },
    filters.type && { label: postTypeMeta[filters.type as PostType]?.label ?? filters.type, clear: () => setParam('type', null) },
    filters.tag && { label: `#${filters.tag}`, clear: () => setParam('tag', null) },
    filters.q && { label: `“${filters.q}”`, clear: () => { setSearch(''); setParam('q', null) } },
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>

  return (
    <PageShell>
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{space ? `${space.title} community` : 'Community'}</h1>
          <p className="mt-1.5 max-w-[40rem] text-[0.9375rem] leading-relaxed text-ink-muted">
            {space
              ? `${plural(space.posts, 'post')} and ${plural(space.questions, 'question')} from people on this path.`
              : 'Questions, discussions and projects from people learning their way into tech.'}
          </p>
        </div>
        <ButtonLink to={filters.career ? `${routes.communityNew}?career=${filters.career}` : routes.communityNew}>
          <PenLine aria-hidden />
          New post
        </ButtonLink>
      </header>

      {notice && (
        <FormAlert tone="success" className="mt-6">
          {notice}
        </FormAlert>
      )}
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Posts" className="min-w-0">
          <nav aria-label="Feed views" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
            {views.map((v) => (
              <button
                key={v.value}
                type="button"
                aria-current={view === v.value ? 'page' : undefined}
                onClick={() => setParam('view', v.value === 'latest' ? null : v.value, ['unanswered', ...(v.value === 'questions' ? ['type'] : [])])}
                className={cn(
                  '-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors',
                  view === v.value ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                )}
              >
                {v.label}
              </button>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchField label="Search the community" placeholder="Search posts and tags" value={search} onChange={setSearch} className="min-w-0 flex-1" />
            <div className="flex gap-2">
              {view !== 'questions' && (
                <select aria-label="Post type" value={filters.type ?? ''} onChange={(e) => setParam('type', e.target.value || null)} className={cn(selectClass, 'min-w-0 flex-1 sm:flex-none')}>
                  <option value="">All types</option>
                  {postTypes.map((t) => (
                    <option key={t} value={t}>
                      {postTypeMeta[t].label}
                    </option>
                  ))}
                </select>
              )}
              <select aria-label="Career path" value={filters.career ?? ''} onChange={(e) => setParam('career', e.target.value || null)} className={cn(selectClass, 'min-w-0 flex-1 sm:w-44 sm:flex-none')}>
                <option value="">All paths</option>
                {spaces.data?.spaces.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(activeFilters.length > 0 || view === 'questions') && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {view === 'questions' && (
                <label className="mr-2 inline-flex cursor-pointer items-center gap-2 text-ink-muted">
                  <input type="checkbox" checked={filters.unanswered} onChange={(e) => setParam('unanswered', e.target.checked ? 'true' : null)} className="size-4 accent-[var(--color-ink)]" />
                  Unanswered only
                </label>
              )}
              {activeFilters.map((f) => (
                <button key={f.label} type="button" onClick={f.clear} className="inline-flex items-center gap-1 rounded-md bg-sunken px-2 py-1 text-ink ring-1 ring-line hover:ring-line-strong" aria-label={`Remove filter ${f.label}`}>
                  {f.label}
                  <X aria-hidden className="size-3.5" />
                </button>
              ))}
              {first.data && <span className="text-ink-muted" aria-live="polite">{plural(first.data.total, 'post')}</span>}
            </div>
          )}

          <div className="mt-2">
            {first.status === 'error' ? (
              <LoadError className="mt-6" title="The feed didn’t load" message={first.error.message} onRetry={first.retry} />
            ) : !first.data ? (
              <div role="status" className="flex items-center gap-2 py-16 text-sm text-ink-muted">
                <Spinner /> Loading posts…
              </div>
            ) : posts.length === 0 ? (
              <EmptyState icon={MessagesSquare} title={activeFilters.length ? 'No posts match' : emptyCopy[view].title} className="mt-6">
                {activeFilters.length ? 'Try a different search or remove a filter.' : emptyCopy[view].body}
              </EmptyState>
            ) : (
              <>
                <ul className={cn('divide-y divide-line', first.status === 'loading' && 'opacity-60')}>
                  {posts.map((p) => (
                    <li key={p.id}>
                      <PostItem post={p} />
                    </li>
                  ))}
                </ul>
                {moreError && (
                  <FormAlert tone="error" className="mt-4">
                    {moreError}
                  </FormAlert>
                )}
                {hasMore && (
                  <div className="mt-4 border-t border-line pt-6 text-center">
                    <Button variant="secondary" onClick={() => void loadMore()} aria-disabled={loadingMore || undefined}>
                      {loadingMore ? 'Loading…' : 'Show more posts'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <aside className="space-y-8 text-sm lg:sticky lg:top-8 lg:self-start" aria-label="Community navigation">
          <div className="border-b border-line pb-6">
            <Link to={routes.communityMember(user.id)} className="font-medium text-ink hover:underline">
              Your community profile
            </Link>
            {me.data && (
              <p className="mt-1 text-ink-muted">
                {plural(me.data.counts.posts, 'post')} · {plural(me.data.counts.followers, 'follower')} · {me.data.counts.following} following
              </p>
            )}
            {can(user, 'moderation.manage') && (
              <Link to={adminRoutes.moderation} className="mt-3 inline-flex items-center gap-1.5 text-ink-muted hover:text-ink">
                <ShieldCheck aria-hidden className="size-4" /> Moderation queue
              </Link>
            )}
          </div>

          <nav aria-labelledby="spaces-title">
            <h2 id="spaces-title" className="text-label font-medium text-ink-muted uppercase">
              Career spaces
            </h2>
            <ul className="mt-3 space-y-0.5">
              {spaces.data?.spaces.map((s) => (
                <li key={s.slug}>
                  <Link
                    to={`${routes.communityHub}?career=${s.slug}`}
                    aria-current={filters.career === s.slug ? 'page' : undefined}
                    className={cn('-mx-2 flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5', filters.career === s.slug ? 'bg-lavender/15 font-medium text-ink' : 'text-ink-muted hover:bg-ink/5 hover:text-ink')}
                  >
                    <span className="truncate">{s.title}</span>
                    <span className="text-xs tabular-nums">{s.posts || ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {tags.data && tags.data.tags.length > 0 && (
            <div>
              <h2 className="text-label font-medium text-ink-muted uppercase">Popular tags</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {tags.data.tags.map((t) => (
                  <li key={t.tag}>
                    <button type="button" onClick={() => setParam('tag', t.tag)} className={cn('rounded-md px-2 py-0.5 font-mono text-xs ring-1', filters.tag === t.tag ? 'bg-ink text-canvas ring-ink' : 'bg-sunken text-ink-muted ring-line hover:text-ink')}>
                      #{t.tag}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-line pt-6 leading-relaxed text-ink-muted">
            <h2 className="text-label font-medium uppercase">Community guidelines</h2>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {(platform?.communityRules ?? defaultRules).map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </PageShell>
  )
}
