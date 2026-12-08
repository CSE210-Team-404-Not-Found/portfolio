// Five people on one project, each in their own browser: everyone joins
// through Alice's invite, and a change from any of them reaches all five.
//
// Lists are personal, and a one-to-one invite doesn't add a newcomer to the
// lists of people who joined earlier, so Alice is the only person everyone is
// joined with. Changes reach the others through her copy: she takes a change,
// then they take hers. collaboration-group-link.test.ts covers the group link,
// which connects everyone with everyone.
import type { Page } from '@playwright/test'
import { expect, test } from './coverage.ts'
import { ALICE, BOB, CARLA, DAN, EVE, signIn } from './steps.ts'
import {
  acceptInvite,
  addCollaborator,
  closeBrowser,
  collaboratorRow,
  copyInviteLink,
  editSummary,
  expectNoUpdates,
  inviteCheckbox,
  openAs,
  startProject,
  takeChanges,
} from './collaboration-steps.ts'

const JOINERS = [BOB, CARLA, DAN, EVE]

test('five people join one project, and a change from any of them reaches all five', async ({ browser, page }) => {
  // five browsers, four copies and twenty syncs
  test.setTimeout(6 * 60_000)
  await signIn(page, ALICE)
  const title = await startProject(page, 'Group Map')
  for (const handle of JOINERS) await addCollaborator(page, handle)
  const inviteUrl = await copyInviteLink(page, BOB)

  // Each joins in turn. The invite offers whoever has joined Alice so far, ticked, and each keeps them.
  const pages = new Map<string, Page>([[ALICE, page]])
  for (const [index, handle] of JOINERS.entries()) {
    const them = await openAs(browser, handle)
    await them.goto(inviteUrl)
    await expect(inviteCheckbox(them, ALICE)).toBeChecked()
    for (const earlier of JOINERS.slice(0, index)) await expect(inviteCheckbox(them, earlier)).toBeChecked()
    for (const later of JOINERS.slice(index + 1)) await expect(inviteCheckbox(them, later)).toHaveCount(0)
    await acceptInvite(them, handle, inviteUrl)
    await expect(them.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(collaboratorRow(them, ALICE)).toContainText('Joined')
    pages.set(handle, them)
  }

  // Alice is joined with all four, and her project credits them all.
  await page.reload()
  for (const handle of JOINERS) {
    await expect(collaboratorRow(page, handle)).toContainText('Joined')
    await expect(page.getByRole('link', { name: `@${handle}` })).toBeVisible()
  }

  // Each person changes the summary in turn, and it reaches everyone before the next.
  for (const editor of [EVE, BOB, ALICE, DAN, CARLA]) {
    const summary = `Changed by ${editor}`
    await editSummary(pages.get(editor)!, summary)
    if (editor !== ALICE) await takeChanges(page, editor, summary)
    for (const handle of JOINERS) {
      if (handle !== editor) await takeChanges(pages.get(handle)!, ALICE, summary)
    }
  }

  // All five copies match: nobody is offered anything, and every page shows the last change.
  for (const [handle, them] of pages) {
    await expectNoUpdates(them, handle === ALICE ? BOB : ALICE)
    await expect(them.getByText(`Changed by ${CARLA}`, { exact: true })).toBeVisible()
  }
  for (const handle of JOINERS) await closeBrowser(pages.get(handle)!)
})
