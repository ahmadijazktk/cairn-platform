import { useCallback, useRef, useState } from 'react'
import { ApiError, type FieldErrors } from './api'

/**
 * Runs a form's submit action and tracks what the UI needs: whether it is in
 * flight, a message for the whole form, and messages for individual fields.
 * Repeat submissions while one is in flight are ignored.
 */
export function useFormAction() {
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const inFlight = useRef(false)

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    if (inFlight.current) return undefined
    inFlight.current = true
    setPending(true)
    setFormError(null)
    setFieldErrors({})

    try {
      return await action()
    } catch (error) {
      if (error instanceof ApiError) {
        const hasFieldErrors = Object.keys(error.fieldErrors).length > 0
        setFieldErrors(error.fieldErrors)
        // Field messages speak for themselves; the banner is for everything else.
        if (!hasFieldErrors) setFormError(error.message)
      } else {
        console.error(error)
        setFormError('Something went wrong. Please try again.')
      }
      return undefined
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }, [])

  /** Shows errors found before sending anything. Returns true when there are none. */
  const check = useCallback((errors: FieldErrors) => {
    setFieldErrors(errors)
    setFormError(null)
    const firstInvalid = Object.keys(errors)[0]
    if (firstInvalid) document.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus()
    return !firstInvalid
  }, [])

  const clearFieldError = useCallback((name: string) => {
    setFieldErrors((current) => {
      if (!(name in current)) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }, [])

  return { pending, formError, fieldErrors, run, check, clearFieldError, setFormError }
}
