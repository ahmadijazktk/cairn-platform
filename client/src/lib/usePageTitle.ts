import { useEffect } from 'react'

const DEFAULT_TITLE = 'CAIRN — Find your way forward'

/** Sets the document title for a page and restores the default when it unmounts. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} — CAIRN`
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [title])
}
