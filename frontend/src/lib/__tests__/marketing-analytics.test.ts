import { deviceClass, sessionId, trackMarketingEvent, utmParams } from '../marketing-analytics'

describe('marketing analytics client', () => {
  const fetchMock = jest.fn(() => Promise.resolve({ ok: true } as Response))
  const setPrivacy = (dnt: string | null, gpc?: boolean) => {
    Object.defineProperty(navigator, 'doNotTrack', { value: dnt, configurable: true })
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: gpc, configurable: true })
  }

  beforeEach(() => {
    fetchMock.mockClear()
    ;(global as any).fetch = fetchMock
    sessionStorage.clear()
    setPrivacy(null, undefined)
  })

  it('classifies devices by viewport width', () => {
    expect(deviceClass(360)).toBe('mobile')
    expect(deviceClass(768)).toBe('tablet')
    expect(deviceClass(1440)).toBe('desktop')
  })

  it('keeps only the three UTM tags the report uses', () => {
    expect(utmParams('?utm_source=li&utm_medium=social&utm_campaign=dec&utm_term=x&gclid=1')).toEqual({
      utm_source: 'li',
      utm_medium: 'social',
      utm_campaign: 'dec',
    })
  })

  it('reuses one session id per tab', () => {
    const a = sessionId()
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(sessionId()).toBe(a)
  })

  it('posts a CTA click with its position, path and session', () => {
    trackMarketingEvent('cta_click', { position: 'hero' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/marketing\/events$/)
    expect(init.method).toBe('POST')
    expect(init.keepalive).toBe(true)
    const body = JSON.parse(init.body as string)
    expect(body).toMatchObject({ event: 'cta_click', position: 'hero', path: '/', session_id: sessionId() })
    expect(body).not.toHaveProperty('email')
  })

  it.each([
    ['Do Not Track', '1', undefined],
    ['Global Privacy Control', null, true],
  ])('sends nothing when the browser asks not to be tracked (%s)', (_label, dnt, gpc) => {
    setPrivacy(dnt as string | null, gpc as boolean | undefined)
    trackMarketingEvent('page_view')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends an identical event only once within a second (StrictMode double effects)', () => {
    trackMarketingEvent('signup_complete')
    trackMarketingEvent('signup_complete')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    trackMarketingEvent('cta_click', { position: 'after-gate' })
    expect(fetchMock).toHaveBeenCalledTimes(2) // different event: not suppressed
  })

  it('never throws, even if fetch does', () => {
    ;(global as any).fetch = () => {
      throw new Error('network down')
    }
    expect(() => trackMarketingEvent('page_view')).not.toThrow()
  })
})
