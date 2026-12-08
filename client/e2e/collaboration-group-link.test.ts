// Group invites (docs/decisions/0009-group-invites.md): everyone who joins
// through one link is connected with everyone else who does. People who
// joined earlier add the later ones the next time they open the project,
// since nobody writes to anyone else's PDS.
import type { Page } from '@playwright/test'
import { expect, test } from './coverage.ts'
import { ALICE, BOB, CARLA, DAN, EVE, signIn } from './steps.ts'
import {
  acceptInvite,
  closeBrowser,
  collaboratorRow,
  createGroupInvite,
  editSummary,
  expectNoUpdates,
  inviteCheckbox,
  openAs,
  startProject,
  takeChanges,
} from './collaboration-steps.ts'

const JOINERS = [BOB, CARLA, DAN, EVE]

test('five people join through one group link, and everyone is joined with everyone', async ({ browser, page }) => {
  // five browsers and four copies
  test.setTimeout(5 * 60_000)
  await signIn(page, ALICE)
  const title = await startProject(page, 'Group Link Map')
  const groupUrl = await createGroupInvite(page, JOINERS)

  // Each joins in turn. The invite shows every member, ticked, with who has joined so far.
  const pages = new Map<string, Page>([[ALICE, page]])
  for (const [index, handle] of JOINERS.entries()) {
    const them = await openAs(browser, handle)
    await them.goto(groupUrl)
    await expect(inviteCheckbox(them, ALICE)).toBeChecked()
    for (const earlier of JOINERS.slice(0, index)) {
      await expect(inviteCheckbox(them, earlier)).toBeChecked()
      await expect(inviteCheckbox(them, earlier)).toHaveAccessibleName(/joined/)
    }
    for (const later of JOINERS.slice(index + 1)) {
      await expect(inviteCheckbox(them, later)).toBeChecked()
      await expect(inviteCheckbox(them, later)).toHaveAccessibleName(/hasn't joined yet/)
    }
    await acceptInvite(them, handle, groupUrl)
    await expect(them.getByRole('heading', { level: 1, name: title })).toBeVisible()
    pages.set(handle, them)
  }

  // Opening the project again adds whoever joined later, so all five are joined with
  // the other four, and every page credits them.
  for (const [handle, them] of pages) {
    await them.reload()
    for (const other of pages.keys()) {
      if (other === handle) continue
      await expect(collaboratorRow(them, other)).toContainText('Joined', { timeout: 15_000 })
      await expect(them.getByRole('link', { name: `@${other}` })).toBeVisible()
    }
  }

  // A change from Eve reaches the others straight from her copy, not through Alice's.
  const summary = `Changed by ${EVE}`
  await editSummary(pages.get(EVE)!, summary)
  for (const handle of [ALICE, BOB, CARLA, DAN]) await takeChanges(pages.get(handle)!, EVE, summary)
  for (const [handle, them] of pages) await expectNoUpdates(them, handle === EVE ? ALICE : EVE)

  for (const handle of JOINERS) await closeBrowser(pages.get(handle)!)
})

test("someone unticked when joining a group link is never connected with whoever unticked them", async ({ browser, page }) => {
  test.slow()
  await signIn(page, ALICE)
  await startProject(page, 'Group Link Untick')
  const groupUrl = await createGroupInvite(page, [BOB, CARLA, DAN])

  // Bob joins first, Carla unticks him, then Dan keeps everyone.
  const bob = await openAs(browser, BOB)
  await acceptInvite(bob, BOB, groupUrl)
  const carla = await openAs(browser, CARLA)
  await acceptInvite(carla, CARLA, groupUrl, [BOB])
  const dan = await openAs(browser, DAN)
  await acceptInvite(dan, DAN, groupUrl)

  // Bob picks up Dan, who lists him, but not Carla, who doesn't.
  await bob.reload()
  await expect(collaboratorRow(bob, DAN)).toContainText('Joined', { timeout: 15_000 })
  await expect(collaboratorRow(bob, CARLA)).toHaveCount(0)

  // Carla picks up Dan, and Bob stays off her list.
  await carla.reload()
  await expect(collaboratorRow(carla, DAN)).toContainText('Joined', { timeout: 15_000 })
  await expect(collaboratorRow(carla, BOB)).toHaveCount(0)
  // the credit line only names people who list each other
  await expect(carla.getByRole('link', { name: `@${BOB}` })).toHaveCount(0)

  // Dan listed both when he joined, and now both list him back.
  await dan.reload()
  await expect(collaboratorRow(dan, BOB)).toContainText('Joined')
  await expect(collaboratorRow(dan, CARLA)).toContainText('Joined')

  for (const them of [bob, carla, dan]) await closeBrowser(them)
})

test('two people who join at the same time still get connected', async ({ browser, page }) => {
  test.slow()
  await signIn(page, ALICE)
  await startProject(page, 'Group Link Same Time')
  const groupUrl = await createGroupInvite(page, [BOB, CARLA])

  // Both open the invite before either accepts, so neither sees the other has joined.
  const bob = await openAs(browser, BOB)
  const carla = await openAs(browser, CARLA)
  for (const [them, other] of [[bob, CARLA], [carla, BOB]] as const) {
    await them.goto(groupUrl)
    await expect(inviteCheckbox(them, other)).toHaveAccessibleName(/hasn't joined yet/)
  }
  for (const [them, handle] of [[bob, BOB], [carla, CARLA]] as const) {
    await them.getByRole('button', { name: 'Accept' }).click()
    await expect(them).toHaveURL(new RegExp(`/profile/${handle}/project/`), { timeout: 30_000 })
  }

  // Each adds the other on opening the project again, since their group names them.
  await bob.reload()
  await expect(collaboratorRow(bob, CARLA)).toBeVisible({ timeout: 15_000 })
  await carla.reload()
  await expect(collaboratorRow(carla, BOB)).toContainText('Joined', { timeout: 15_000 })
  await bob.reload()
  await expect(collaboratorRow(bob, CARLA)).toContainText('Joined')

  for (const them of [bob, carla]) await closeBrowser(them)
})

test('someone removed while the group is open stays removed', async ({ browser, page }) => {
  test.slow()
  await signIn(page, ALICE)
  await startProject(page, 'Group Link Remove')
  const groupUrl = await createGroupInvite(page, [BOB, CARLA, DAN])

  const bob = await openAs(browser, BOB)
  await acceptInvite(bob, BOB, groupUrl)
  const carla = await openAs(browser, CARLA)
  await acceptInvite(carla, CARLA, groupUrl)

  // Bob picks up Carla, then removes her. Dan hasn't joined, so Bob's group is still open.
  await bob.reload()
  await expect(collaboratorRow(bob, CARLA)).toContainText('Joined', { timeout: 15_000 })
  await collaboratorRow(bob, CARLA).getByRole('button', { name: `Remove @${CARLA}` }).click()
  await expect(collaboratorRow(bob, CARLA)).toHaveCount(0)

  // Dan joins. Bob picks him up, but not Carla, though she still lists Bob.
  const dan = await openAs(browser, DAN)
  await acceptInvite(dan, DAN, groupUrl)
  await bob.reload()
  await expect(collaboratorRow(bob, DAN)).toContainText('Joined', { timeout: 15_000 })
  await expect(collaboratorRow(bob, CARLA)).toHaveCount(0)

  for (const them of [bob, carla, dan]) await closeBrowser(them)
})

test('the others keep working together after whoever made the group link leaves', async ({ browser, page }) => {
  test.slow()
  await signIn(page, ALICE)
  const title = await startProject(page, 'Group Link No Owner')
  const groupUrl = await createGroupInvite(page, [BOB, CARLA, DAN])

  const joiners = new Map<string, Page>()
  for (const handle of [BOB, CARLA, DAN]) {
    const them = await openAs(browser, handle)
    await acceptInvite(them, handle, groupUrl)
    joiners.set(handle, them)
  }
  // in joining order, so each finds the earlier ones already list them
  for (const [handle, them] of joiners) {
    await them.reload()
    for (const other of joiners.keys()) {
      if (other !== handle) await expect(collaboratorRow(them, other)).toContainText('Joined', { timeout: 15_000 })
    }
  }

  // Alice deletes her copy.
  await page.getByRole('button', { name: 'Edit project' }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Delete project' }).click()
  await expect(page.getByRole('region', { name: 'Selected work' })).toBeVisible()

  // A change from Bob still reaches Carla and Dan.
  const bob = joiners.get(BOB)!
  await editSummary(bob, 'Changed after Alice left')
  for (const handle of [CARLA, DAN]) await takeChanges(joiners.get(handle)!, BOB, 'Changed after Alice left')

  // Alice shows as pending and isn't credited any more, and her link finds nothing.
  await bob.reload()
  await expect(bob.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(collaboratorRow(bob, ALICE)).toContainText('Pending')
  await expect(bob.getByRole('link', { name: `@${ALICE}` })).toHaveCount(0)
  await bob.goto(groupUrl)
  await expect(bob.getByRole('heading', { name: 'Invite not found' })).toBeVisible()

  for (const them of joiners.values()) await closeBrowser(them)
})
