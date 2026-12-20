import { Check, Copy } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { cn } from '@/lib/cn'
import { highlight, type TokenKind } from '@/lib/highlight'

/*
 * Renders the assistant's Markdown as React elements. Nothing is inserted as
 * HTML, so a reply can never inject markup or scripts. Supported: headings,
 * paragraphs, lists, block quotes, tables, fenced code, inline code, bold,
 * italic and http(s) links.
 */

const tokenClass: Record<TokenKind, string> = {
  comment: 'text-ink-muted italic',
  string: 'text-success',
  number: 'text-accent-ink',
  keyword: 'text-lavender-ink font-medium',
  literal: 'text-accent-ink',
  plain: '',
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function CopyButton({ text, label = 'Copy', className }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  return (
    <button
      type="button"
      onClick={async () => {
        setState((await copyText(text)) ? 'copied' : 'failed')
        window.setTimeout(() => setState('idle'), 1800)
      }}
      className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-ink/5 hover:text-ink', className)}
    >
      {state === 'copied' ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}</span>
    </button>
  )
}

function CodeFence({ language, source }: { language: string; source: string }) {
  return (
    <figure className="my-4 overflow-hidden rounded-lg bg-sunken ring-1 ring-line">
      <figcaption className="flex items-center justify-between border-b border-line py-1 pr-1 pl-4">
        <span className="text-[0.6875rem] font-medium tracking-wide text-ink-muted uppercase">{language || 'code'}</span>
        <CopyButton text={source} label="Copy code" />
      </figcaption>
      <pre className="overflow-x-auto px-4 py-3 text-[0.8125rem] leading-relaxed text-ink">
        <code className="font-mono">
          {highlight(source, language).map((t, i) =>
            t.kind === 'plain' ? (
              t.text
            ) : (
              <span key={i} className={tokenClass[t.kind]}>
                {t.text}
              </span>
            ),
          )}
        </code>
      </pre>
    </figure>
  )
}

const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : null)

/** Inline formatting: `code`, **bold**, *italic* / _italic_, [text](https://…) and bare URLs. */
function inline(text: string, keyPrefix = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  const pattern = /(`+)([^`]+?)\1|\*\*([^*]+?)\*\*|__([^_]+?)__|\*([^*\s][^*]*?)\*|(?<![\w])_([^_\s][^_]*?)_(?![\w])|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g
  let last = 0
  let n = 0
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = `${keyPrefix}-${n++}`
    const [whole, , code, bold, bold2, italic, italic2, linkText, linkUrl, bare] = m
    if (code !== undefined) out.push(<code key={key} className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[0.85em] text-ink ring-1 ring-line">{code}</code>)
    else if (bold ?? bold2) out.push(<strong key={key} className="font-semibold text-ink">{inline((bold ?? bold2)!, key)}</strong>)
    else if (italic ?? italic2) out.push(<em key={key}>{inline((italic ?? italic2)!, key)}</em>)
    else if (linkText !== undefined) {
      const href = safeUrl(linkUrl!)
      out.push(
        href ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-ink underline decoration-lavender-ink/50 underline-offset-2 hover:decoration-ink">
            {inline(linkText, key)}
          </a>
        ) : (
          linkText
        ),
      )
    } else if (bare)
      out.push(
        <a key={key} href={bare} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-ink underline decoration-lavender-ink/50 underline-offset-2">
          {bare}
        </a>,
      )
    else out.push(whole)
    last = m.index + whole.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

