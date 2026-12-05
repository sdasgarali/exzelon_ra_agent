import { Page, expect } from '@playwright/test'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as dotenv from 'dotenv'

// Load credentials from .env.test
const envPath = path.resolve(__dirname, '../../.env.test')
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath })
}

const SA_EMAIL = process.env.SA_EMAIL || ''
const SA_PASSWORD = process.env.SA_PASSWORD || ''
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || ''
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''

// Throttle logins to stay under the API's 5/min login rate limit.
// The last-login time is kept in a temp file, not in memory: Playwright starts a fresh
// worker after every failed test, which used to reset an in-memory timer and burst
// logins into 429s — turning one failure into a chain of login timeouts.
const MIN_LOGIN_INTERVAL_MS = 13000 // ~13s between logins = max 4.6/min, safely under 5/min
const LAST_LOGIN_FILE = path.join(os.tmpdir(), 'neuraleads-e2e-last-login')

function readLastLoginTime(): number {
  try {
    return Number(fs.readFileSync(LAST_LOGIN_FILE, 'utf8')) || 0
  } catch {
    return 0
  }
}

async function throttleLogin() {
  const lastLoginTime = readLastLoginTime()
  const elapsed = Date.now() - lastLoginTime
  if (elapsed < MIN_LOGIN_INTERVAL_MS && lastLoginTime > 0) {
    const wait = MIN_LOGIN_INTERVAL_MS - elapsed
    await new Promise(resolve => setTimeout(resolve, wait))
  }
  fs.writeFileSync(LAST_LOGIN_FILE, String(Date.now()))
}

export async function loginAsSuperAdmin(page: Page) {
  await doLogin(page, SA_EMAIL, SA_PASSWORD)
}

export async function loginAsAdmin(page: Page) {
  await doLogin(page, ADMIN_EMAIL, ADMIN_PASSWORD)
}

async function doLogin(page: Page, email: string, password: string) {
  await throttleLogin()
  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', password)
  await page.click('button[type="submit"]')
  // Wait for redirect to dashboard (use regex pattern for reliability)
  await page.waitForURL(/\/dashboard/, { timeout: 30000 })
  // Wait for sidebar to render (confirms auth loaded). The layout renders the nav twice —
  // the mobile drawer (hidden at desktop width) comes first in the DOM — so wait on the visible one.
  await page.locator('nav[aria-label="Main navigation"]:visible').first().waitFor({ timeout: 15000 })
}

export async function loginWithCredentials(page: Page, email: string, password: string) {
  await throttleLogin()
  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', password)
  await page.click('button[type="submit"]')
}

export async function logout(page: Page) {
  // Desktop: the profile menu lives in the top bar ("Open profile menu"). The sidebar
  // copy exists only inside the mobile drawer, so prefer whichever button is visible.
  const topbarProfile = page.locator('button[aria-label="Open profile menu"]:visible').first()
  const drawerProfile = page.locator('nav[aria-label="Main navigation"]:visible').first().locator('..').locator('button').last()
  const profileBtn = (await topbarProfile.count()) > 0 ? topbarProfile : drawerProfile
  await profileBtn.click()
  // Wait for the dropdown and click the visible Sign out (the drawer renders a hidden copy)
  const signOutBtn = page.locator('button:visible', { hasText: 'Sign out' }).first()
  await signOutBtn.waitFor({ state: 'visible', timeout: 5000 })
  await signOutBtn.click()
  // Wait for redirect to login
  await page.waitForURL('**/login', { timeout: 15000 })
}

export function getSAEmail() { return SA_EMAIL }
export function getAdminEmail() { return ADMIN_EMAIL }
