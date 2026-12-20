import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Light theme' : 'Dark theme'}
      className="inline-flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-ink/5 hover:text-ink"
    >
      {isDark ? (
        <Sun aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
      ) : (
        <Moon aria-hidden className="size-[1.125rem]" strokeWidth={1.85} />
      )}
    </button>
  )
}