type Block =
  | { kind: 'code'; language: string; source: string }
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'rule' }
  | { kind: 'paragraph'; text: string }

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]!
    const fence = line.match(/^\s*(```|~~~)\s*([\w+#.-]*)/)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i]!.trim().startsWith(fence[1]!)) body.push(lines[i++]!)
      i++ // closing fence (or end of text, for a reply cut short)
      blocks.push({ kind: 'code', language: fence[2] ?? '', source: body.join('\n') })
      continue
    }
    if (!line.trim()) {
      i++
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1]!.length, text: heading[2]!.replace(/\s#+$/, '') })
      i++
      continue
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ kind: 'rule' })
      i++
      continue
    }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1]!)) {
      const head = splitRow(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i]!.includes('|') && lines[i]!.trim()) rows.push(splitRow(lines[i++]!))
      blocks.push({ kind: 'table', head, rows })
      continue
    }
    const listItem = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/
    const first = line.match(listItem)
    if (first) {
      const ordered = first[2] !== undefined
      const items: string[] = []
      while (i < lines.length) {
        const m = lines[i]!.match(listItem)
        if (m && (m[2] !== undefined) === ordered) {
          items.push(m[3]!)
          i++
        } else if (lines[i]!.trim() && /^\s{2,}\S/.test(lines[i]!) && items.length) {
          items[items.length - 1] += ` ${lines[i]!.trim()}`
          i++
        } else break
      }
      blocks.push({ kind: 'list', ordered, start: ordered ? Number(first[2]) : 1, items })
      continue
    }
    if (line.startsWith('>')) {
      const body: string[] = []
      while (i < lines.length && lines[i]!.startsWith('>')) body.push(lines[i++]!.replace(/^>\s?/, ''))
      blocks.push({ kind: 'quote', text: body.join(' ') })
      continue
    }
    const body: string[] = []
    while (i < lines.length && lines[i]!.trim() && !/^(#{1,6}\s|\s*```|\s*~~~|>|\s*(?:[-*+]|\d+[.)])\s)/.test(lines[i]!)) body.push(lines[i++]!)
    if (body.length === 0) body.push(lines[i++]!)
    blocks.push({ kind: 'paragraph', text: body.join('\n') })
  }
  return blocks
}

const headingClass = ['', 'text-lg', 'text-[1.0625rem]', 'text-base', 'text-base', 'text-sm', 'text-sm']

export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('text-[0.9375rem] leading-relaxed text-ink [&>*:first-child]:mt-0', className)}>
      {parseBlocks(text).map((b, i) => {
        const key = `b${i}`
        switch (b.kind) {
          case 'code':
            return <CodeFence key={key} language={b.language} source={b.source} />
          case 'heading': {
            const Tag = `h${Math.min(b.level + 2, 6)}` as 'h3'
            return (
              <Tag key={key} className={cn('mt-5 mb-2 font-semibold text-ink', headingClass[b.level])}>
                {inline(b.text, key)}
              </Tag>
            )
          }
          case 'list': {
            const Tag = b.ordered ? 'ol' : 'ul'
            return (
              <Tag key={key} start={b.ordered && b.start !== 1 ? b.start : undefined} className={cn('my-3 space-y-1.5 pl-6', b.ordered ? 'list-decimal' : 'list-disc marker:text-lavender-ink')}>
                {b.items.map((item, j) => (
                  <li key={j} className="pl-1">
                    {inline(item, `${key}-${j}`)}
                  </li>
                ))}
              </Tag>
            )
          }
          case 'quote':
            return (
              <blockquote key={key} className="my-3 border-l-2 border-lavender pl-4 text-ink-muted">
                {inline(b.text, key)}
              </blockquote>
            )
          case 'table':
            return (
              <div key={key} className="my-4 overflow-x-auto rounded-lg ring-1 ring-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-sunken">
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j} className="px-3 py-2 font-semibold text-ink">
                          {inline(h, `${key}-h${j}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, j) => (
                          <td key={j} className="px-3 py-2 align-top">
                            {inline(cell, `${key}-${r}-${j}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'rule':
            return <hr key={key} className="my-5 border-line" />
          default:
            return (
              <p key={key} className="my-3 whitespace-pre-line">
                {inline(b.text, key)}
              </p>
            )
        }
      })}
    </div>
  )
}
