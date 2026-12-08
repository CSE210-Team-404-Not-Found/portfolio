// Both people change the project before syncing (docs/collaboration.md,
// "Edit counts: the rules"). The popup says so, and either way out leaves one
// copy ahead of both, which the other person then gets as a normal update.
// Carla and Alice, a new project each test.
import type { Browser, Page } from '@playwright/test'
import { expect, test } from './coverage.ts'
import { ALICE, CARLA, signIn } from './steps.ts'
import {
  acceptInvite,
  addCollaborator,
  closeBrowser,
  copyInviteLink,
  editSummary,
  expectNoUpdates,
  openAs,
  startProject,
  takeChanges,
  updatesPopup,
} from './collaboration-steps.ts'

/** Carla starts a project and Alice joins it; then each changes the summary without syncing. */
async function bothChangeIt(browser: Browser, page: Page) {
  await signIn(page, CARLA)
  await startProject(page)
  await addCollaborator(page, ALICE)
  const inviteUrl = await copyInviteLink(page, ALICE)
  const alice = await openAs(browser, ALICE)
  await acceptInvite(alice, ALICE, inviteUrl)
  await editSummary(page, "Carla's draft")
  await editSummary(alice, "Alice's draft")
  return alice
}

/** Someone's row in the updates popup, which says when you both made changes. */
const updateRow = (page: Page, handle: string) =>
  updatesPopup(page).getByRole('listitem').filter({ hasText: `@${handle}` })

test('when both change it, taking theirs keeps both edits counted', async ({ browser, page }) => {
  test.slow()
  const alice = await bothChangeIt(browser, page)

  // Carla is warned that taking Alice's version replaces her own change.
  await page.reload()
  await expect(updateRow(page, ALICE)).toContainText('You both made changes')
  await takeChanges(page, ALICE, "Alice's draft", { conflict: true })

  // Carla's copy now counts both edits, so it's ahead of Alice's: a normal update for her,
  // with nothing different to show, since its content is hers.
  await alice.reload()
  await expect(updateRow(alice, CARLA)).toBeVisible()
  await expect(updateRow(alice, CARLA)).not.toContainText('You both made changes')
  await updateRow(alice, CARLA).getByRole('link', { name: `Review @${CARLA}'s changes` }).click()
  await expect(alice.getByText('The text and thumbnail are the same in both versions.')).toBeVisible()
  await alice.getByRole('button', { name: 'Take their changes' }).click()
  await expect(alice.getByText("Alice's draft", { exact: true })).toBeVisible()

  // The copies match, so neither is offered anything.
  await expectNoUpdates(alice, CARLA)
  await expectNoUpdates(page, ALICE)
  await closeBrowser(alice)
})

test('when both change it, keeping mine is offered to the other as a normal update', async ({ browser, page }) => {
  test.slow()
  const alice = await bothChangeIt(browser, page)

  // Carla keeps her version: only the edit counts change.
  await page.reload()
  await updateRow(page, ALICE).getByRole('link', { name: `Review @${ALICE}'s changes` }).click()
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await expect(page.getByText("Carla's draft", { exact: true })).toBeVisible()

  // Alice isn't told about a conflict: Carla's copy is ahead of hers, so it's a normal
  // update, and the review shows Carla's words replacing hers.
  await alice.reload()
  await expect(updateRow(alice, CARLA)).toBeVisible()
  await expect(updateRow(alice, CARLA)).not.toContainText('You both made changes')
  await updateRow(alice, CARLA).getByRole('link', { name: `Review @${CARLA}'s changes` }).click()
  await expect(alice.locator('ins', { hasText: 'Carla' })).toBeVisible()
  await expect(alice.locator('del', { hasText: 'Alice' })).toBeVisible()
  await alice.getByRole('button', { name: 'Take their changes' }).click()
  await expect(alice.getByText("Carla's draft", { exact: true })).toBeVisible()

  await expectNoUpdates(alice, CARLA)
  await expectNoUpdates(page, ALICE)
  await closeBrowser(alice)
})
