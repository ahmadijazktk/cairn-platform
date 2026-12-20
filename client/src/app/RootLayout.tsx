import { Outlet } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { SkyBackdrop } from '@/components/layout/SkyBackdrop'
import { PlatformNotices } from '@/features/platform/PlatformNotices'

/**
 * The public site sits on a large rounded "sheet" floating over a soft sky backdrop.
 * The sheet does not clip overflow, so the header can stay sticky inside it.
 */
export function RootLayout() {
  return (
    <div className="relative min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SkyBackdrop />
      <div className="relative z-10 px-2 pt-[clamp(4.5rem,12.5vw,12rem)] pb-2 sm:px-4 sm:pb-4">
        <PlatformNotices className="mx-auto mb-3 max-w-[90rem]" />
        <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-[90rem] flex-col rounded-[1.75rem] bg-canvas shadow-sheet ring-1 ring-white/50 sm:rounded-[2.5rem] dark:ring-white/5">
          <Header />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            <Outlet />
          </main>
          <Footer />
        </div>
      </div>
    </div>
  )
}
