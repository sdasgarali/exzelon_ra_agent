'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { MousePointerClick, UserPlus, Users, Eye } from 'lucide-react'
import { useAuthStore } from '@/lib/store'
import { marketingApi, getApiError } from '@/lib/api'

/**
 * Site Analytics — conversion report for the public landing page (super admin only).
 * Data comes from first-party events (no cookies, no third parties); see
 * backend/app/api/endpoints/marketing.py for exact definitions of each number.
 */
const RANGES = [7, 14, 30, 90] as const

function pct(v: number | null): string {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`
}

function Tile({ label, value, sub, icon: Icon }: { label: string; value: string; sub?: string; icon: typeof Eye }) {
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-gray-100">{value}</div>
      {sub && <div className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">{sub}</div>}
    </div>
  )
}

export default function SiteAnalyticsPage() {
  const { user } = useAuthStore()
  const router = useRouter()
  const [days, setDays] = useState<(typeof RANGES)[number]>(14)

  useEffect(() => {
    if (user && user.role !== 'super_admin') router.push('/dashboard')
  }, [user, router])

  const { data, isLoading, error } = useQuery({
    queryKey: ['marketing-metrics', days],
    queryFn: () => marketingApi.getMetrics(days),
    enabled: user?.role === 'super_admin',
  })

  const positions = data ? Object.entries(data.cta_clicks_by_position) : []
  const maxClicks = Math.max(1, ...positions.map(([, n]) => n))

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Site Analytics</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Landing page (neuraleads.ai/) conversion — first-party events, no cookies. Bots and headless browsers are excluded.
          </p>
        </div>
        <div role="group" aria-label="Date range" className="flex shrink-0 rounded-lg border border-gray-200 p-1 dark:border-gray-700">
          {RANGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`min-h-[40px] min-w-[52px] rounded-md px-3 text-sm font-medium transition-colors ${
                days === d ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {getApiError(error, 'Could not load site analytics')}
        </div>
      )}

      {isLoading || !data ? (
        !error && <div className="text-sm text-gray-500">Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile icon={Users} label="Sessions" value={data.sessions.toLocaleString()} sub={`${data.page_views.toLocaleString()} page views`} />
            <Tile
              icon={MousePointerClick}
              label="CTA click-through"
              value={pct(data.cta_click_through_rate)}
              sub={`${data.sessions_with_cta_click} sessions · ${data.cta_clicks} clicks`}
            />
            <Tile icon={UserPlus} label="Signup started" value={data.signup_starts.toLocaleString()} sub="sessions that opened /signup" />
            <Tile
              icon={Eye}
              label="Visit → signup"
              value={pct(data.visit_to_signup_rate)}
              sub={`${data.signup_completes} completed signups`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-gray-100">CTA clicks by position</h2>
              {positions.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">No clicks in this period.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {positions.map(([pos, n]) => (
                    <li key={pos} className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3 text-sm">
                      <span className="truncate font-mono text-gray-700 dark:text-gray-300">{pos}</span>
                      <span className="h-2 rounded bg-gray-100 dark:bg-gray-700">
                        <span className="block h-2 rounded bg-primary-600" style={{ width: `${(n / maxClicks) * 100}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-gray-900 dark:text-gray-100">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-gray-100">How far visitors scroll</h2>
              <ul className="mt-4 space-y-3">
                {(['25', '50', '75', '100'] as const).map((d) => {
                  const n = data.scroll_depth_sessions[d] ?? 0
                  const share = data.sessions ? n / data.sessions : 0
                  return (
                    <li key={d} className="grid grid-cols-[3.5rem_1fr_4rem] items-center gap-3 text-sm">
                      <span className="text-gray-700 dark:text-gray-300">{d}%</span>
                      <span className="h-2 rounded bg-gray-100 dark:bg-gray-700">
                        <span className="block h-2 rounded bg-emerald-500" style={{ width: `${share * 100}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-gray-900 dark:text-gray-100">{pct(data.sessions ? share : null)}</span>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                Devices:{' '}
                {Object.entries(data.sessions_by_device)
                  .map(([dev, n]) => `${dev} ${n}`)
                  .join(' · ') || '—'}
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
