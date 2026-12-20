import { Users } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/Feedback'
import { FilterSelect, Pagination } from '@/components/ui/Filters'
import { FormAlert, SelectField, Spinner, TextAreaField } from '@/components/ui/Form'
import { SearchField } from '@/components/ui/SearchField'
import { useCurrentUser } from '@/features/auth/authContext'
import type { Role } from '@/features/auth/types'
import { LoadError } from '@/features/careers/LoadError'
import { formatDate, timeAgo } from '@/features/community/meta'
import { ApiError } from '@/lib/api'
import { useDebounced } from '@/lib/useDebounced'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi } from './adminApi'
import { can, roleLabels } from './access'
import { AdminPage, Pill, TableWrap } from './AdminParts'
import type { UserDetail, UserSummary } from './types'

const PAGE_SIZE = 25
const actionLabels: Record<string, string> = {
  'user.role.changed': 'Role changed',
  'user.suspended': 'Suspended',
  'user.reactivated': 'Reactivated',
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2 text-sm last:border-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right text-ink tabular-nums">{children}</dd>
    </div>
  )
}

export function UserDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const viewer = useCurrentUser()
  const detail = useQuery(`user:${id}`, (signal) => adminApi.user(id, signal))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function act(action: () => Promise<UserDetail>, message: string) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      detail.replace(await action())
      setNotice(message)
      setReason('')
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? (Object.values(err.fieldErrors)[0] ?? err.message) : 'That didn’t save. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const d = detail.data
  const u = d?.user
  // Moderators act on learners only; nobody acts on their own account.
  const canSuspend = u && !u.isSelf && can(viewer, 'users.suspend') && (viewer.role === 'admin' || u.role === 'learner')
  const canRole = u && !u.isSelf && can(viewer, 'users.changeRole')

  return (
    <Dialog open onClose={onClose} title={u?.name ?? 'Account'} size="lg" description={u ? `${roleLabels[u.role]} · joined ${formatDate(u.createdAt)}` : undefined}>
      {detail.status === 'error' ? (
        <LoadError title="This account didn’t load" message={detail.error.message} onRetry={detail.retry} />
      ) : !d || !u ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      ) : (
        <div className="space-y-6">
          {notice && <FormAlert tone="success">{notice}</FormAlert>}
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div className="flex items-center gap-3">
            <Avatar name={u.name} url={u.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{u.name}</p>
              <p className="truncate text-sm text-ink-muted">{u.email ?? 'Email hidden for moderators'}</p>
            </div>
            <div className="ml-auto flex gap-1.5">
              <Pill value={u.role} label={roleLabels[u.role]} />
              <Pill value={u.status} />
            </div>
          </div>
          {u.suspension && (
            <FormAlert tone="info" title={`Suspended ${formatDate(u.suspension.at)}${u.suspension.by ? ` by ${u.suspension.by}` : ''}`}>
              {u.suspension.reason}
            </FormAlert>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            <dl>
              <Fact label="Last sign-in">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never recorded'}</Fact>
              <Fact label="Last learning activity">{d.activity.lastLearningAt ? timeAgo(d.activity.lastLearningAt) : 'None yet'}</Fact>
              <Fact label="Open sessions">{d.activity.activeSessions}</Fact>
              <Fact label="Career path">{u.careerPath ?? 'Not chosen'}</Fact>
              <Fact label="Portfolio">{u.portfolioPublic ? 'Public' : 'Private'}</Fact>
              <Fact label="Streak">
                {d.activity.currentStreak} days (best {d.activity.longestStreak})
              </Fact>
            </dl>
            <dl>
              <Fact label="Topics completed">{d.activity.topicsCompleted}</Fact>
              <Fact label="Courses enrolled">{d.activity.coursesEnrolled}</Fact>
              <Fact label="Quizzes submitted">{d.activity.quizzesSubmitted}</Fact>
              <Fact label="Projects">
                {d.activity.projectsCompleted} of {d.activity.projectsStarted} finished
              </Fact>
              <Fact label="Posts / replies">
                {d.activity.posts} / {d.activity.comments}
              </Fact>
              <Fact label="Reports against them">
                {d.activity.reportsAgainst.actioned} upheld · {d.activity.reportsAgainst.open} open
              </Fact>
            </dl>
          </div>

          {canRole && (
            <SelectField
              label="Role"
              hint="Moderators review reports and can suspend learners. Admins can do everything, including changing roles."
              value={u.role}
              disabled={busy}
              onChange={(e) => {
                const role = e.target.value as Role
                void act(() => adminApi.setRole(u.id, role), `Role changed to ${roleLabels[role]}.`)
              }}
            >
              {(Object.keys(roleLabels) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r]}
                </option>
              ))}
            </SelectField>
          )}

          {canSuspend &&
            (u.status === 'active' ? (
              <div className="space-y-3 rounded-xl bg-sunken/60 p-4">
                <TextAreaField
                  label="Reason for suspending"
                  hint="Kept with the account and in the audit log. The member is signed out everywhere and cannot sign in until reactivated. Nothing is deleted."
                  maxLength={500}
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <Button
                  size="sm"
                  aria-disabled={busy || reason.trim().length < 5 || undefined}
                  onClick={() => reason.trim().length >= 5 && void act(() => adminApi.setUserStatus(u.id, 'suspended', reason.trim()), 'Account suspended and signed out.')}
                >
                  Suspend account
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" aria-disabled={busy || undefined} onClick={() => void act(() => adminApi.setUserStatus(u.id, 'active', ''), 'Account reactivated.')}>
                Reactivate account
              </Button>
            ))}
          {u.isSelf && <p className="text-sm text-ink-muted">This is your own account. Another admin has to change your role or status.</p>}

          {d.history.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-ink">Staff history</h3>
              <ul className="mt-2 space-y-1 text-sm text-ink-muted">
                {d.history.map((h) => (
                  <li key={h.id}>
                    {actionLabels[h.action] ?? h.action}
                    {h.action === 'user.role.changed' && ` (${String(h.metadata.from)} → ${String(h.metadata.to)})`}
                    {typeof h.metadata.reason === 'string' && h.metadata.reason && `: “${h.metadata.reason}”`} · {timeAgo(h.createdAt)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}

function UserRow({ u, onOpen }: { u: UserSummary; onOpen: () => void }) {
  return (
    <tr>
      <td>
        <button type="button" onClick={onOpen} className="flex items-center gap-3 text-left">
          <Avatar name={u.name} url={u.avatarUrl} size="sm" />
          <span className="min-w-0">
            <span className="block font-medium text-ink hover:underline">{u.name}</span>
            {u.email && <span className="block truncate text-xs text-ink-muted">{u.email}</span>}
          </span>
        </button>
      </td>
      <td>
        <Pill value={u.role} label={roleLabels[u.role]} />
      </td>
      <td>
        <Pill value={u.status} />
      </td>
      <td className="text-ink-muted">{formatDate(u.createdAt)}</td>
      <td className="text-ink-muted">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : '—'}</td>
    </tr>
  )
}

/** Accounts for staff: search, filter, then open one to see its activity and act on it. */
export function UsersPage() {
  usePageTitle('Users')
  const viewer = useCurrentUser()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const query = useDebounced(q.trim())
  const filterKey = `${query}|${role}|${status}`
  const [paging, setPaging] = useState({ key: filterKey, page: 1 })
  const page = paging.key === filterKey ? paging.page : 1
  const list = useQuery(`users:${filterKey}:${page}`, (signal) => adminApi.users({ q: query, role, status, page }, signal))
  const [open, setOpen] = useState<string | null>(null)

  return (
    <AdminPage
      title="Users"
      description={
        can(viewer, 'users.viewEmail')
          ? 'Search by name or email. Open an account to see its activity, change its role or suspend it.'
          : 'Search by name. Moderators can suspend and reactivate learner accounts; email addresses are visible to admins only.'
      }
    >
      <div className="flex flex-wrap items-end gap-3">
        <SearchField label="Search accounts" value={q} onChange={setQ} placeholder={can(viewer, 'users.viewEmail') ? 'Name or email' : 'Name'} className="min-w-[16rem] flex-1" />
        <FilterSelect label="Role" value={role} onChange={setRole} className="w-40">
          <option value="">All roles</option>
          <option value="learner">Learners</option>
          <option value="moderator">Moderators</option>
          <option value="admin">Admins</option>
        </FilterSelect>
        <FilterSelect label="Status" value={status} onChange={setStatus} className="w-40">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </FilterSelect>
      </div>

      <div className="mt-6">
        {list.status === 'error' ? (
          <LoadError title="Accounts didn’t load" message={list.error.message} onRetry={list.retry} />
        ) : !list.data ? (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Loading accounts…
          </p>
        ) : list.data.items.length === 0 ? (
          <EmptyState icon={Users} title="No accounts match">
            Try a different search or clear the filters.
          </EmptyState>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink-muted" aria-live="polite">
              {list.data.total.toLocaleString()} {list.data.total === 1 ? 'account' : 'accounts'}
            </p>
            <TableWrap label="Accounts">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((u) => (
                  <UserRow key={u.id} u={u} onOpen={() => setOpen(u.id)} />
                ))}
              </tbody>
            </TableWrap>
            <Pagination className="mt-4" page={page} pageCount={Math.ceil(list.data.total / PAGE_SIZE)} onChange={(p) => setPaging({ key: filterKey, page: p })} />
          </>
        )}
      </div>
      {open && <UserDialog key={open} id={open} onClose={() => setOpen(null)} onChanged={list.retry} />}
    </AdminPage>
  )
}
