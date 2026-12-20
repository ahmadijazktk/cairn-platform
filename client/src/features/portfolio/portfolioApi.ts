import { api } from '@/lib/api'
import type { ExternalEntryInput, MyPortfolio, PortfolioEntry, PortfolioSettings, PublicPortfolio, Visibility } from './types'

const enc = encodeURIComponent

export const portfolioApi = {
  mine: (signal?: AbortSignal) => api<MyPortfolio>('/portfolio', { signal }),
  saveSettings: (settings: Partial<PortfolioSettings>) =>
    api<{ settings: PortfolioSettings }>('/portfolio/settings', { method: 'PATCH', body: settings }),
  addSubmission: (submission: string) =>
    api<{ entry: PortfolioEntry }>('/portfolio/entries', { method: 'POST', body: { kind: 'cairn', submission } }),
  addExternal: (input: ExternalEntryInput) =>
    api<{ entry: PortfolioEntry }>('/portfolio/entries', { method: 'POST', body: { kind: 'external', ...input } }),
  update: (id: string, patch: Partial<ExternalEntryInput> & { visibility?: Visibility; featured?: boolean }) =>
    api<{ entry: PortfolioEntry }>(`/portfolio/entries/${enc(id)}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => api<void>(`/portfolio/entries/${enc(id)}`, { method: 'DELETE' }),
  reorder: (ids: string[]) => api<{ entries: PortfolioEntry[] }>('/portfolio/order', { method: 'PUT', body: { ids } }),
  public: (handle: string, signal?: AbortSignal) => api<{ portfolio: PublicPortfolio }>(`/portfolios/${enc(handle)}`, { signal }),
}

/** The address of a public portfolio on this site. */
export const publicPortfolioUrl = (handle: string) => `${window.location.origin}/u/${handle}`
