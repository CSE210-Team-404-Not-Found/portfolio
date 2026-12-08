// Steps that several tests share: signing in as a seeded account, and making a
// project. The accounts and their password are the local network's
// (docs/local-network.md); nothing here works against the real one.
import type { Page } from '@playwright/test'
import { expect } from './coverage.ts'

export const ALICE = 'alice.test'
export const BOB = 'bob.test'
export const CARLA = 'carla.test'
export const DAN = 'dan.test'
export const EVE = 'eve.test'
const PASSWORD = 'hunter2'

/** Signs in through the app's form and the PDS's own sign-in and consent pages, ending on the profile. */
export async function signIn(page: Page, handle: string) {
  await page.goto('/login')
  await page.getByLabel('Handle').fill(handle)
  await page.getByRole('button', { name: 'Sign in' }).click()
  // The PDS's sign-in page arrives with the handle filled in.
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Authorize' }).click()
  // Back in the app, which sends signed-in visitors to their profile.
  await expect(page.getByRole('banner').getByText(`@${handle}`)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Selected work' })).toBeVisible()
}

/** From the signed-in account's profile, makes a project and waits for its page. */
export async function createProject(page: Page, title: string, summary: string, description: string) {
  await page.getByRole('link', { name: /^Add (a|your first) project$/ }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Summary').fill(summary)
  // The description is a rich text editor, which takes typing rather than fill.
  await page.getByRole('textbox', { name: 'Description' }).click()
  await page.keyboard.type(description)
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

/** A title no earlier run used: a network that stays up keeps every project. */
export function uniqueTitle(base: string) {
  return `${base} ${Date.now()}`
}

/** A 1×1 PNG, enough for the thumbnail and image inputs. */
export function pngFile(name: string) {
  return {
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    ),
  }
}
