'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Briefcase } from 'lucide-react'
import { api, businessTypeApi, getApiError, type BusinessTypeStatus } from '@/lib/api'
import { useAuthStore } from '@/lib/store'
import { useLobStore } from '@/lib/lob-store'
import {
  BUSINESS_TYPES,
  TARGET_CUSTOMERS_MAX,
  TARGET_CUSTOMERS_MIN,
  businessType,
  isBusinessTypeKey,
  type BusinessTypeKey,
} from '@/lib/business-types'

/**
 * "Your business type" — shown on the dashboard while the workspace admin can still
 * change what was picked at signup (CR-003; within 7 days and before the first lead
 * run, enforced by PUT /lob/business-type). Signup and the landing FAQ promise this,
 * so it must be reachable without support. Hidden for everyone else and once the
 * window closes (the API's can_change is false).
 */

const ADMIN_ROLES = ['admin', 'super_admin']

function deadlineText(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function BusinessTypeCard() {
  const { user } = useAuthStore()
  const role = user?.base_role || user?.role || ''
  const isAdmin = ADMIN_ROLES.includes(role)
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [choice, setChoice] = useState<BusinessTypeKey | ''>('')
  const [target, setTarget] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  const { data } = useQuery<BusinessTypeStatus>({
    queryKey: ['business-type'],
    queryFn: businessTypeApi.get,
    enabled: isAdmin,
    staleTime: 5 * 60_000,
    retry: false,
  })

  if (!isAdmin || !data) return null
  if (!data.can_change && !saved) return null

  const startEdit = () => {
    setChoice(isBusinessTypeKey(data.business_type) ? data.business_type : '')
    setTarget(data.target_customers || '')
    setError('')
    setEditing(true)
  }

  const save = async () => {
    if (!choice) return
    const who = target.trim()
    if (choice === 'custom' && who.length < TARGET_CUSTOMERS_MIN) {
      setError('Tell us who you sell to (at least 3 characters).')
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await businessTypeApi.change({
        business_type: choice,
        ...(choice === 'custom' ? { target_customers: who } : {}),
      })
      // Same words the visitor saw at signup, not the backend's internal label.
      setSaved(isBusinessTypeKey(res.business_type) ? businessType(res.business_type).label : res.label)
      setEditing(false)
      await queryClient.invalidateQueries({ queryKey: ['business-type'] })
      // Refresh the line-of-business switcher so it shows the new type now.
      try {
        const lobs = await api.get('/lob/')
        useLobStore.getState().setLobs(lobs.data)
      } catch {
        /* switcher refreshes on next load */
      }
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const by = deadlineText(data.change_deadline)
  const current = isBusinessTypeKey(data.business_type) ? businessType(data.business_type).label : data.label

  return (
    <section
      aria-labelledby="business-type-heading"
      className="flex items-start gap-3 rounded-xl border border-primary-200 bg-primary-50 p-4 text-primary-900 dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-100"
    >
      <Briefcase className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        <h2 id="business-type-heading" className="font-semibold">
          {saved ? `Business type changed to ${saved}` : `Your workspace is set up for ${current}`}
        </h2>
        <p className="mt-1">
          {saved
            ? 'Lead sources for your new business type apply from the next run.'
            : `That decides where your leads come from.${by ? ` Not right? You can change it until ${by} or until your first lead run.` : ''}`}
        </p>

        {editing ? (
          <div className="mt-3 space-y-3">
            <fieldset>
              <legend className="text-xs font-medium">What do you sell?</legend>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {BUSINESS_TYPES.map((bt) => (
                  <label
                    key={bt.key}
                    className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 ${
                      choice === bt.key
                        ? 'border-primary-600 bg-white font-semibold dark:bg-gray-900'
                        : 'border-primary-200 bg-white/60 dark:border-primary-800 dark:bg-gray-900/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="business-type-change"
                      value={bt.key}
                      checked={choice === bt.key}
                      onChange={() => setChoice(bt.key)}
                      className="h-4 w-4 text-primary-600"
                    />
                    {bt.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {choice === 'custom' && (
              <div>
                <label htmlFor="business-type-target" className="block text-xs font-medium">
                  Who do you sell to?
                </label>
                <input
                  id="business-type-target"
                  type="text"
                  value={target}
                  maxLength={TARGET_CUSTOMERS_MAX}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="e.g. dental clinics, logistics companies"
                  className="mt-1 w-full rounded-md border border-primary-200 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-primary-800 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={save}
                disabled={saving || !choice || choice === data.business_type}
                className="min-h-[40px] rounded-md bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-700 disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save business type'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium hover:bg-primary-100 dark:hover:bg-primary-900/40"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          !saved && (
            <button
              type="button"
              onClick={startEdit}
              className="mt-3 min-h-[40px] rounded-md border border-primary-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-primary-100 dark:border-primary-700 dark:bg-gray-900 dark:hover:bg-primary-900/40"
            >
              Change business type
            </button>
          )
        )}
      </div>
    </section>
  )
}
