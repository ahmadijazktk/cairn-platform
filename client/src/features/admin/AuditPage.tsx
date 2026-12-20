import { History } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/ui/Feedback'
import { FilterSelect, Pagination } from '@/components/ui/Filters'
import { Spinner } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { formatDate } from '@/features/community/meta'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi } from './adminApi'
import { AdminPage, TableWrap } from './AdminParts'
import type { AuditEntry } from './types'

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

function details(e: AuditEntry) {
  const m = e.metadata
  const parts: string[] = []
  if (m.from !== undefined && m.to !== undefined) parts.push(`${String(m.from)} → ${String(m.to)}`)
  if (typeof m.reason === 'string' && m.reason) parts.push(`“${m.reason}”`)
  if (typeof m.note === 'string' && m.note) parts.push(`Note: ${m.note}`)
  if (typeof m.status === 'string') parts.push(`status ${m.status}`)
  if (Array.isArray(m.fields) && m.fields.length) parts.push(`fields: ${m.fields.join(', ')}`)
  if (Array.isArray(m.changed) && m.changed.length) parts.push(`changed: ${m.changed.join(', ')}`)
  if (typeof m.via === 'string') parts.push(m.via)
  return parts.join(' · ')
}

/** Every staff action, newest first. Entries cannot be edited or deleted, by anyone. */
export function AuditPage() {
  usePageTitle('Audit log')
  const [action, setAction] = useState('')
  const [paging, setPaging] = useState({ key: action, page: 1 })
  const page = paging.key === action ? paging.page : 1
  const log = useQuery(`audit:${action}:${page}`, (signal) => adminApi.audit({ action, page }, signal))

  return (
    <AdminPage
      title="Audit log"
      description="Who did what, to which record, and when. It records role and status changes, moderation decisions, content and settings changes and account deletions. Entries can’t be changed or removed, and never include passwords, tokens, keys or email addresses."
    >
      <FilterSelect label="Action" value={action} onChange={setAction} className="w-64">
        <option value="">All actions</option>
        {(log.data?.actions ?? []).map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </FilterSelect>
      <div className="mt-6">
        {log.status === 'error' ? (
          <LoadError title="The audit log didn’t load" message={log.error.message} onRetry={log.retry} />
        ) : !log.data ? (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Loading…
          </p>
        ) : log.data.items.length === 0 ? (
          <EmptyState icon={History} title="Nothing recorded yet">
            Staff actions appear here as they happen.
          </EmptyState>
        ) : (
          <>
            <TableWrap label="Audit log entries">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Who</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {log.data.items.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap text-ink-muted">
                      {formatDate(e.createdAt)} {time.format(new Date(e.createdAt))}
                    </td>
                    <td>
                      {e.actor ? e.actor.name : 'Server script'}
                      <span className="block text-xs text-ink-muted capitalize">{e.actorRole}</span>
                    </td>
                    <td className="font-mono text-xs">{e.action}</td>
                    <td className="text-ink-muted">
                      {e.targetType} <span className="font-mono text-xs break-all">{e.targetId}</span>
                    </td>
                    <td className="max-w-[24rem] text-ink-muted">{details(e) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Pagination className="mt-4" page={page} pageCount={Math.ceil(log.data.total / log.data.pageSize)} onChange={(p) => setPaging({ key: action, page: p })} />
          </>
        )}
      </div>
    </AdminPage>
  )
}
