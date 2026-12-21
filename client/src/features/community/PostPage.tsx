import { Flag, Link2, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Markdown } from '@/components/Markdown'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Breadcrumbs } from '@/components/ui/Feedback'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { LoadError } from '@/features/careers/LoadError'
import { PageShell } from '@/features/dashboard/PageShell'
import { ApiError } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { communityApi } from './communityApi'
import { plural } from './meta'
import { ProjectBlock } from './PostItem'
import { AuthorLine, BookmarkButton, ReactionBar, TagList, TypeLabel } from './PostParts'
import { ReportDialog } from './ReportDialog'
import { ReplyBox, Thread } from './Thread'
import { ImageGallery } from './attachments/ImageGallery'

export function PostPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const post = useQuery(`post:${id}`, (signal) => communityApi.post(id, signal))
  const comments = useQuery(`comments:${id}`, (signal) => communityApi.comments(id, signal))
  const [reporting, setReporting] = useState<{ type: 'post' | 'comment'; id: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  usePageTitle(post.data?.post.title ?? 'Community post')

  if (post.status === 'error')
    return (
      <PageShell>
        {post.error.status === 404 ? (
          <div className="py-16 text-center">
            <h1 className="text-h3 font-semibold text-ink">This post isn’t available</h1>
            <p className="mt-2 text-ink-muted">It may have been deleted by its author or removed by a moderator.</p>
            <ButtonLink to={routes.communityHub} variant="secondary" className="mt-6">
              Back to the community
            </ButtonLink>
          </div>
        ) : (
          <LoadError title="This post didn’t load" message={post.error.message} onRetry={post.retry} />
        )}
      </PageShell>
    )
  if (!post.data || post.data.post.id !== id)
    return (
      <PageShell>
        <p role="status" className="flex items-center gap-2 py-16 text-sm text-ink-muted">
          <Spinner /> Loading the post…
        </p>
      </PageShell>
    )

  const p = post.data.post
  const open = p.status === 'visible'
  const replace = (next: typeof p) => post.replace({ post: next })

  return (
    <PageShell>
      <div className="mx-auto max-w-[46rem]">
        <Breadcrumbs
          items={[
            { label: 'Community', to: routes.communityHub },
            ...(p.career ? [{ label: p.career.title, to: `${routes.communityHub}?career=${p.career.slug}` }] : []),
            { label: p.title.length > 40 ? `${p.title.slice(0, 40)}…` : p.title },
          ]}
        />

        {!open && (
          <FormAlert tone="error" title={p.status === 'hidden' ? 'Hidden from the community' : 'Removed by a moderator'} className="mt-6">
            {p.moderationNote ?? 'Only you and the moderators can see this post.'}
          </FormAlert>
        )}

        <article className="mt-6">
          <TypeLabel type={p.type} />
          {p.type === 'question' && p.answered && <span className="ml-2 text-xs font-medium text-success">Answered</span>}
          <h1 className="mt-2 text-[1.625rem] leading-tight font-semibold tracking-[-0.02em] text-ink md:text-[1.875rem]">{p.title}</h1>
          <AuthorLine author={p.author} at={p.createdAt} edited={p.editedAt} size="md" className="mt-4" />
          {(p.project || p.repoUrl || p.liveUrl) && (
            <div className="mt-6">
              <ProjectBlock project={p.project} repoUrl={p.repoUrl} liveUrl={p.liveUrl} />
            </div>
          )}
          <Markdown text={p.body} className="mt-6 break-words" />
          <ImageGallery images={p.images ?? []} label={`Image attached to ${p.author.name}’s post`} className="mt-6" />
          <TagList tags={p.tags} className="mt-6" />

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
            <ReactionBar target="post" id={p.id} reactions={p.reactions} mine={p.myReactions} own={p.isMine || !open} />
            <div className="flex items-center gap-1 text-[0.8125rem] text-ink-muted">
              {open && <BookmarkButton id={p.id} bookmarked={p.bookmarked} />}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href)
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1800)
                  } catch {
                    setCopied(false)
                  }
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 hover:text-ink"
              >
                <Link2 aria-hidden className="size-4" />
                <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
              </button>
              {p.isMine ? (
                <>
                  {p.status !== 'removed' && (
                    <Link to={routes.communityEdit(p.id)} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 hover:text-ink">
                      <Pencil aria-hidden className="size-4" /> Edit
                    </Link>
                  )}
                  <button type="button" onClick={() => setDeleting(true)} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 hover:text-danger">
                    <Trash2 aria-hidden className="size-4" /> Delete
                  </button>
                </>
              ) : (
                open && (
                  <button type="button" onClick={() => setReporting({ type: 'post', id: p.id })} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 hover:text-ink">
                    <Flag aria-hidden className="size-4" /> Report
                  </button>
                )
              )}
            </div>
          </div>
        </article>

        <section id="replies" aria-labelledby="replies-title" className="mt-8 scroll-mt-20">
          <h2 id="replies-title" className="font-semibold text-ink">
            {p.type === 'question' ? plural(p.commentCount, 'answer') : plural(p.commentCount, 'reply', 'replies')}
          </h2>
          {comments.status === 'error' ? (
            <LoadError className="mt-4" title="Replies didn’t load" message={comments.error.message} onRetry={comments.retry} />
          ) : !comments.data ? (
            <p role="status" className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
              <Spinner /> Loading replies…
            </p>
          ) : (
            <>
              {comments.data.comments.length === 0 ? (
                <p className="mt-2 text-sm text-ink-muted">{p.type === 'question' ? 'No answers yet. If you know, help out.' : 'No replies yet. Start the conversation.'}</p>
              ) : (
                <Thread
                  comments={comments.data.comments}
                  post={p}
                  canReply={open}
                  onChange={(next) => {
                    comments.replace(next)
                    replace({ ...p, commentCount: next.total })
                    post.retry()
                  }}
                  onAccept={async (commentId) => {
                    const { post: next } = await communityApi.accept(p.id, commentId)
                    replace(next)
                    comments.retry()
                  }}
                  onReport={(cid) => setReporting({ type: 'comment', id: cid })}
                />
              )}
              {open ? (
                <div className="mt-6 border-t border-line pt-6">
                  <ReplyBox
                    label={p.type === 'question' ? 'Write an answer' : 'Write a reply'}
                    submitLabel={p.type === 'question' ? 'Post answer' : 'Post reply'}
                    onSubmit={async (input) => {
                      const next = await communityApi.comment(p.id, input, null)
                      comments.replace(next)
                      post.retry()
                    }}
                  />
                </div>
              ) : (
                <p className="mt-6 text-sm text-ink-muted">Replies are closed while this post is under review.</p>
              )}
            </>
          )}
        </section>
      </div>

      {reporting && <ReportDialog open onClose={() => setReporting(null)} targetType={reporting.type} targetId={reporting.id} />}
      <Dialog open={deleting} onClose={() => setDeleting(false)} title="Delete this post?" description="The post, its replies and reactions will be deleted. This can’t be undone.">
        {deleteError && (
          <FormAlert tone="error" className="mb-4">
            {deleteError}
          </FormAlert>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setDeleting(false)}>
            Keep it
          </Button>
          <Button
            onClick={async () => {
              try {
                await communityApi.remove(p.id)
                navigate(routes.communityHub, { replace: true, state: { notice: 'Your post was deleted.' } })
              } catch (err) {
                setDeleteError(err instanceof ApiError ? err.message : 'The post could not be deleted.')
              }
            }}
          >
            Delete post
          </Button>
        </div>
      </Dialog>
    </PageShell>
  )
}
