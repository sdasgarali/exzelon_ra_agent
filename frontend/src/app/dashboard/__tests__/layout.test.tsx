import { render as rtlRender, screen, waitFor, act, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

// The layout reads the plan (usePlanFeatures -> React Query), so it needs a client.
function render(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

// Mock the store
const mockUser = {
  user_id: 1,
  email: 'admin@test.com',
  full_name: 'Admin User',
  role: 'super_admin',
  is_active: true,
}

jest.mock('@/lib/store', () => ({
  // Zustand hooks are called both bare and with a selector (usePlanFeatures).
  useAuthStore: (selector?: (s: Record<string, unknown>) => unknown) => {
    const state = {
      user: mockUser,
      token: 'test-token',
      logout: jest.fn(),
      isAuthenticated: () => true,
    }
    return selector ? selector(state) : state
  },
}))

jest.mock('@/lib/api', () => ({
  warmupApi: {
    getUnreadCount: jest.fn().mockResolvedValue({ unread_count: 0 }),
  },
  tenantsApi: {
    list: jest.fn().mockResolvedValue({ items: [] }),
    impersonate: jest.fn().mockResolvedValue({}),
  },
  authApi: {
    me: jest.fn().mockResolvedValue({ user_id: 1, tenant: null }),
  },
  // usePlanFeatures (feature-aware nav). Unmetered = super admin: every item visible.
  billingApi: {
    usage: jest.fn().mockResolvedValue({ metered: false, features: null, plan: null }),
  },
}))

jest.mock('@/components/error-boundary', () => ({
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

jest.mock('@/components/offline-banner', () => ({
  OfflineBanner: () => null,
}))

jest.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: jest.fn() }),
}))

jest.mock('@/hooks/use-keyboard-shortcuts', () => ({
  useKeyboardShortcuts: () => ({
    helpOpen: false,
    setHelpOpen: jest.fn(),
    shortcuts: [],
  }),
}))

// Public site info (support email for the Help menu) — no network in tests.
jest.mock('@/lib/use-site-info', () => ({
  useSiteInfo: () => ({
    support_email: 'help@example.test',
    privacy_email: 'privacy@example.test',
    legal_entity_name: '',
    legal_address: '',
    legal_jurisdiction: '',
    terms_version: '',
    payments_enabled: false,
  }),
}))

const mockStartTour = jest.fn()
jest.mock('@/hooks/use-tour', () => ({
  useTour: () => ({ startTour: mockStartTour }),
}))

// Mock next/link to avoid app router dependency
jest.mock('next/link', () => {
  return ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>
})

import DashboardLayout from '../dashboard-shell'

describe('DashboardLayout', () => {
  afterEach(() => {
    jest.clearAllTimers()
  })

  test('renders sidebar with brand logo', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Test Content</div></DashboardLayout>)
    })
    await waitFor(() => {
      // Brand is rendered as the NeuraLeads lockup image, not literal text.
      expect(screen.getAllByAltText('NeuraLeads').length).toBeGreaterThanOrEqual(1)
    })
  })

  test('renders children content', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Test Content</div></DashboardLayout>)
    })
    await waitFor(() => {
      expect(screen.getByText('Test Content')).toBeInTheDocument()
    })
  })

  // The sidebar render is shared by the desktop + mobile-drawer layouts, so
  // user/avatar/nav elements legitimately appear more than once — assert with
  // *AllBy* rather than the single-match getByText.
  test('shows user email initial in avatar', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })
    await waitFor(() => {
      expect(screen.getAllByText('A').length).toBeGreaterThanOrEqual(1)
    })
  })

  test('shows user display name', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })
    await waitFor(() => {
      expect(screen.getAllByText('Admin User').length).toBeGreaterThanOrEqual(1)
    })
  })

  test('renders navigation links for super_admin', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })

    const navLinks = [
      'Dashboard', 'Leads', 'Clients', 'Contacts', 'Validation',
      'Outreach', 'Email Templates', 'Mailboxes', 'Warmup Engine',
      'Pipelines', 'User Management', 'Roles & Permissions',
      'Data Backups', 'Settings'
    ]

    await waitFor(() => {
      for (const link of navLinks) {
        expect(screen.getAllByText(link).length).toBeGreaterThanOrEqual(1)
      }
    })
  })

  test('renders sign out button', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })
    // Sign out lives inside the profile dropdown — open it via the profile
    // trigger (the user's name), then assert the item is present.
    const profileTrigger = screen.getAllByText('Admin User')[0]
    await act(async () => {
      fireEvent.click(profileTrigger)
    })
    await waitFor(() => {
      expect(screen.getAllByText('Sign out').length).toBeGreaterThanOrEqual(1)
    })
  })

  test('Help menu offers documentation, email support and replay tour', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })
    const trigger = screen.getByRole('button', { name: 'Help' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu', { name: 'Help' })).not.toBeInTheDocument()

    await act(async () => {
      fireEvent.click(trigger)
    })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const docs = screen.getByRole('menuitem', { name: /Documentation/ })
    expect(docs).toHaveAttribute('href', '/documentation')

    const support = screen.getByRole('menuitem', { name: /Email support/ })
    expect(support.getAttribute('href')).toMatch(/^mailto:help@example\.test\?/)

    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /Replay tour/ }))
    })
    expect(mockStartTour).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu', { name: 'Help' })).not.toBeInTheDocument()
  })

  test('Help menu closes on Escape', async () => {
    await act(async () => {
      render(<DashboardLayout><div>Content</div></DashboardLayout>)
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Help' }))
    })
    expect(screen.getByRole('menu', { name: 'Help' })).toBeInTheDocument()
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('menu', { name: 'Help' })).not.toBeInTheDocument()
  })
})
