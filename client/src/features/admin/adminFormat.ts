import { addDays, localToday } from '@/lib/dates'
import type { Range } from './adminApi'

/** The last 30 days, today included. */
export const defaultRange = (): Range => ({ from: addDays(localToday(), -29), to: localToday() })

export const cleanLines = (lines: string[]) => lines.map((l) => l.trim()).filter(Boolean)

export const formatNumber = (n: number) => n.toLocaleString()
