import { Check, CornerDownRight, Flag, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Markdown } from '@/components/Markdown'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert } from '@/components/ui/Form'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { communityApi } from './communityApi'
import { AuthorLine, ReactionBar } from './PostParts'
import type { Comment, Post } from './types'

type CommentsResult = { comments: Comment[]; total: number }

/** A small Markdown text box for replies. */
export function ReplyBox({ label, initial = '', submitLabel, onSubmit, onCancel, autoFocus }: { label: string; initial?: string; submitLabel: string; onSubmit: (body: string) => Promise<void>; onCancel?: () => void; autoFocus?: boolean }) {
  const [body, setBody] = useState(initial)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const id = `reply-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (pending || body.trim().length < 2) {
          if (body.trim().length < 2) setError('Write a little more first.')
          return
        }
        setPending(true)
        setError(null)
        try {
          await onSubmit(body.trim())
          setBody('')
        } catch (err) {
          setError(err instanceof ApiError ? (err.fieldErrors.body ?? err.message) : 'Your reply didn’t send. Please try again.')
        } finally {
          setPending(false)
        }
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={5000}
        rows={3}
        autoFocus={autoFocus}
        placeholder={label}
        className="block min-h-20 w-full resize-y rounded-lg bg-surface px-3.5 py-2.5 text-[0.9375rem] leading-relaxed text-ink ring-1 ring-line-strong outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-lavender-ink"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">Markdown works: `code`, ```code blocks```, **bold**, lists and links.</p>
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" size="sm" aria-disabled={pending || undefined}>
            {pending ? 'Sending…' : submitLabel}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  )
}

interface ItemProps {
  comment: Comment
  post: Post
  canReply: boolean
  onChange: (r: CommentsResult) => void
  onAccept: (commentId: string | null) => Promise<void>
  onReport: (id: string) => void
}

function CommentItem({ comment, post, canReply, onChange, onAccept, onReport }: ItemProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'reply'>('view')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isQuestion = post.type === 'question'

  if (comment.placeholder || !comment.author || comment.body === null) {
    return (
      <p className="py-3 text-sm text-ink-muted italic">
        {comment.placeholder === 'deleted' ? 'This reply was deleted by its author.' : comment.placeholder === 'removed' ? 'This reply was removed by a moderator.' : 'This reply is hidden while a moderator reviews it.'}
      </p>
    )
  }

  return (
    <div className={cn('py-4', comment.accepted && '-mx-3 rounded-lg bg-success/6 px-3 ring-1 ring-success/25')}>
      <div className="flex items-start justify-between gap-3">
        <AuthorLine author={comment.author} at={comment.createdAt} edited={comment.editedAt} />
        {comment.accepted && (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-success">
            <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> Accepted answer
          </span>
        )}
      </div>
      {comment.status !== 'visible' && <p className="mt-2 text-xs font-medium text-danger">{comment.status === 'hidden' ? 'Hidden while it is reviewed. Only you can see it.' : 'Removed by a moderator.'}</p>}
      {mode === 'edit' ? (
        <div className="mt-3">
          <ReplyBox
            label="Edit your reply"
            initial={comment.body}
            submitLabel="Save"
            autoFocus
            onCancel={() => setMode('view')}
            onSubmit={async (body) => {
              onChange(await communityApi.editComment(comment.id, body))
              setMode('view')
            }}
          />
        </div>
      ) : (
        <div className="mt-2 pl-[2.625rem]">
          {comment.replyTo && <p className="mb-1 text-xs text-ink-muted">Replying to {comment.replyTo.name}</p>}
          <Markdown text={comment.body} className="break-words [&_p]:my-2" />
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ReactionBar target="comment" id={comment.id} reactions={comment.reactions} mine={comment.myReactions} own={comment.isMine} compact />
            <div className="flex flex-wrap items-center gap-1 text-[0.8125rem] text-ink-muted">
              {canReply && (
                <button type="button" onClick={() => setMode('reply')} className="inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-ink/5 hover:text-ink">
                  <CornerDownRight aria-hidden className="size-3.5" /> Reply
                </button>
              )}
              {isQuestion && post.isMine && !comment.isMine && comment.status === 'visible' && (
                <button
                  type="button"
                  onClick={() => void onAccept(comment.accepted ? null : comment.id).catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'That didn’t save.'))}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-ink/5 hover:text-ink"
                >
                  <Check aria-hidden className="size-3.5" /> {comment.accepted ? 'Unmark answer' : 'Mark as answer'}
                </button>
              )}
              {comment.isMine ? (
                <>
                  <button type="button" onClick={() => setMode('edit')} className="inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-ink/5 hover:text-ink">
                    <Pencil aria-hidden className="size-3.5" /> Edit
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-ink/5 hover:text-danger">
                    <Trash2 aria-hidden className="size-3.5" /> Delete
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => onReport(comment.id)} className="inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-ink/5 hover:text-ink">
                  <Flag aria-hidden className="size-3.5" /> Report
                </button>
              )}
            </div>
          </div>
          {error && (
            <p role="alert" className="mt-1 text-sm text-danger">
              {error}
            </p>
          )}
          {mode === 'reply' && (
            <div className="mt-3">
              <ReplyBox
                label={`Reply to ${comment.author.name}`}
                submitLabel="Reply"
                autoFocus
                onCancel={() => setMode('view')}
                onSubmit={async (body) => {
                  onChange(await communityApi.comment(post.id, body, comment.id))
                  setMode('view')
                }}
              />
            </div>
          )}
        </div>
      )}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete your reply?" description="It will be removed from the conversation. This can’t be undone.">
        {error && (
          <FormAlert tone="error" className="mb-4">
            {error}
          </FormAlert>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Keep it
          </Button>
          <Button
            onClick={async () => {
              try {
                onChange(await communityApi.deleteComment(comment.id))
                setConfirmDelete(false)
              } catch (err) {
                setError(err instanceof ApiError ? err.message : 'The reply could not be deleted.')
              }
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

/** Top-level replies with their answers indented beneath. The accepted answer is listed first. */
export function Thread(props: Omit<ItemProps, 'comment'> & { comments: Comment[] }) {
  const { comments, ...rest } = props
  const ordered = [...comments].sort((a, b) => Number(b.accepted) - Number(a.accepted))
  return (
    <ol className="divide-y divide-line">
      {ordered.map((c) => (
        <li key={c.id}>
          <CommentItem comment={c} {...rest} />
          {c.replies && c.replies.length > 0 && (
            <ol className="mb-3 ml-4 divide-y divide-line border-l-2 border-line pl-4 sm:ml-[2.625rem]">
              {c.replies.map((r) => (
                <li key={r.id}>
                  <CommentItem comment={r} {...rest} />
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ol>
  )
}
