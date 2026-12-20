import { cn } from '@/lib/cn'

/** A question's code snippet, shown as plain monospace text (scrolls sideways on small screens). */
export function CodeBlock({ code, className }: { code: { language: string; source: string }; className?: string }) {
  return (
    <figure className={cn('overflow-hidden rounded-xl bg-sunken ring-1 ring-line', className)}>
      <figcaption className="border-b border-line px-4 py-1.5 text-[0.6875rem] font-medium tracking-wide text-ink-muted uppercase">{code.language}</figcaption>
      <pre className="overflow-x-auto px-4 py-3 text-[0.8125rem] leading-relaxed text-ink">
        <code className="font-mono">{code.source}</code>
      </pre>
    </figure>
  )
}
