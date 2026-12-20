import { useEffect, useState } from 'react'
import { api } from '@/lib/api'

export interface PlatformInfo {
  announcement: { message: string; tone: 'info' | 'success' | 'warning'; linkUrl: string | null; linkLabel: string | null } | null
  maintenance: { message: string } | null
  communityRules: string[]
}

/* One request per page load, shared by every layout and page that asks. */
let pending: Promise<PlatformInfo | null> | null = null

function loadPlatformInfo() {
  // A failure here must never break a page: notices and rules are extras.
  pending ??= api<PlatformInfo>('/platform').catch(() => {
    pending = null
    return null
  })
  return pending
}

export function usePlatformInfo() {
  const [info, setInfo] = useState<PlatformInfo | null>(null)
  useEffect(() => {
    let live = true
    void loadPlatformInfo().then((value) => live && setInfo(value))
    return () => {
      live = false
    }
  }, [])
  return info
}
