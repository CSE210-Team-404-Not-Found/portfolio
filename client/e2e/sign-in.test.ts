// Sign-in through the PDS's OAuth pages as a seeded account
// (docs/local-network.md), and what the client shows afterwards.
import type { Page } from '@playwright/test'
import { expect, test } from './coverage.ts'

const HANDLE = 'alice.test'
const PASSWORD = 'hunter2'

/** From the home page through the app's sign-in form to the PDS's consent page. */
async function reachConsent(page: Page) {
  await page.goto('/')
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
  await page.getByLabel('Handle').fill(HANDLE)
  await page.getByRole('button', { name: 'Sign in' }).click()
  // The PDS's sign-in page arrives with the handle filled in.
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

test('signs in and out', async ({ page }) => {
  await reachConsent(page)
  await page.getByRole('button', { name: 'Authorize' }).click()

  // Sign-in returns to the home page, with the account in the header.
  await expect(page.getByRole('banner').getByText(`@${HANDLE}`)).toBeVisible()
  await expect(page.getByText('You are signed in')).toBeVisible()

  // Sign out sits in the account's menu, which opens on hover.
  await page.getByRole('banner').getByText(`@${HANDLE}`).hover()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
})

test('reports a denied sign-in', async ({ page }) => {
  await reachConsent(page)
  await page.getByRole('button', { name: 'Deny access' }).click()

  // Back on the home page, the banner says so and offers to try again.
  const alert = page.getByRole('alert')
  await expect(alert).toBeVisible()
  await expect(alert.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
