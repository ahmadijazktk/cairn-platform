import { useState } from 'react'
import { FormAlert, Spinner } from '@/components/ui/Form'
import { LoadError } from '@/features/careers/LoadError'
import { timeAgo } from '@/features/community/meta'
import { usePageTitle } from '@/lib/usePageTitle'
import { useQuery } from '@/lib/useQuery'
import { adminApi, type Range } from './adminApi'
import { AdminPage, RangePicker, StatTile, TableWrap } from './AdminParts'
import { defaultRange, formatNumber } from './adminFormat'

const featureLabels: Record<string, string> = { assistant: 'Learning assistant', 'career-discovery': 'Career discovery', 'practice-generation': 'Practice sets (incl. answer checks)', 'practice-review': 'Practice answer reviews' }

/**
 * AI provider status and usage. Read-only: the provider, model and key are
 * server environment settings, and the key never reaches the browser.
 */
export function AIPage() {
  usePageTitle('AI usage')
  const [range, setRange] = useState<Range>(defaultRange)
  const view = useQuery(`ai:${range.from}:${range.to}`, (signal) => adminApi.aiUsage(range, signal))
  const v = view.data
  const totals = v?.usage.reduce((t, u) => ({ requests: t.requests + u.requests, failed: t.failed + u.failed }), { requests: 0, failed: 0 })

  return (
    <AdminPage
      title="AI configuration and usage"
      description="The provider, model and API key are set in the server’s environment variables (see DEPLOYMENT.md). They can’t be changed or viewed from the browser, by design."
    >
      {view.status === 'error' ? (
        <LoadError title="AI usage didn’t load" message={view.error.message} onRetry={view.retry} />
      ) : !v ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Spinner /> Loading…
        </p>
      ) : (
        <>
          {v.configured ? (
            <FormAlert tone="success" title={`Configured: ${v.providerLabel} · ${v.model}`}>
              The server has a provider, model and key. Whether calls succeed shows in the failures below; a key can be configured and still be rejected by the provider.
            </FormAlert>
          ) : (
            <FormAlert tone="info" title="AI is not configured">
              {v.problem} Until it is, the learning assistant and AI explanations show an “unavailable” message and career discovery uses its rule-based results.
            </FormAlert>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Messages per member per day" value={v.limits.dailyMessages} />
            <StatTile label="AI assessments per member per day" value={v.limits.dailyAssessments} />
            <StatTile label="Longest message accepted" value={`${formatNumber(v.limits.maxInputChars)} chars`} />
            <StatTile label="Cost estimates" value={v.pricesConfigured ? 'On' : 'Off'} detail={v.pricesConfigured ? 'From the prices set on the server, not a provider invoice.' : 'Set AI_PRICE_* to estimate cost.'} />
          </div>

          <div className="mt-8">
            <RangePicker value={range} onChange={setRange} />
          </div>

          <h2 className="mt-8 text-lg font-semibold text-ink">
            Usage{totals && ` · ${formatNumber(totals.requests)} requests, ${formatNumber(totals.failed)} failed`}
          </h2>
          <div className="mt-4">
            {v.usage.length === 0 ? (
              <p className="text-sm text-ink-muted">No AI requests in this period.</p>
            ) : (
              <TableWrap label="AI usage by feature and model">
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    <th scope="col">Provider / model</th>
                    <th scope="col">Requests</th>
                    <th scope="col">Failed</th>
                    <th scope="col">Members</th>
                    <th scope="col">Tokens in / out</th>
                    <th scope="col">Est. cost</th>
                    <th scope="col">Avg. time</th>
                  </tr>
                </thead>
                <tbody>
                  {v.usage.map((u) => (
                    <tr key={`${u.feature}:${u.provider}:${u.model}`}>
                      <td className="font-medium text-ink">{featureLabels[u.feature] ?? u.feature}</td>
                      <td className="text-ink-muted">
                        {u.provider} / {u.model}
                      </td>
                      <td className="tabular-nums">{formatNumber(u.requests)}</td>
                      <td className="tabular-nums">{formatNumber(u.failed)}</td>
                      <td className="tabular-nums">{formatNumber(u.users)}</td>
                      <td className="tabular-nums">
                        {u.inputTokens === null ? '—' : `${formatNumber(u.inputTokens)} / ${formatNumber(u.outputTokens ?? 0)}`}
                        {u.inputTokens !== null && u.requestsWithTokenCounts < u.requests && <span className="block text-xs text-ink-muted">from {u.requestsWithTokenCounts} requests</span>}
                      </td>
                      <td className="tabular-nums">{u.estimatedCostUsd === null ? '—' : `$${u.estimatedCostUsd.toFixed(4)}`}</td>
                      <td className="tabular-nums">{(u.avgLatencyMs / 1000).toFixed(1)} s</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>

          {v.failures.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-semibold text-ink">Failures by reason</h2>
              <ul className="mt-3 space-y-1 text-sm text-ink-muted">
                {v.failures.map((f) => (
                  <li key={`${f.feature}:${f.errorCode}`}>
                    <span className="text-ink">{featureLabels[f.feature] ?? f.feature}</span>: {f.errorCode} × {f.count} · last {timeAgo(f.lastAt)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </AdminPage>
  )
}
