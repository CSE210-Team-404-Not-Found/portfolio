// More than two people on a project (docs/collaboration.md): who the invite
// offers, changes from two collaborators at once, and removing someone.
// Carla starts each project, with one-to-one invites. Whether people who
// joined separately see each other isn't checked here: lists are personal, and
// only a group link adds the others for you (collaboration-group-link.test.ts).
import type { Page } from '@playwright/test'
import { expect, test } from './coverage.ts'
import { ALICE, BOB, CARLA, DAN, signIn } from './steps.ts'
import {
  acceptInvite,
  addCollaborator,
  closeBrowser,
  collaboratorRow,
  collaboratorsSection,
  copyInviteLink,
  editSummary,
  expectNoUpdates,
  inviteCheckbox,
  openAs,
  startProject,
  takeChanges,
  updatesPopup,
} from './collaboration-steps.ts'

const updateRow = (page: Page, handle: string) =>
  updatesPopup(page).getByRole('listitem').filter({ hasText: `@${handle}` })

test("the invite offers the inviter's joined collaborators, ticked, and leaves off whoever is unticked", async ({ browser, page }) => {
  test.slow()
  await signIn(page, CARLA)
  await startProject(page)
  for (const handle of [ALICE, BOB, DAN]) await addCollaborator(page, handle)
  const inviteUrl = await copyInviteLink(page, ALICE)

  // Alice is first: Bob and Dan are only pending, so she's offered just Carla, who can't be unticked.
  const alice = await openAs(browser, ALICE)
  await alice.goto(inviteUrl)
  await expect(inviteCheckbox(alice, CARLA)).toBeChecked()
  await expect(inviteCheckbox(alice, CARLA)).toBeDisabled()
  await expect(inviteCheckbox(alice, BOB)).toHaveCount(0)
  await expect(inviteCheckbox(alice, DAN)).toHaveCount(0)
  await acceptInvite(alice, ALICE, inviteUrl)
  await closeBrowser(alice)

  // Bob is offered Alice too, now that she's joined, and keeps her ticked.
  const bob = await openAs(browser, BOB)
  await bob.goto(inviteUrl)
  await expect(inviteCheckbox(bob, ALICE)).toBeChecked()
  await expect(inviteCheckbox(bob, DAN)).toHaveCount(0)
  await acceptInvite(bob, BOB, inviteUrl)
  await expect(collaboratorRow(bob, CARLA)).toBeVisible()
  await expect(collaboratorRow(bob, ALICE)).toBeVisible()
  await closeBrowser(bob)

  // Dan is offered Alice and Bob, unticks both, and his list has only Carla.
  const dan = await openAs(browser, DAN)
  await dan.goto(inviteUrl)
  await expect(inviteCheckbox(dan, ALICE)).toBeChecked()
  await expect(inviteCheckbox(dan, BOB)).toBeChecked()
  await acceptInvite(dan, DAN, inviteUrl, [ALICE, BOB])
  await expect(collaboratorRow(dan, CARLA)).toContainText('Joined')
  await expect(collaboratorsSection(dan).getByRole('listitem')).toHaveCount(1)
  await closeBrowser(dan)

  // Everyone accepted Carla's invite, so all three are joined on her copy.
  await page.reload()
  for (const handle of [ALICE, BOB, DAN]) await expect(collaboratorRow(page, handle)).toContainText('Joined')
})

test('changes from two collaborators at once: taking one makes the other a conflict', async ({ browser, page }) => {
  test.slow()
  await signIn(page, CARLA)
  await startProject(page)
  await addCollaborator(page, ALICE)
  await addCollaborator(page, BOB)
  const inviteUrl = await copyInviteLink(page, ALICE)
  const alice = await openAs(browser, ALICE)
  await acceptInvite(alice, ALICE, inviteUrl)
  const bob = await openAs(browser, BOB)
  await acceptInvite(bob, BOB, inviteUrl)

  // Alice and Bob each change it; neither has the other's change.
  await editSummary(alice, "Alice's draft")
  await editSummary(bob, "Bob's draft")

  // Carla is offered both, as normal updates.
  await page.reload()
  await expect(updateRow(page, ALICE)).not.toContainText('You both made changes')
  await expect(updateRow(page, BOB)).not.toContainText('You both made changes')

  // Taking Alice's puts an edit in Carla's copy that Bob's lacks, so Bob's is now a conflict.
  await takeChanges(page, ALICE, "Alice's draft")
  await page.reload()
  await expect(updateRow(page, BOB)).toContainText('You both made changes')
  await expect(updateRow(page, ALICE)).toHaveCount(0)
  // Taking theirs replaces the content, so Alice's wording gives way to Bob's.
  await takeChanges(page, BOB, "Bob's draft", { conflict: true })

  // Carla's copy now counts all three people's edits: both get it as a normal update.
  for (const them of [alice, bob]) {
    await them.reload()
    await expect(updateRow(them, CARLA)).not.toContainText('You both made changes')
    await takeChanges(them, CARLA, "Bob's draft")
  }
  await expectNoUpdates(page, ALICE)
  await expectNoUpdates(alice, CARLA)
  await expectNoUpdates(bob, CARLA)
  await closeBrowser(alice)
  await closeBrowser(bob)
})

test('removing a collaborator ends the credit both ways and stops their changes', async ({ browser, page }) => {
  test.slow()
  await signIn(page, CARLA)
  await startProject(page)
  await addCollaborator(page, ALICE)
  await addCollaborator(page, BOB)
  const inviteUrl = await copyInviteLink(page, ALICE)
  const alice = await openAs(browser, ALICE)
  await acceptInvite(alice, ALICE, inviteUrl)
  const bob = await openAs(browser, BOB)
  await acceptInvite(bob, BOB, inviteUrl)
  await closeBrowser(bob)
  await page.reload()
  await expect(page.getByRole('link', { name: `@${ALICE}` })).toBeVisible()

  // Carla removes Alice.
  await collaboratorsSection(page).getByRole('button', { name: `Remove @${ALICE}` }).click()
  await expect(collaboratorRow(page, ALICE)).toHaveCount(0)
  await page.reload()
  await expect(collaboratorRow(page, BOB)).toContainText('Joined')
  await expect(page.getByRole('link', { name: `@${ALICE}` })).toHaveCount(0)

  // Alice still lists Carla, but Carla doesn't list her back: pending, and no credit.
  await alice.reload()
  await expect(collaboratorRow(alice, CARLA)).toContainText('Pending')
  await expect(alice.getByRole('link', { name: `@${CARLA}` })).toHaveCount(0)

  // Her changes no longer reach Carla.
  await editSummary(alice, "Alice's draft")
  await expectNoUpdates(page, BOB)
  await closeBrowser(alice)
})
