import type { ReactNode } from 'react'

/** One titled block of the edit-profile page; the id is its anchor in the page's section nav. */
export function EditSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card scroll-mt-28 p-6 md:p-8">
      <h2 id={`${id}-title`} className="text-h3 font-semibold text-ink">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}
