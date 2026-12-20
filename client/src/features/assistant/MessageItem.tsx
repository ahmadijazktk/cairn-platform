import { cn } from '@/lib/cn'
import { CopyButton, Markdown } from '@/components/Markdown'
import { type Message, modeLabels } from './types'

/** One turn in the transcript. Replies show which of the learner's CAIRN data they used. */
export function MessageItem({ message }: { message: Pick<Message, 'role' | 'content' | 'mode' | 'contextUsed' | 'truncated'> & { pending?: boolean } }) {
  if (message.role === 'user') {
    return (
      <div className={cn('border-l-2 border-lavender py-1 pl-4', message.pending && 'opacity-70')}>
        <p className="text-xs font-medium text-ink-muted">
          You{message.mode !== 'general' && <span className="font-normal"> · {modeLabels[message.mode].label}</span>}
        </p>
        <p className="mt-1 text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap text-ink">{message.content}</p>
      </div>
    )
  }
  return (
    <article className="rounded-xl bg-surface px-5 py-4 ring-1 ring-line">
      <p className="text-xs font-medium text-ink-muted">Assistant</p>
      <Markdown text={message.content} className="mt-2 break-words" />
      {message.truncated && (
        <p className="mt-3 text-sm text-ink-muted">This reply reached the length limit and was cut short. Ask it to continue if you need the rest.</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2">
        <CopyButton text={message.content} label="Copy reply" className="-ml-2" />
        {message.contextUsed.length > 0 && (
          <p className="text-xs text-ink-muted">
            <span className="font-medium">Used from your CAIRN data:</span> {message.contextUsed.join(' · ')}
          </p>
        )}
      </div>
    </article>
  )
}
