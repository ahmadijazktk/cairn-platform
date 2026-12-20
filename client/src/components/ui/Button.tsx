import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

interface StyleProps {
  variant?: Variant
  size?: Size
  className?: string
}

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none ' +
  'transition-[background-color,box-shadow,color,translate] duration-200 ease-out active:translate-y-px ' +
  'disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0'

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-canvas shadow-button hover:-translate-y-px hover:bg-ink/90',
  secondary: 'bg-surface text-ink shadow-soft ring-1 ring-line hover:-translate-y-px hover:ring-line-strong',
  ghost: 'text-ink-muted hover:bg-ink/5 hover:text-ink',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-[0.9375rem]',
  lg: 'h-12 px-6 text-[0.9375rem]',
}

function buttonClasses({ variant = 'primary', size = 'md', className }: StyleProps = {}) {
  return cn(base, variants[variant], sizes[size], className)
}

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />
}

interface ButtonLinkProps extends StyleProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string
  /** Router state for the destination, e.g. where to return after signing in. */
  state?: unknown
  children: ReactNode
}

/** A link styled as a button, for navigation actions. */
export function ButtonLink({ to, variant, size, className, ...props }: ButtonLinkProps) {
  return <Link to={to} className={buttonClasses({ variant, size, className })} {...props} />
}
