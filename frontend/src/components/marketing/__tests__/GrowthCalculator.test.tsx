import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GrowthCalculator from '../GrowthCalculator'
import BuiltForYou from '../BuiltForYou'
import { BUSINESS_TYPES } from '@/lib/business-types'

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

describe('GrowthCalculator', () => {
  test('starts from the documented defaults and states it is the visitor\'s projection', () => {
    render(<GrowthCalculator />)
    expect(screen.getByLabelText(/^Mailboxes/)).toHaveValue('3')
    expect(screen.getByText(/Your numbers, not our claim/)).toBeInTheDocument()
    // 3 mailboxes need Pro
    expect(screen.getByText(/Plan this needs:/)).toHaveTextContent('Pro — $99/mo for 3 mailboxes')
  })

  test('one mailbox drops to Free and says the monthly cap binds', () => {
    render(<GrowthCalculator />)
    fireEvent.change(screen.getByLabelText(/^Mailboxes/), { target: { value: '1' } })
    const plan = screen.getByText(/Plan this needs:/)
    expect(plan).toHaveTextContent('Free — $0 for 1 mailbox')
    expect(plan).toHaveTextContent('sends up to 500 emails a month')
    expect(screen.getByText(/Nothing to pay back on Free/)).toBeInTheDocument()
  })

  test('a zero reply rate gives zero results, honestly', () => {
    render(<GrowthCalculator />)
    fireEvent.change(screen.getByLabelText(/^Reply rate/), { target: { value: '0' } })
    expect(screen.getByText(/In 12 weeks: 0 meetings, 0 deals, \$0 in deal value/)).toBeInTheDocument()
    expect(screen.getByText(/doesn't cover the plan cost within 12 weeks/)).toBeInTheDocument()
  })

  test('the chart is keyboard-readable: arrow keys show a week, Escape hides it', async () => {
    const user = userEvent.setup()
    render(<GrowthCalculator />)
    const chart = screen.getByRole('img', { name: /In 12 weeks:/ })
    chart.focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('status', { name: 'Selected week' })).toHaveTextContent('Week 1')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('status', { name: 'Selected week' })).toHaveTextContent('Week 3')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('status', { name: 'Selected week' })).not.toBeInTheDocument()
  })

  test('has a table view with a row per week', () => {
    render(<GrowthCalculator />)
    const table = screen.getByRole('table', { name: 'Cumulative results by week' })
    expect(within(table).getAllByRole('row')).toHaveLength(1 + 12)
  })

  test('only CTA label is "Start free"', () => {
    render(<GrowthCalculator />)
    expect(screen.getByRole('link', { name: 'Start free' })).toHaveAttribute('href', '/signup')
  })
})

describe('BuiltForYou', () => {
  test('one card per business type, each opening signup with that type picked', () => {
    render(<BuiltForYou />)
    for (const bt of BUSINESS_TYPES) {
      const link = screen.getByRole('link', { name: `Start free as a ${bt.asA}` })
      expect(link).toHaveAttribute('href', `/signup?type=${bt.key}`)
    }
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(BUSINESS_TYPES.length)
  })
})

describe('niceTicks', () => {
  const { niceTicks } = jest.requireActual('../GrowthCalculator')
  test('clean steps, top tick covers the max', () => {
    expect(niceTicks(20_880)).toEqual([0, 5000, 10000, 15000, 20000, 25000])
    expect(niceTicks(274)).toEqual([0, 100, 200, 300])
    expect(niceTicks(0)).toEqual([0, 250])
  })
})

test('y-axis uses one number style', () => {
  render(<GrowthCalculator />)
  const svg = screen.getByRole('img', { name: /In 12 weeks:/ })
  const labels = Array.from(svg.querySelectorAll('text')).map((n) => n.textContent || '')
  const axis = labels.filter((l) => l.startsWith('$') && !l.endsWith('cost') && l !== '$0')
  // the default projection tops out above 10K, so every tick is compact
  expect(axis.length).toBeGreaterThan(2)
  expect(axis.every((l) => l.endsWith('K'))).toBe(true)
})
