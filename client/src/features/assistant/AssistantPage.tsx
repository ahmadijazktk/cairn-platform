import { History, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { routes } from '@/config/site'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { aiApi } from './aiApi'
import { assistantApi } from './assistantApi'
import { Composer } from './Composer'
import { ConversationList } from './ConversationList'
import { MessageItem } from './MessageItem'
import { type AssistantMode, assistantModes, type Conversation, type ConversationContext, type Message } from './types'

interface Thread {
  conversation: Conversation
  messages: Message[]
}

const isMode = (v: string | null): v is AssistantMode => assistantModes.includes(v as AssistantMode)

/**
 * The learning assistant: saved conversations on the left, the transcript and
 * composer on the right. A new conversation is only created when the first
 * message is sent, carrying the context it was opened from (a topic, quiz
 * attempt or project).
 */
export function AssistantPage() {
  const { id = null } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const list = useQuery('assistant-conversations', (signal) => assistantApi.list(signal))
  const status = useQuery('ai-status', (signal) => aiApi.status(signal))
  const [thread, setThread] = useState<Thread | null>(null)
  const [failed, setFailed] = useState<{ id: string; error: ApiError } | null>(null)
  const [pending, setPending] = useState<{ content: string; mode: AssistantMode } | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notConfigured, setNotConfigured] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  // The context a new conversation starts with, from the link that opened the assistant.
  const startContext: Partial<ConversationContext> = {
    career: params.get('career'),
    topicKey: params.get('topic'),
    projectSlug: params.get('project'),
    quizAttemptId: params.get('quizAttempt'),
  }
  const startMode = isMode(params.get('mode')) ? (params.get('mode') as AssistantMode) : 'general'
  const [mode, setMode] = useState<AssistantMode>(startMode)
  const [draft, setDraft] = useState(params.get('prompt') ?? '')

  const current = thread && thread.conversation.id === id ? thread : null
  const loadError = failed && failed.id === id ? failed.error : null
  usePageTitle(current ? current.conversation.title : 'Learning assistant')

  // Load the conversation in the URL, unless it is the one already on screen.
  useEffect(() => {
    if (!id || thread?.conversation.id === id) return
    const controller = new AbortController()
    assistantApi.get(id, controller.signal).then(
      (data) => {
        setThread(data)
        setMode(data.conversation.mode)
      },
      (err: unknown) => {
        if (!controller.signal.aborted) setFailed({ id, error: err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', 'This conversation didn’t load.') })
      },
    )
    return () => controller.abort()
  }, [id, thread?.conversation.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [current?.messages.length, pending, id])

  const refs = current?.conversation.context ?? startContext
  const suggestions = useQuery(
    !id ? `suggestions:${refs.career ?? ''}:${refs.topicKey ?? ''}:${refs.projectSlug ?? ''}:${refs.quizAttemptId ?? ''}` : null,
    (signal) => assistantApi.suggestions({ career: refs.career ?? undefined, topic: refs.topicKey ?? undefined, project: refs.projectSlug ?? undefined, quizAttempt: refs.quizAttemptId ?? undefined }, signal),
  )

  const ai = status.data
  const unavailable = notConfigured || ai?.available === false
  const allowance = ai?.available ? ai.assistant : null

  function upsertConversation(c: Conversation) {
    const others = (list.data?.conversations ?? []).filter((x) => x.id !== c.id)
    list.replace({ conversations: [c, ...others] })
  }

  async function send(content: string) {
    if (pending) return
    setPending({ content, mode })
    setSendError(null)
    setDraft('')
    try {
      let conversation = current?.conversation
      if (!conversation) {
        const context = Object.fromEntries(Object.entries(startContext).filter(([, v]) => v)) as Partial<ConversationContext>
        conversation = (await assistantApi.create({ mode, context })).conversation
      }
      const result = await assistantApi.send(conversation.id, content, mode)
      const next = { conversation: result.conversation, messages: [...(current?.messages ?? []), ...result.messages] }
      setThread(next)
      upsertConversation(result.conversation)
      if (result.conversation.id !== id) navigate(routes.assistantConversation(result.conversation.id), { replace: !id })
      status.retry()
    } catch (err) {
      setDraft(content)
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') setNotConfigured(true)
      setSendError(err instanceof ApiError ? err.message : 'Your message didn’t send. Check your connection and try again.')
    } finally {
      setPending(null)
    }
  }

  async function rename(title: string) {
    if (!current) return
    try {
      const { conversation } = await assistantApi.rename(current.conversation.id, title)
      setThread({ ...current, conversation })
      upsertConversation(conversation)
      setRenaming(false)
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'The conversation could not be renamed.')
    }
  }

  async function remove() {
    if (!current) return
    try {
      await assistantApi.remove(current.conversation.id)
      list.replace({ conversations: (list.data?.conversations ?? []).filter((c) => c.id !== current.conversation.id) })
      setDeleting(false)
      navigate(routes.assistant, { replace: true })
    } catch (err) {
      setDeleting(false)
      setSendError(err instanceof ApiError ? err.message : 'The conversation could not be deleted.')
    }
  }

  const sidebar = (
    <ConversationList
      conversations={list.data?.conversations ?? null}
      error={list.status === 'error' ? list.error.message : null}
      onRetry={list.retry}
      activeId={id}
      onNavigate={() => {
        setHistoryOpen(false)
        setSendError(null)
      }}
    />
  )

  const contextNote = [
    startContext.topicKey && 'the roadmap topic you came from',
    startContext.quizAttemptId && 'your quiz attempt',
    startContext.projectSlug && 'your project',
  ].filter(Boolean)

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] lg:h-dvh">
      <aside aria-label="Conversations" className="hidden w-72 shrink-0 border-r border-line bg-surface md:block">
        {sidebar}
      </aside>

      {historyOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" aria-label="Close history" className="absolute inset-0 bg-[#142641]/45" onClick={() => setHistoryOpen(false)} />
          <div role="dialog" aria-label="Conversations" className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] bg-surface shadow-float">
            {sidebar}
          </div>
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="flex size-9 items-center justify-center rounded-lg text-ink hover:bg-ink/5 md:hidden"
            aria-label="Show conversation history"
          >
            <History aria-hidden className="size-[1.125rem]" />
          </button>
          {current && renaming ? (
            <form
              className="flex min-w-0 flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const title = String(new FormData(e.currentTarget).get('title') ?? '').trim()
                if (title) void rename(title)
              }}
            >
              <label htmlFor="conversation-title" className="sr-only">
                Conversation title
              </label>
              <input
                id="conversation-title"
                name="title"
                defaultValue={current.conversation.title}
                maxLength={80}
                autoFocus
                onKeyDown={(e) => e.key === 'Escape' && setRenaming(false)}
                className="h-9 min-w-0 flex-1 rounded-lg bg-surface px-3 text-sm text-ink ring-1 ring-line-strong outline-none focus:ring-2 focus:ring-lavender-ink"
              />
              <Button size="sm" type="submit">
                Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
            </form>
          ) : (
            <>
              <h1 className="min-w-0 flex-1 truncate font-semibold text-ink">{current?.conversation.title ?? 'Learning assistant'}</h1>
              {current && (
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => setRenaming(true)} className="flex size-9 items-center justify-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink" aria-label="Rename conversation">
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button type="button" onClick={() => setDeleting(true)} className="flex size-9 items-center justify-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-danger" aria-label="Delete conversation">
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[48rem] px-4 py-6 sm:px-6">
            {unavailable && (
              <FormAlert tone="info" title="The assistant isn’t available yet" className="mb-6">
                AI is not set up on this server, so the assistant can’t answer right now. Your saved conversations are still here, and the
                rest of CAIRN works as normal: your roadmap, courses, quizzes and projects.
              </FormAlert>
            )}

            {id && loadError ? (
              <div role="alert" className="py-16 text-center">
                <p className="font-semibold text-ink">{loadError.status === 404 ? 'Conversation not found' : 'This conversation didn’t load'}</p>
                <p className="mt-1 text-sm text-ink-muted">{loadError.status === 404 ? 'It may have been deleted.' : loadError.message}</p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => navigate(routes.assistant)}>
                  Start a new conversation
                </Button>
              </div>
            ) : id && !current ? (
              <p role="status" className="flex items-center gap-2 py-16 text-sm text-ink-muted">
                <Spinner /> Loading the conversation…
              </p>
            ) : (
              <>
                {!current && !pending && (
                  <div className="py-6">
                    <h2 className="text-h3 font-semibold text-ink">What are you working on?</h2>
                    <p className="mt-2 max-w-[38rem] text-[0.9375rem] leading-relaxed text-ink-muted">
                      Ask about a concept, paste code or an error, or practise for an interview. The assistant knows your path and
                      progress in CAIRN{contextNote.length ? `, and this conversation will include ${contextNote.join(' and ')}` : ''}. It can
                      make mistakes, so check anything important against the documentation.
                    </p>
                    {suggestions.data && suggestions.data.suggestions.length > 0 && (
                      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                        {suggestions.data.suggestions.map((s) => (
                          <li key={s.label}>
                            <button
                              type="button"
                              onClick={() => {
                                setMode(s.mode)
                                setDraft(s.prompt)
                                document.getElementById('assistant-input')?.focus()
                              }}
                              className="w-full rounded-lg px-4 py-3 text-left text-sm text-ink ring-1 ring-line transition-colors hover:bg-surface hover:ring-line-strong"
                            >
                              {s.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                <ol className="space-y-6" aria-label="Messages">
                  {current?.messages.map((m) => (
                    <li key={m.id}>
                      <MessageItem message={m} />
                    </li>
                  ))}
                  {pending && (
                    <>
                      <li>
                        <MessageItem message={{ role: 'user', content: pending.content, mode: pending.mode, contextUsed: [], truncated: false, pending: true }} />
                      </li>
                      <li role="status" className="flex items-center gap-2 text-sm text-ink-muted">
                        <Spinner className="text-lavender-ink" /> Thinking through your question…
                      </li>
                    </>
                  )}
                </ol>
                <div ref={endRef} />
              </>
            )}
          </div>
        </div>

        <div className={cn('shrink-0 border-t border-line bg-canvas', id && !current && 'hidden')}>
          <div className="mx-auto max-w-[48rem] px-4 py-3 sm:px-6">
            {sendError && (
              <FormAlert tone="error" className="mb-3">
                {sendError}
              </FormAlert>
            )}
            <Composer
              value={draft}
              onChange={setDraft}
              mode={mode}
              onModeChange={setMode}
              onSend={(text) => void send(text)}
              pending={pending !== null}
              disabled={unavailable}
              maxChars={ai?.available ? ai.maxInputChars : null}
              allowance={allowance}
            />
          </div>
        </div>
      </section>

      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this conversation?"
        description="The conversation and all its messages will be deleted. This can’t be undone."
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setDeleting(false)}>
            Keep it
          </Button>
          <Button onClick={() => void remove()}>Delete</Button>
        </div>
      </Dialog>
    </div>
  )
}
