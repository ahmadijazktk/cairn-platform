import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'cairn-theme'
const CHANGE_EVENT = 'cairn:theme-change'

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable (private mode); the theme still applies for this visit.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}

/**
 * The current theme, shared by every control that shows or changes it.
 * The initial theme is resolved before paint by the inline script in index.html.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme)
  const toggleTheme = () => applyTheme(theme === 'dark' ? 'light' : 'dark')
  return { theme, toggleTheme }
}
