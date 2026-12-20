import { ShieldAlert } from 'lucide-react'
import { Outlet } from 'react-router'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { routes } from '@/config/site'
import { useCurrentUser } from '@/features/auth/authContext'
import type { Permission } from '@/features/auth/types'
import { PageShell } from '@/features/dashboard/PageShell'
import { can } from './access'

/**
 * Staff pages. The server refuses every request without the permission; this
 * guard only spares people a page that could not load anything.
 */
export function RequirePermission({ permission }: { permission: Permission }) {
  const user = useCurrentUser()
  if (can(user, permission)) return <Outlet />
  return (
    <PageShell>
      <EmptyState icon={ShieldAlert} title="This area is for CAIRN staff" className="mt-10" action={<ButtonLink to={routes.dashboard} variant="secondary">Back to your dashboard</ButtonLink>}>
        Your account doesn’t have access to this page. If you think it should, ask a CAIRN admin.
      </EmptyState>
    </PageShell>
  )
}
