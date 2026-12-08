// Steps the collaboration tests share (docs/collaboration.md): opening a
// browser per person, inviting, accepting, editing and taking changes. Each
// test makes its own project, so tests can share the seeded accounts: a
// project's collaborators and edit counts live in its own records.
import type { Browser, Page } from '@playwright/test'
import { expect, saveCoverage, withCoverage } from './coverage.ts'
import { createProject, signIn, uniqueTitle } from './steps.ts'

/** A browser of their own for one more person, signed in. */
export async function openAs(browser: Browser, handle: string) {
  const context = await withCoverage(await browser.newContext())
  const page = await context.newPage()
  await signIn(page, handle)
  return page
}

/** Closes a browser from openAs, keeping what it counted for coverage. */
export async function closeBrowser(page: Page) {
  await saveCoverage(page.context())
  await page.context().close()
}

export const collaboratorsSection = (page: Page) => page.getByRole('region', { name: 'Collaborators' })

/** Someone's row in the Collaborators section, which holds their status. */
export const collaboratorRow = (page: Page, handle: string) =>
  collaboratorsSection(page)
    .getByRole('listitem')
    .filter({ has: page.getByText(`@${handle}`, { exact: true }) })

/** Makes a project and opens it, from the signed-in person's profile. */
export async function startProject(page: Page, base = 'Shared Map') {
  const title = uniqueTitle(base)
  await createProject(page, title, 'First draft', 'A map we make together.')
  return title
}

/** Adds them from the account search on your own project; they show as Pending. */
export async function addCollaborator(page: Page, handle: string) {
  const section = collaboratorsSection(page)
  await section.getByLabel('Add a collaborator').fill(handle.split('.')[0])
  await section.getByRole('button', { name: `@${handle}` }).click()
  await expect(collaboratorRow(page, handle)).toContainText('Pending')
}

/** The invite link from a pending collaborator's row. It is the same for everyone you invite. */
export async function copyInviteLink(page: Page, handle: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const row = collaboratorRow(page, handle)
  await row.getByRole('button', { name: 'Copy invite link' }).click()
  await expect(row.getByRole('button', { name: 'Copied' })).toBeVisible()
  return page.evaluate(() => navigator.clipboard.readText())
}

/** Makes a group invite to `handles` from your own project, which adds them as Pending, and gives back its link. */
export async function createGroupInvite(page: Page, handles: string[]) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await collaboratorsSection(page).getByRole('button', { name: 'Invite a group' }).click()
  const dialog = page.getByRole('dialog', { name: 'Invite a group' })
  for (const handle of handles) {
    await dialog.getByLabel('Add someone').fill(handle.split('.')[0])
    await dialog.getByRole('button', { name: `@${handle}` }).click()
    await expect(dialog.getByText(`@${handle}`, { exact: true })).toBeVisible()
  }
  await dialog.getByRole('button', { name: 'Create invite link' }).click()
  await dialog.getByRole('button', { name: 'Copy link' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  await dialog.getByRole('button', { name: 'Done' }).click()
  for (const handle of handles) await expect(collaboratorRow(page, handle)).toContainText('Pending')
  return link
}

/** Opens the invite as `handle`, leaves `untick` off their list, accepts, and waits for their copy. */
export async function acceptInvite(page: Page, handle: string, inviteUrl: string, untick: string[] = []) {
  await page.goto(inviteUrl)
  await expect(page.getByRole('button', { name: 'Accept' })).toBeEnabled()
  for (const other of untick) await inviteCheckbox(page, other).uncheck()
  await page.getByRole('button', { name: 'Accept' }).click()
  // copying the project and its files to their PDS takes a moment
  await expect(page).toHaveURL(new RegExp(`/profile/${handle}/project/`), { timeout: 30_000 })
}

/** Someone on the invite's "You'll collaborate with" list. */
export const inviteCheckbox = (page: Page, handle: string) =>
  page.getByRole('region', { name: "You'll collaborate with" }).getByRole('checkbox', { name: new RegExp(`@${handle.replaceAll('.', '\\.')}`) })

/** Changes the summary of the project that's open and saves it. */
export async function editSummary(page: Page, summary: string) {
  await page.getByRole('button', { name: 'Edit project' }).click()
  await page.getByLabel('Summary').fill(summary)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText(summary, { exact: true })).toBeVisible()
}

/** The popup on your own project listing collaborators with changes you don't have. */
export const updatesPopup = (page: Page) => page.getByRole('dialog', { name: 'Collaborators made changes' })

/** Reloads your project, opens `from`'s changes from the popup, takes them, and checks the summary came across. */
export async function takeChanges(page: Page, from: string, summary: string, { conflict = false } = {}) {
  await page.reload()
  await updatesPopup(page).getByRole('link', { name: `Review @${from}'s changes` }).click()
  await expect(page.getByRole('heading', { level: 1, name: `Changes from @${from}` })).toBeVisible()
  await page.getByRole('button', { name: conflict ? 'Take theirs' : 'Take their changes' }).click()
  await expect(page.getByText(summary, { exact: true })).toBeVisible({ timeout: 15_000 })
}

/**
 * Reloads and checks no collaborator has changes for you. Waits for `joined` to
 * show as Joined first: status and the popup come from the same reads, so by
 * then the popup would have appeared if it were going to.
 */
export async function expectNoUpdates(page: Page, joined: string) {
  await page.reload()
  await expect(collaboratorRow(page, joined)).toContainText('Joined')
  await expect(updatesPopup(page)).toHaveCount(0)
}
