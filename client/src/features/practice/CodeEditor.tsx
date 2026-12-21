import { type KeyboardEvent, useRef } from 'react'
import { cn } from '@/lib/cn'
import { highlight, tokenClass } from '@/lib/highlight'

function Tokens({ source, language }: { source: string; language: string }) {
  return (
    <>
      {highlight(source, language).map((t, i) =>
        t.kind === 'plain' ? (
          t.text
        ) : (
          <span key={i} className={tokenClass[t.kind]}>
            {t.text}
          </span>
        ),
      )}
    </>
  )
}

const codeText = 'font-mono text-[0.8125rem] leading-[1.6rem] [tab-size:2] whitespace-pre'

/** Read-only, highlighted code with a language label. Scrolls sideways on small screens. */
export function CodeView({ source, language, label, className }: { source: string; language: string | null; label?: string; className?: string }) {
  return (
    <figure className={cn('overflow-hidden rounded-lg bg-sunken ring-1 ring-line', className)}>
      <figcaption className="border-b border-line px-4 py-1.5 text-[0.6875rem] font-medium tracking-wide text-ink-muted uppercase">{label ?? (language || 'code')}</figcaption>
      <pre className={cn('overflow-x-auto px-4 py-3 text-ink', codeText)}>
        <code>
          <Tokens source={source} language={language ?? ''} />
        </code>
      </pre>
    </figure>
  )
}

const INDENT = '  '

/**
 * A code editor: a real textarea (so typing, selection, undo, mobile keyboards
 * and screen readers all behave natively) laid over a highlighted copy of the
 * same text. Tab indents, Shift+Tab outdents, Enter keeps the indentation;
 * Escape then Tab leaves the editor, so keyboard users are never trapped.
 */
export function CodeEditor({
  value,
  onChange,
  language,
  label,
  readOnly,
  id,
  describedBy,
}: {
  value: string
  onChange: (value: string) => void
  language: string | null
  label: string
  readOnly?: boolean
  id?: string
  describedBy?: string
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const layer = useRef<HTMLPreElement>(null)
  const gutter = useRef<HTMLDivElement>(null)
  const tabLeaves = useRef(false)
  const lines = value.split('\n').length

  const sync = () => {
    const el = area.current
    if (!el) return
    if (layer.current) layer.current.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`
    if (gutter.current) gutter.current.style.transform = `translateY(${-el.scrollTop}px)`
  }

  /** Replaces the selection, keeping native undo where the browser supports it. */
  const insert = (text: string, start: number, end: number, caretStart: number, caretEnd = caretStart) => {
    const el = area.current!
    el.focus()
    el.setSelectionRange(start, end)
    const ok = typeof document.execCommand === 'function' && document.execCommand('insertText', false, text)
    if (!ok) onChange(value.slice(0, start) + text + value.slice(end))
    requestAnimationFrame(() => el.setSelectionRange(caretStart, caretEnd))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return
    const el = e.currentTarget
    const { selectionStart: start, selectionEnd: end } = el
    if (e.key === 'Escape') {
      tabLeaves.current = true
      return
    }
    if (e.key === 'Tab') {
      if (tabLeaves.current) {
        tabLeaves.current = false
        return
      }
      e.preventDefault()
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      if (start === end && !e.shiftKey) return insert(INDENT, start, end, start + INDENT.length)
      // Indent or outdent every selected line.
      const block = value.slice(lineStart, end)
      const changed = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, INDENT)
      const firstShift = e.shiftKey ? -(block.match(/^ {1,2}/)?.[0].length ?? 0) : INDENT.length
      return insert(changed, lineStart, end, Math.max(lineStart, start + firstShift), end + (changed.length - block.length))
    }
    tabLeaves.current = false
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const indent = value.slice(lineStart, start).match(/^\s*/)?.[0] ?? ''
      const extra = /[{[(:]\s*$/.test(value.slice(lineStart, start)) ? INDENT : ''
      const text = `\n${indent}${extra}`
      return insert(text, start, end, start + text.length)
    }
  }

  return (
    <div className="overflow-hidden rounded-lg bg-sunken ring-1 ring-line focus-within:ring-2 focus-within:ring-lavender">
      <div className="flex items-center justify-between border-b border-line px-4 py-1.5">
        <span className="text-[0.6875rem] font-medium tracking-wide text-ink-muted uppercase">{language || 'code'}</span>
        {!readOnly && <span className="hidden text-[0.6875rem] text-ink-muted sm:inline">Tab indents · Esc then Tab leaves the editor</span>}
      </div>
      <div className="relative flex h-[clamp(14rem,44vh,30rem)]">
        <div aria-hidden className="relative w-10 shrink-0 overflow-hidden border-r border-line bg-ink/[0.025] select-none">
          <div ref={gutter} className={cn('py-3 pr-2 text-right text-ink-muted/70', codeText)}>
            {Array.from({ length: lines }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        </div>
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <pre ref={layer} aria-hidden className={cn('pointer-events-none absolute top-0 left-0 min-w-full px-4 py-3 text-ink', codeText)}>
            <Tokens source={value} language={language ?? ''} />
            {/* Keeps a final empty line the same height as the textarea's. */}
            {'\n'}
          </pre>
          <textarea
            ref={area}
            id={id}
            aria-label={label}
            aria-describedby={describedBy}
            value={value}
            readOnly={readOnly}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            onScroll={sync}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            className={cn('absolute inset-0 resize-none overflow-auto bg-transparent px-4 py-3 text-transparent caret-ink outline-none selection:bg-lavender/35', codeText)}
          />
        </div>
      </div>
    </div>
  )
}
