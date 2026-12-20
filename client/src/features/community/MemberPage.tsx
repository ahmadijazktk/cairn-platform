import { ExternalLink, MessagesSquare } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/Feedback'
import { Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { PartnerButton } from '@/features/partners/PartnerButton'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { communityApi } from './communityApi'
import { formatDate, plural } from './meta'
import { PostItem, ProjectBlock } from './PostItem'
import type { MemberProfile, MemberSummary, PostSummary } from './types'

function FollowButton({ profile, onChange }: { profile: MemberProfile; onChange: (following: boolean, followers: number) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <Button
        variant={profile.isFollowing ? 'secondary' : 'primary'}
        aria-pressed={profile.isFollowing}
        aria-disabled={pending || undefined}
        onClick={async () => {
          if (pending) return
          setPending(true)
          setError(null)
          try {
            const r = await communityApi.follow(profile.member.id, !profile.isFollowing)
            onChange(r.following, r.followers)
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'That didn’t save. Please try again.')
          } finally {
            setPending(false)
          }
        }}
      >
        {pending ? 'Saving…' : profile.isFollowing ? 'Following' : 'Follow'}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

function FollowListDialog({ memberId, list, onClose }: { memberId: string; list: 'followers' | 'following'; onClose: () => void }) {
  const data = useQuery(`follow-list:${memberId}:${list}`, (signal) => communityApi.followList(memberId, list, 1, signal))
  const [extra, setExtra] = useState<{ members: MemberSummary[]; page: number; hasMore: boolean } | null>(null)
  const members = [...(data.data?.members ?? []), ...(extra?.members ?? [])]
  const hasMore = extra ? extra.hasMore : data.data?.hasMore
  return (
    <Dialog open onClose={onClose} title={list === 'followers' ? 'Followers' : 'Following'}>
      {data.status === 'error' ? (
        <p className="text-sm text-ink-muted">This list didn’t load.</p>
      ) : !data.data ? (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      ) : members.length === 0 ? (
        <p className="text-sm text-ink-muted">{list === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>
      ) : (
        <ul className="-my-2 max-h-[60vh] divide-y divide-line overflow-y-auto">
          {members.map((m) => (
            <li key={m.id}>
              <Link to={routes.communityMember(m.id)} onClick={onClose} className="flex items-center gap-3 py-2.5 hover:text-accent-ink">
                <Avatar name={m.name} url={m.avatarUrl} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{m.name}</span>
                  <span className="block truncate text-xs text-ink-muted">{m.career?.title ?? 'No path chosen yet'}</span>
                </span>
                {m.isFollowing && <span className="ml-auto text-xs text-ink-muted">Following</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={async () => {
            const page = (extra?.page ?? 1) + 1
            const next = await communityApi.followList(memberId, list, page)
            setExtra({ members: [...(extra?.members ?? []), ...next.members], page, hasMore: next.hasMore })
          }}
        >
          Show more
        </Button>
      )}
    </Dialog>
  )
}

/** A member's community profile: identity, follows, public portfolio details (if public) and their posts. */
export function MemberPage() {
  const { id = '' } = useParams()
  const profile = useQuery(`member:${id}`, (signal) => communityApi.member(id, signal))
  const posts = useQuery(`member-posts:${id}`, (signal) => communityApi.feed({ view: 'member', member: id }, signal))
  const [more, setMore] = useState<{ id: string; posts: PostSummary[]; page: number; hasMore: boolean } | null>(null)
  const [list, setList] = useState<'followers' | 'following' | null>(null)
  usePageTitle(profile.data?.member.name ?? 'Community member')

  if (profile.status === 'error')
    return (
      <PageShell>
        {profile.error.status === 404 ? (
          <div className="py-16 text-center">
            <h1 className="text-h3 font-semibold text-ink">Member not found</h1>
            <ButtonLink to={routes.communityHub} variant="secondary" className="mt-6">
              Back to the community
            </ButtonLink>
          </div>
        ) : (
          <LoadError title="This profile didn’t load" message={profile.error.message} onRetry={profile.retry} />
        )}
      </PageShell>
    )
  if (!profile.data || profile.data.member.id !== id)
    return (
      <PageShell>
        <p role="status" className="flex items-center gap-2 py-16 text-sm text-ink-muted">
          <Spinner /> Loading the profile…
        </p>
      </PageShell>
    )

  const p = profile.data
  const pub = p.publicProfile
  const extra = more?.id === id ? more : null
  const allPosts = [...(posts.data?.posts ?? []), ...(extra?.posts ?? [])]
  const hasMore = extra ? extra.hasMore : posts.data?.hasMore

  return (
    <PageShell>
      <div className="grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <Avatar name={p.member.name} url={p.member.avatarUrl} size="lg" />
          <h1 className="mt-4 text-[1.5rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{p.member.name}</h1>
          {pub?.headline && <p className="mt-1 text-[0.9375rem] text-ink">{pub.headline}</p>}
          <p className="mt-1 text-sm text-ink-muted">
            {p.member.career ? (
              <Link to={`${routes.communityHub}?career=${p.member.career.slug}`} className="hover:text-ink">
                {p.member.career.title}
              </Link>
            ) : (
              'No path chosen yet'
            )}
            {' · '}Joined {formatDate(p.member.joinedAt)}
          </p>
          <p className="mt-4 flex gap-4 text-sm">
            <button type="button" onClick={() => setList('followers')} className="text-ink-muted hover:text-ink">
              <span className="font-semibold text-ink tabular-nums">{p.counts.followers}</span> {p.counts.followers === 1 ? 'follower' : 'followers'}
            </button>
            <button type="button" onClick={() => setList('following')} className="text-ink-muted hover:text-ink">
              <span className="font-semibold text-ink tabular-nums">{p.counts.following}</span> following
            </button>
          </p>
          {p.followsYou && <p className="mt-2 text-xs text-ink-muted">Follows you</p>}
          <div className="mt-5">
            {p.isMe ? (
              <ButtonLink to={routes.editProfile} variant="secondary">
                Edit profile
              </ButtonLink>
            ) : (
              <>
                <FollowButton
                  profile={p}
                  onChange={(following, followers) => profile.replace({ ...p, isFollowing: following, counts: { ...p.counts, followers } })}
                />
                <PartnerButton memberId={p.member.id} name={p.member.name} />
              </>
            )}
          </div>

          {pub ? (
            <div className="mt-8 space-y-6 border-t border-line pt-6 text-sm">
              {pub.bio && <p className="leading-relaxed text-ink">{pub.bio}</p>}
              {pub.skills.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Skills">
                  {pub.skills.map((s) => (
                    <li key={s} className="rounded-md bg-sunken px-2 py-0.5 text-xs font-medium text-ink">
                      {s}
                    </li>
                  ))}
                </ul>
              )}
              <ul className="space-y-1.5">
                {pub.links.github && (
                  <li>
                    <a href={pub.links.github} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-ink hover:text-accent-ink">
                      GitHub <ExternalLink aria-hidden className="size-3.5" />
                    </a>
                  </li>
                )}
                {pub.links.linkedin && (
                  <li>
                    <a href={pub.links.linkedin} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-ink hover:text-accent-ink">
                      LinkedIn <ExternalLink aria-hidden className="size-3.5" />
                    </a>
                  </li>
                )}
                <li>
                  <Link to={routes.publicPortfolio(pub.handle)} className="font-medium text-ink hover:text-accent-ink">
                    Portfolio
                  </Link>
                </li>
              </ul>
            </div>
          ) : (
            p.isMe && (
              <p className="mt-8 border-t border-line pt-6 text-sm leading-relaxed text-ink-muted">
                Your bio, skills, links and projects only appear here when your portfolio is public.{' '}
                <Link to={routes.portfolio} className="font-medium text-ink underline underline-offset-2">
                  Portfolio settings
                </Link>
              </p>
            )
          )}
        </aside>

        <div className="min-w-0 space-y-10">
          {pub && pub.projects.length > 0 && (
            <section aria-labelledby="projects-title">
              <h2 id="projects-title" className="text-label font-medium text-ink-muted uppercase">
                Public projects
              </h2>
              <ul className="mt-3 grid gap-3 xl:grid-cols-2">
                {pub.projects.map((project) => (
                  <li key={project.id}>
                    <ProjectBlock project={project} repoUrl={null} liveUrl={null} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="posts-title">
            <h2 id="posts-title" className="text-label font-medium text-ink-muted uppercase">
              {p.isMe ? 'Your posts' : 'Posts'} · {plural(p.counts.posts, 'post')}
            </h2>
            {posts.status === 'error' ? (
              <LoadError className="mt-4" title="Posts didn’t load" message={posts.error.message} onRetry={posts.retry} />
            ) : !posts.data ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
                <Spinner /> Loading posts…
              </p>
            ) : allPosts.length === 0 ? (
              <EmptyState icon={MessagesSquare} title="No posts yet" className="mt-4" action={p.isMe ? <ButtonLink to={routes.communityNew}>Write your first post</ButtonLink> : undefined}>
                {p.isMe ? 'Ask a question, share an update or show something you built.' : `${p.member.name} hasn’t posted yet.`}
              </EmptyState>
            ) : (
              <>
                <ul className="mt-2 divide-y divide-line">
                  {allPosts.map((post) => (
                    <li key={post.id}>
                      <PostItem post={post} />
                    </li>
                  ))}
                </ul>
                {hasMore && (
                  <Button
                    variant="secondary"
                    className="mt-4"
                    onClick={async () => {
                      const page = (extra?.page ?? 1) + 1
                      const next = await communityApi.feed({ view: 'member', member: id, page })
                      setMore({ id, posts: [...(extra?.posts ?? []), ...next.posts], page, hasMore: next.hasMore })
                    }}
                  >
                    Show more posts
                  </Button>
                )}
              </>
            )}
          </section>
        </div>
      </div>
      {list && <FollowListDialog key={`${id}-${list}`} memberId={id} list={list} onClose={() => setList(null)} />}
    </PageShell>
  )
}
