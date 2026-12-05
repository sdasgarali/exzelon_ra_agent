import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, loginAsAdmin, getAdminEmail } from './helpers/auth'
import { apiGet, apiRequest } from './helpers/api'
import { takeScreenshot } from './helpers/screenshots'

// Tests 2–3 create a throwaway user, change its role, then delete it. A non-super-admin
// user must belong to a tenant, so they run only when E2E_TENANT_NAME names a tenant
// that exists for testing — never a real customer workspace.
const E2E_TENANT_NAME = process.env.E2E_TENANT_NAME || ''
let createdEmail: string | null = null

test.describe.serial('User Management — Super Admin', () => {
  // 0. Ensure admin@neuraforz.com is set to 'admin' role (repair from previous test runs)
  test('0. Ensure admin user has admin role (setup)', async ({ page }) => {
    await loginAsSuperAdmin(page)
    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })

    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })

    // Find the admin user row by email
    const adminEmail = getAdminEmail()
    const adminRow = table.locator('tbody tr').filter({ hasText: adminEmail })
    const adminRowCount = await adminRow.count()

    if (adminRowCount > 0) {
      // Check if the role badge already says 'admin'
      const roleBadge = adminRow.first().locator('span.rounded-full').first()
      const roleText = (await roleBadge.textContent())?.trim().toLowerCase() || ''

      if (roleText !== 'admin') {
        // Need to fix the role — click Edit on this row
        const editBtn = adminRow.first().locator('button', { hasText: 'Edit' })
        if (await editBtn.count() > 0) {
          await editBtn.first().click()
          const modal = page.locator('.fixed.inset-0').filter({ has: page.getByText('Edit User') })
          await expect(modal).toBeVisible({ timeout: 10000 })
          const roleSelect = modal.locator('select')
          await roleSelect.selectOption('admin')
          const updateBtn = modal.getByRole('button', { name: /^Update$/i })
          await updateBtn.click()
          await expect(modal).not.toBeVisible({ timeout: 15000 })
        }
      }
    }
  })

  test('1. User list loads with all users visible in table', async ({ page }) => {
    await loginAsSuperAdmin(page)

    // Navigate to User Management page
    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })

    // Verify page heading
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })

    // Wait for the table to render (loading spinner should disappear)
    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })

    // Verify table headers are present
    await expect(table.locator('th', { hasText: 'Name' })).toBeVisible()
    await expect(table.locator('th', { hasText: 'Email' })).toBeVisible()
    await expect(table.locator('th', { hasText: 'Role' })).toBeVisible()
    await expect(table.locator('th', { hasText: 'Status' })).toBeVisible()

    // Verify at least one data row exists (not the loading or empty state)
    const dataRows = table.locator('tbody tr').filter({ hasNot: page.locator('text=Loading users') })
    const rowCount = await dataRows.count()
    expect(rowCount).toBeGreaterThanOrEqual(1)

    // Verify "No users found." is NOT shown
    await expect(page.getByText('No users found.')).not.toBeVisible()

    await takeScreenshot(page, 'users_list_sa')
  })

  test('2. Create new user via Add User modal', async ({ page }) => {
    test.skip(!E2E_TENANT_NAME, 'Set E2E_TENANT_NAME to a dedicated test tenant to run user create/edit/delete')
    await loginAsSuperAdmin(page)

    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })

    // Wait for the table to fully load (wait for a data row)
    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })
    await page.waitForTimeout(2000) // Allow table data to settle

    // Click "Add User" button
    const addUserBtn = page.getByRole('button', { name: /add user/i })
    await expect(addUserBtn).toBeVisible({ timeout: 10000 })
    await addUserBtn.click()

    // Verify the modal opens with "Create User" title
    const modal = page.locator('.fixed.inset-0').filter({ has: page.getByText('Create User') })
    await expect(modal).toBeVisible({ timeout: 10000 })

    // Generate a unique test email using timestamp
    const timestamp = Date.now()
    const testEmail = `e2e.test.user.${timestamp}@test.com`
    const testName = `E2E Test User ${timestamp}`
    const testPassword = 'TestPass123!@#'

    // Fill out the form
    // Email field
    const emailInput = modal.locator('input[type="email"]')
    await emailInput.fill(testEmail)

    // Password field
    const passwordInput = modal.locator('input[type="password"]')
    await passwordInput.fill(testPassword)

    // Full Name field
    const nameInput = modal.locator('input[type="text"]').first()
    await nameInput.fill(testName)

    // Role, then tenant (the tenant select is shown to super admins only)
    await modal.locator('select').first().selectOption('recruiter')
    await modal.locator('select').nth(1).selectOption({ label: E2E_TENANT_NAME })

    await takeScreenshot(page, 'users_create_form_filled')

    // Submit the form by clicking the "Create" button inside the modal
    const createBtn = modal.getByRole('button', { name: /^Create$/i })
    await createBtn.click()

    // Wait for success message to appear
    const successAlert = page.locator('.bg-green-50, [class*="bg-green"]').filter({ hasText: /created successfully/i })
    await expect(successAlert).toBeVisible({ timeout: 15000 })

    // Verify the modal closed
    await expect(modal).not.toBeVisible({ timeout: 5000 })

    // Verify the new user appears in the table
    await expect(page.getByRole('cell', { name: testEmail })).toBeVisible({ timeout: 10000 })
    createdEmail = testEmail

    await takeScreenshot(page, 'users_create_success')
  })

  test('3. Change the E2E user\'s role via Edit modal, then delete it', async ({ page }) => {
    test.skip(!createdEmail, 'Needs the user created by test 2 (set E2E_TENANT_NAME)')
    const email = createdEmail!
    await loginAsSuperAdmin(page)

    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })
    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })

    try {
      // Only ever touch the throwaway user from test 2 — never a real account.
      const row = table.locator('tbody tr').filter({ hasText: email })
      await expect(row).toHaveCount(1, { timeout: 10000 })
      await row.locator('button', { hasText: 'Edit' }).click()

      const modal = page.locator('.fixed.inset-0').filter({ has: page.getByText('Edit User') })
      await expect(modal).toBeVisible({ timeout: 10000 })
      const roleSelect = modal.locator('select').first()
      await expect(roleSelect).toHaveValue('recruiter')
      await roleSelect.selectOption('bdm')

      await takeScreenshot(page, 'users_edit_role_change')

      await modal.getByRole('button', { name: /^Update$/i }).click()
      const successAlert = page.locator('.bg-green-50, [class*="bg-green"]').filter({ hasText: /updated successfully/i })
      await expect(successAlert).toBeVisible({ timeout: 15000 })
      await expect(modal).not.toBeVisible({ timeout: 5000 })

      await takeScreenshot(page, 'users_edit_role_success')
    } finally {
      // Always remove the throwaway user, even if an assertion above failed.
      const list = await apiGet(page, '/users')
      const user = Array.isArray(list.body) ? list.body.find((u: any) => u.email === email) : null
      if (user) {
        const del = await apiRequest(page, 'DELETE', `/users/${user.user_id}`)
        expect(del.status).toBe(204)
      }
      createdEmail = null
    }
  })

  test('4. User roles displayed as colored badges in the table', async ({ page }) => {
    await loginAsSuperAdmin(page)

    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })

    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })

    // Wait for data rows to load
    const dataRows = table.locator('tbody tr')
    await expect(dataRows.first()).toBeVisible({ timeout: 15000 })

    // Role badges use the class pattern: inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
    const roleBadges = table.locator('tbody span.rounded-full.text-xs.font-medium')
    const badgeCount = await roleBadges.count()
    expect(badgeCount).toBeGreaterThanOrEqual(1)

    // Verify badges contain valid role text (role.replace('_', ' '))
    const validRoles = ['super admin', 'admin', 'bdm', 'recruiter']
    for (let i = 0; i < Math.min(badgeCount, 5); i++) {
      const text = await roleBadges.nth(i).textContent()
      const normalizedText = text?.trim().toLowerCase() || ''
      // Check if badge text matches one of the valid roles
      const isValidRole = validRoles.some((role) => normalizedText === role)
      // Also match status badges (Active/Inactive) which use the same class
      const isStatusBadge = normalizedText === 'active' || normalizedText === 'inactive'
      expect(isValidRole || isStatusBadge).toBeTruthy()
    }

    // Verify role-specific badge color classes exist in the DOM
    // super_admin: bg-red-100
    // admin: bg-purple-100
    // bdm: bg-blue-100
    // recruiter: bg-gray-100
    const superAdminBadge = table.locator('span.rounded-full', { hasText: 'super admin' })
    if (await superAdminBadge.count() > 0) {
      const classes = await superAdminBadge.first().getAttribute('class')
      expect(classes).toContain('bg-red-')
    }

    const adminBadge = table.locator('span.rounded-full', { hasText: /^admin$/i })
    if (await adminBadge.count() > 0) {
      const classes = await adminBadge.first().getAttribute('class')
      expect(classes).toContain('bg-purple-')
    }

    await takeScreenshot(page, 'users_role_badges')
  })
})

