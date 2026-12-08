// Who can use an invite link (docs/collaboration.md, "Inviting"): only the
// person the inviter lists, declining writes nothing, and opening it again
// after joining leads to your copy. Carla invites Alice; Bob was never invited.
import { expect, test } from './coverage.ts'
import { ALICE, BOB, CARLA, signIn } from './steps.ts'
import {
  acceptInvite,
  addCollaborator,
  closeBrowser,
  collaboratorRow,
  copyInviteLink,
  openAs,
  startProject,
} from './collaboration-steps.ts'

test('only the invited person can join, declining changes nothing, and the link then opens your copy', async ({ browser, page }) => {
  test.slow()
  await signIn(page, CARLA)
  const title = await startProject(page)
  await addCollaborator(page, ALICE)
  const inviteUrl = await copyInviteLink(page, ALICE)

  // A forwarded link is no use to anyone Carla doesn't list.
  const bob = await openAs(browser, BOB)
  await bob.goto(inviteUrl)
  await expect(bob.getByRole('heading', { name: "This invite isn't for you" })).toBeVisible()
  await expect(bob.getByRole('button', { name: 'Accept' })).toHaveCount(0)
  await closeBrowser(bob)

  // Alice sees the project and who she'd join, then declines.
  const alice = await openAs(browser, ALICE)
  await alice.goto(inviteUrl)
  await expect(alice.getByText(`@${CARLA} invited you to collaborate on this project.`)).toBeVisible()
  await expect(alice.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await alice.getByRole('button', { name: 'Decline' }).click()
  // home, which sends signed-in people on to their profile
  await expect(alice).toHaveURL(new RegExp(`/profile/${ALICE}$`))
  // Nothing was written: no copy on her profile, and Carla still sees her as pending.
  await expect(alice.getByRole('heading', { name: 'Selected work' })).toBeVisible()
  await expect(alice.getByRole('link', { name: title })).toHaveCount(0)
  await page.reload()
  await expect(collaboratorRow(page, ALICE)).toContainText('Pending')

  // Declining doesn't use the invite up: she can still accept.
  await acceptInvite(alice, ALICE, inviteUrl)
  const herCopy = alice.url()
  await page.reload()
  await expect(collaboratorRow(page, ALICE)).toContainText('Joined')

  // Opening the link again finds the copy she already has instead of making another.
  await alice.goto(inviteUrl)
  await expect(alice.getByRole('heading', { name: "You've already joined this project" })).toBeVisible()
  await alice.getByRole('link', { name: 'Open your copy' }).click()
  await expect(alice).toHaveURL(herCopy)
  await closeBrowser(alice)
})
