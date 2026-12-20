import { RotateCw } from 'lucide-react'
import { useRouteError } from 'react-router'
import { CairnAppIcon } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'

const RELOAD_KEY = 'cairn:chunk-reload'

/** A page file that no longer exists on the server: usually a new release while this tab was open. */
function isStaleChunk(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message)
}

/**
 * Shown when a page fails to load or render. After a new release, an open tab
 * may ask for page files that were replaced; it reloads once to pick up the
 * new version instead of showing an error.
 */
export function RouteErrorPage() {
  const error = useRouteError()
  const stale = isStaleChunk(error)
  if (stale && !sessionStorage.getItem(RELOAD_KEY)) {
    sessionStorage.setItem(RELOAD_KEY, '1')
    window.location.reload()
    return null
  }
  sessionStorage.removeItem(RELOAD_KEY)
  if (import.meta.env.DEV) console.error(error)
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="max-w-[30rem] text-center">
        <CairnAppIcon className="mx-auto size-10" />
        <h1 className="mt-6 text-[1.5rem] font-semibold tracking-[-0.02em] text-ink">{stale ? 'This page couldn’t load' : 'Something went wrong'}</h1>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
          {stale ? 'Check your connection and try again. If CAIRN was just updated, reloading picks up the new version.' : 'An unexpected error stopped this page. Reloading usually fixes it; your saved work is safe.'}
        </p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          <RotateCw aria-hidden />
          Reload the page
        </Button>
      </div>
    </main>
  )
}
