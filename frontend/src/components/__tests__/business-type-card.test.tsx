import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BusinessTypeCard } from '../business-type-card'

const mockGet = jest.fn()
const mockChange = jest.fn()
const mockApiGet = jest.fn()
jest.mock('@/lib/api', () => {
  const actual = jest.requireActual('@/lib/api')
  return {
    getApiError: actual.getApiError,
    api: { get: (...a: any[]) => mockApiGet(...a) },
    businessTypeApi: { get: () => mockGet(), change: (d: any) => mockChange(d) },
  }
})

let mockRole = 'admin'
jest.mock('@/lib/store', () => ({ useAuthStore: () => ({ user: { role: mockRole } }) }))
const mockSetLobs = jest.fn()
jest.mock('@/lib/lob-store', () => ({ useLobStore: { getState: () => ({ setLobs: mockSetLobs }) } }))

const OPEN = {
  business_type: 'staffing',
  label: 'Staffing & Recruiting',
  target_customers: null,
  can_change: true,
  change_deadline: '2026-12-13T15:00:00Z',
  reason: null,
}

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <BusinessTypeCard />
    </QueryClientProvider>,
  )
}

describe('BusinessTypeCard', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRole = 'admin'
  })

  test('admin inside the window sees the type and the deadline', async () => {
    mockGet.mockResolvedValue(OPEN)
    renderCard()
    expect(await screen.findByText('Your workspace is set up for Staffing & recruiting')).toBeInTheDocument()
    expect(screen.getByText(/You can change it until Dec 13 or until your first lead run/)).toBeInTheDocument()
  })

  test('hidden once the window has closed', async () => {
    mockGet.mockResolvedValue({ ...OPEN, can_change: false, reason: 'The 7-day window to change your business type has passed' })
    const { container } = renderCard()
    await waitFor(() => expect(mockGet).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  test('hidden for non-admins (and never asks the API)', () => {
    mockRole = 'recruiter'
    const { container } = renderCard()
    expect(container).toBeEmptyDOMElement()
    expect(mockGet).not.toHaveBeenCalled()
  })

  test('switches to "Something else" with who they sell to, then refreshes the LOB switcher', async () => {
    mockGet.mockResolvedValue(OPEN)
    mockChange.mockResolvedValue({ business_type: 'custom', label: 'Custom', target_customers: 'dental clinics' })
    mockApiGet.mockResolvedValue({ data: [{ lob_id: 9, lob_type: 'custom' }] })
    const user = userEvent.setup()
    renderCard()
    await user.click(await screen.findByRole('button', { name: 'Change business type' }))

    const save = screen.getByRole('button', { name: 'Save business type' })
    expect(save).toBeDisabled() // current type still selected

    await user.click(screen.getByRole('radio', { name: 'Something else' }))
    await user.click(save)
    expect(screen.getByRole('alert')).toHaveTextContent('Tell us who you sell to')
    expect(mockChange).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Who do you sell to?'), 'dental clinics')
    await user.click(save)
    await waitFor(() =>
      expect(mockChange).toHaveBeenCalledWith({ business_type: 'custom', target_customers: 'dental clinics' }),
    )
    expect(await screen.findByText('Business type changed to Something else')).toBeInTheDocument()
    await waitFor(() => expect(mockSetLobs).toHaveBeenCalledWith([{ lob_id: 9, lob_type: 'custom' }]))
  })

  test('shows the API refusal (e.g. window closed meanwhile)', async () => {
    mockGet.mockResolvedValue(OPEN)
    mockChange.mockRejectedValue({ response: { status: 403, data: { detail: 'Your first lead run has already started with this business type. Contact support to change it.' } } })
    const user = userEvent.setup()
    renderCard()
    await user.click(await screen.findByRole('button', { name: 'Change business type' }))
    await user.click(screen.getByRole('radio', { name: 'Healthcare billing & RCM' }))
    await user.click(screen.getByRole('button', { name: 'Save business type' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Contact support to change it')
  })
})
