/**
 * The one way the frontend talks to the CAIRN API. Requests carry the session
 * cookie (HTTP-only, so JavaScript never sees the token) and errors arrive as
 * ApiError with the server's message and per-field messages.
 */

/** Empty in development: Vite proxies /api to the server. Set VITE_API_URL when the API lives elsewhere. */
const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: FieldErrors

  constructor(status: number, code: string, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

/** Fired when the server says the session is gone, so the app can return to a signed-out state. */
export const SESSION_EXPIRED_EVENT = 'cairn:session-expired'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const isForm = body instanceof FormData
  let response: Response

  try {
    response = await fetch(`${API_ORIGIN}/api${path}`, {
      method,
      credentials: 'include',
      signal,
      headers: body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'We couldn’t reach CAIRN. Check your connection and try again.')
  }

  if (response.status === 204) return undefined as T

  const payload: unknown = await response.json().catch(() => null)
  return settle<T>(response.status, payload)
}

/** Turns a parsed response into the result, or the ApiError the server described. */
function settle<T>(status: number, payload: unknown): T {
  if (status >= 200 && status < 300) return payload as T
  const error = (payload as { error?: { code?: string; message?: string; fieldErrors?: FieldErrors } } | null)?.error
  const apiError = new ApiError(
    status,
    error?.code ?? (status === 413 ? 'FILE_TOO_LARGE' : 'UNKNOWN_ERROR'),
    error?.message ??
      (status === 413
        ? 'That file is too large to upload.'
        : status >= 500
          ? 'The CAIRN server isn’t responding properly. Please try again in a moment.'
          : 'Something went wrong. Please try again.'),
    error?.fieldErrors,
  )
  if (apiError.code === 'UNAUTHENTICATED') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  throw apiError
}

/**
 * Sends a form with a file and reports how much has been sent (0 to 1).
 * fetch() can't report upload progress, so this one uses XMLHttpRequest;
 * cookies and errors behave exactly as with api().
 */
export function upload<T>(path: string, form: FormData, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_ORIGIN}/api${path}`)
    xhr.withCredentials = true
    xhr.responseType = 'text'
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.min(1, e.loaded / e.total))
    }
    xhr.onload = () => {
      let payload: unknown = null
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        payload = null
      }
      try {
        resolve(settle<T>(xhr.status, payload))
      } catch (error) {
        reject(error)
      }
    }
    xhr.onerror = () => reject(new ApiError(0, 'NETWORK_ERROR', 'We couldn’t reach CAIRN. Check your connection and try again.'))
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'))
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(form)
  })
}

/** Turns a server path such as /uploads/avatars/x.png into a URL the browser can load. */
export function assetUrl(path: string) {
  return path.startsWith('/') ? `${API_ORIGIN}${path}` : path
}
