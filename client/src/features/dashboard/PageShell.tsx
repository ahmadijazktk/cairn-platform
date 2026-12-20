import type { ReactNode } from 'react'

/** Content width and padding for every page inside the signed-in app. */
export function PageShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[76rem] px-4 py-8 sm:px-6 md:py-10 lg:px-10">{children}</div>
}
