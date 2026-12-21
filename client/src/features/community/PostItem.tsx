import { Check, ExternalLink, GitBranch, MessageSquare } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/config/site'
import { cn } from '@/lib/cn'
import { ImageGallery } from './attachments/ImageGallery'
import { plural } from './meta'
import { AuthorLine, BookmarkButton, TagList, TypeLabel } from './PostParts'
import type { PostSummary, SharedProject } from './types'

const totalReactions = (p: PostSummary) => p.reactions.helpful + p.reactions.insightful + p.reactions.celebrate

/** A project attached to a post: thumbnail, title, stack and links. */
export function ProjectBlock({ project, repoUrl, liveUrl, compact }: { project: SharedProject | null; repoUrl: string | null; liveUrl: string | null; compact?: boolean }) {
  const repo = project?.repoUrl ?? repoUrl
  const live = project?.liveUrl ?? liveUrl
  if (!project && !repo && !live) return null
  return (
    <div className={cn('flex gap-4 rounded-lg bg-sunken/70 p-3 ring-1 ring-line', compact ? 'items-center' : 'items-start')}>
      {project?.imageUrl && (
        <img src={project.imageUrl} alt="" loading="lazy" className={cn('shrink-0 rounded-md object-cover ring-1 ring-line', compact ? 'h-14 w-20' : 'h-24 w-36')} />
      )}
      <div className="min-w-0 flex-1">
        {project && (
          <>
            <p className="truncate text-sm font-semibold text-ink">{project.title}</p>
            {!compact && project.description && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{project.description}</p>}
            {project.technologies.length > 0 && <p className="mt-1 truncate text-xs text-ink-muted">{project.technologies.join(' · ')}</p>}
          </>
        )}
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
          {repo && (
            <a href={repo} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-ink hover:text-accent-ink">
              <GitBranch aria-hidden className="size-3.5" /> Repository
            </a>
          )}
          {live && (
            <a href={live} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-ink hover:text-accent-ink">
              <ExternalLink aria-hidden className="size-3.5" /> Live site
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

function Footer({ post }: { post: PostSummary }) {
  const reactions = totalReactions(post)
  return (
    <div className="mt-3 flex items-center gap-4 text-[0.8125rem] text-ink-muted">
      <Link to={`${routes.communityPost(post.id)}#replies`} className="inline-flex items-center gap-1.5 hover:text-ink">
        <MessageSquare aria-hidden className="size-4" />
        {post.type === 'question' ? plural(post.commentCount, 'answer') : plural(post.commentCount, 'reply', 'replies')}
      </Link>
      {reactions > 0 && <span>{plural(reactions, 'reaction')}</span>}
      {post.career && (
        <Link to={`${routes.communityHub}?career=${post.career.slug}`} className="hidden truncate hover:text-ink sm:inline">
          {post.career.title}
        </Link>
      )}
      <BookmarkButton id={post.id} bookmarked={post.bookmarked} className="ml-auto" />
    </div>
  )
}

const titleLink = (post: PostSummary, className?: string) => (
  <Link to={routes.communityPost(post.id)} className={cn('text-ink after:absolute after:inset-0 hover:text-accent-ink', className)}>
    {post.title}
  </Link>
)

/**
 * One post in a feed. Questions lead with their answer state, showcases with
 * the project, learning updates with the person; discussions and advice with
 * the title. The whole row is clickable; inner links stay on top.
 */
export function PostItem({ post }: { post: PostSummary }) {
  const held = post.status !== 'visible'
  const body = (
    <>
      {held && <p className="relative mb-2 text-xs font-medium text-danger">{post.status === 'hidden' ? 'Hidden while it is reviewed. Only you can see it.' : 'Removed by a moderator.'}</p>}
      {post.type === 'question' ? (
        <div className="flex gap-4">
          <div
            className={cn(
              'hidden w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-lg py-2 text-center sm:flex',
              post.answered ? 'bg-success/10 text-success ring-1 ring-success/30' : 'text-ink-muted ring-1 ring-line',
            )}
          >
            {post.answered ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <span className="text-lg leading-none font-semibold text-ink tabular-nums">{post.commentCount}</span>}
            <span className="mt-1 text-[0.6875rem]">{post.answered ? 'Answered' : post.commentCount === 1 ? 'answer' : 'answers'}</span>
          </div>
          <div className="min-w-0 flex-1">
            <TypeLabel type="question" />
            {post.answered && <span className="ml-2 text-xs font-medium text-success sm:hidden">Answered</span>}
            <h3 className="mt-1 text-[1.0625rem] leading-snug font-semibold">{titleLink(post)}</h3>
            <p className="mt-1 line-clamp-2 text-[0.9375rem] leading-relaxed text-ink-muted">{post.excerpt}</p>
            <div className="relative mt-3 flex flex-wrap items-center justify-between gap-3">
              <AuthorLine author={post.author} at={post.createdAt} />
              <TagList tags={post.tags} />
            </div>
          </div>
        </div>
      ) : post.type === 'update' ? (
        <>
          <div className="relative">
            <AuthorLine author={post.author} at={post.createdAt} size="md" />
          </div>
          <p className="mt-3 text-[1rem] leading-relaxed text-ink">
            <TypeLabel type="update" className="mr-2" />
            {titleLink(post, 'font-semibold')}
          </p>
          <p className="mt-1 line-clamp-3 text-[0.9375rem] leading-relaxed text-ink-muted">{post.excerpt}</p>
          {post.project && (
            <div className="relative mt-3">
              <ProjectBlock project={post.project} repoUrl={null} liveUrl={null} compact />
            </div>
          )}
        </>
      ) : post.type === 'showcase' ? (
        <>
          <TypeLabel type="showcase" />
          <h3 className="mt-1 text-[1.0625rem] leading-snug font-semibold">{titleLink(post)}</h3>
          <div className="relative mt-3">
            <ProjectBlock project={post.project} repoUrl={post.repoUrl} liveUrl={post.liveUrl} />
          </div>
          <p className="mt-3 line-clamp-2 text-[0.9375rem] leading-relaxed text-ink-muted">{post.excerpt}</p>
          <div className="relative mt-3">
            <AuthorLine author={post.author} at={post.createdAt} />
          </div>
        </>
      ) : (
        <>
          <div className="relative flex items-center justify-between gap-3">
            <AuthorLine author={post.author} at={post.createdAt} />
            <TypeLabel type={post.type} className="shrink-0" />
          </div>
          <h3 className="mt-3 text-[1.0625rem] leading-snug font-semibold">{titleLink(post)}</h3>
          <p className="mt-1 line-clamp-3 text-[0.9375rem] leading-relaxed text-ink-muted">{post.excerpt}</p>
          <TagList tags={post.tags} className="relative mt-3" />
        </>
      )}
      {post.images?.length > 0 && <ImageGallery images={post.images} size="feed" label={`Image attached to “${post.title}”`} className="relative mt-3" />}
      <div className="relative">
        <Footer post={post} />
      </div>
    </>
  )
  return <article className={cn('relative px-1 py-5 sm:px-2', held && 'opacity-75')}>{body}</article>
}