test.describe.serial('User Management — Admin', () => {
  test('5. User list loads for admin user', async ({ page }) => {
    await loginAsAdmin(page)

    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })

    // Admin should be able to access the page
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 30000 })

    // Table should render with data
    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })

    // Verify at least one row of data exists
    const dataRows = table.locator('tbody tr').filter({ hasNot: page.locator('text=Loading users') })
    const rowCount = await dataRows.count()
    expect(rowCount).toBeGreaterThanOrEqual(1)

    // One user, one workspace (2026-09-23): a customer admin cannot add users —
    // only super admin can (see pricing-credits.spec.ts "has no Add User button").
    await expect(page.getByRole('button', { name: /add user/i })).toHaveCount(0)

    await takeScreenshot(page, 'users_list_admin')
  })

  test('6. Admin cannot create users or edit super_admin rows', async ({ page }) => {
    await loginAsAdmin(page)

    await page.goto('/dashboard/users', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible({ timeout: 15000 })

    // Wait for table to load
    const table = page.locator('table')
    await expect(table).toBeVisible({ timeout: 15000 })
    await page.waitForTimeout(2000)

    // No user-creation entry point for a customer admin (single-user workspace),
    // so there is no way to grant super_admin from this screen.
    await expect(page.getByRole('button', { name: /add user/i })).toHaveCount(0)

    // Check if super_admin rows have disabled Edit buttons
    const saRow = table.locator('tbody tr').filter({ hasText: 'super admin' })
    if (await saRow.count() > 0) {
      const editBtn = saRow.first().locator('button', { hasText: 'Edit' })
      if (await editBtn.count() > 0) {
        const isDisabled = await editBtn.first().isDisabled()
        expect(isDisabled).toBeTruthy()
      }
    }

    await takeScreenshot(page, 'users_admin_restricted_roles')
  })
})
