import { RotateCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconTile } from '@/components/ui/Layout'
import { cn } from '@/lib/cn'

/** A failed load with a retry, used wherever career or roadmap data comes from the API. */
export function LoadError({
  title,
  message,
  onRetry,
  className,
}: {
  title: string
  message: string
  onRetry: () => void
  className?: string
}) {
  return (
    <div role="alert" className={cn('card flex flex-col items-center px-6 py-16 text-center', className)}>
      <IconTile icon={WifiOff} tone="neutral" size="lg" />
      <h2 className="mt-5 text-h3 font-semibold text-ink">{title}</h2>
      <p className="mt-2 max-w-[28rem] text-[0.9375rem] text-ink-muted">{message}</p>
      <Button variant="secondary" className="mt-6" onClick={onRetry}>
        <RotateCw aria-hidden />
        Try again
      </Button>
    </div>
  )
}
