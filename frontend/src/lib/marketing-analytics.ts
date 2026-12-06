/**
 * First-party marketing analytics client (landing page CRO, CR-002).
 *
 * Sends page views, CTA clicks, scroll depth and the signup funnel to our own API
 * (`POST /marketing/events`). Privacy by construction: no cookies, no third parties,
 * a random per-tab session id in sessionStorage, the referrer reduced to its host by
 * the server, and nothing sent at all when the browser asks not to be tracked.
 * Every call is fire-and-forget and never throws — analytics must never break a page.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'
const SESSION_KEY = 'nl_mkt_sid'

export type MarketingEventName =
  | 'page_view'
  | 'cta_click'
  | 'scroll_depth'
  | 'signup_start'
  | 'signup_complete'

export interface MarketingEventExtra {
  position?: string
  value?: number
}

export function deviceClass(width: number): 'mobile' | 'tablet' | 'desktop' {
  if (width < 768) return 'mobile'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

/** True when the visitor has asked not to be tracked (DNT or Global Privacy Control). */
export function trackingDisabled(): boolean {
  if (typeof navigator === 'undefined') return true
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  // RFC 4122 v4 fallback for older browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/** Per-tab session id: survives navigation within the tab, gone when it closes. */
export function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = uuid()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return uuid() // storage blocked: still count the event, just unlinked
  }
}

/** UTM tags from the current URL (only the three the report uses). */
export function utmParams(search: string): Record<string, string> {
  const p = new URLSearchParams(search)
  const out: Record<string, string> = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const v = p.get(k)
    if (v) out[k] = v.slice(0, 100)
  }
  return out
}

// Identical events within this window are sent once: React runs mount effects twice
// in development (StrictMode), and a double click on a CTA is one intent.
const DEDUPE_MS = 1000
const recent = new Map<string, number>()

export function trackMarketingEvent(event: MarketingEventName, extra: MarketingEventExtra = {}): void {
  try {
    if (typeof window === 'undefined' || trackingDisabled()) return
    const key = `${event}|${window.location.pathname}|${extra.position ?? ''}|${extra.value ?? ''}`
    const now = Date.now()
    if (now - (recent.get(key) ?? 0) < DEDUPE_MS) return
    recent.set(key, now)
    const body = JSON.stringify({
      event,
      path: window.location.pathname,
      session_id: sessionId(),
      referrer: document.referrer || undefined,
      device: deviceClass(window.innerWidth),
      ...utmParams(window.location.search),
      ...extra,
    })
    // keepalive lets a click that navigates away (CTA -> /signup) still be delivered.
    void fetch(`${API_URL}/marketing/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  } catch {
    /* never let analytics break the page */
  }
}
