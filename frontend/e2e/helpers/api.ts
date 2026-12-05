import { Page } from '@playwright/test'

// Local dev runs the API on its own port; E2E_API_ORIGIN overrides the default
// (e.g. http://localhost:8010 when :8000 is taken by another app). On a deployed
// site the API is served from the same origin under /api/v1.
const LOCAL_API_ORIGIN = process.env.E2E_API_ORIGIN || 'http://localhost:8000'

/**
 * Call the API from inside the page with the logged-in user's token, so the request
 * carries exactly the permissions the UI has.
 */
export async function apiRequest(
  page: Page,
  method: 'GET' | 'DELETE' | 'PUT' | 'POST',
  path: string,
  payload?: unknown,
): Promise<{ status: number; body: any }> {
  return page.evaluate(
    async ({ method, path, payload, localApi }) => {
      // Same key + dual storage as lib/store.ts (localStorage when "remember me", else session).
      const raw = localStorage.getItem('auth-storage') ?? sessionStorage.getItem('auth-storage') ?? '{}'
      const token = JSON.parse(raw)?.state?.token || ''
      const origin = location.origin.includes('localhost') ? localApi : location.origin
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
      if (payload !== undefined) headers['Content-Type'] = 'application/json'
      const r = await fetch(origin + '/api/v1' + path, {
        method,
        headers,
        body: payload === undefined ? undefined : JSON.stringify(payload),
      })
      return { status: r.status, body: await r.json().catch(() => null) }
    },
    { method, path, payload, localApi: LOCAL_API_ORIGIN },
  )
}

export const apiGet = (page: Page, path: string) => apiRequest(page, 'GET', path)
