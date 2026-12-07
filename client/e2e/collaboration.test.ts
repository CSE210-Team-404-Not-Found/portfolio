// Collaboration end to end (docs/collaboration.md): Carla invites Alice, Alice
// joins by copying the project to her own PDS, changes her copy, and Carla
// reviews the change and takes it. Two browsers, one per account.
import { expect, test } from './coverage.ts'
import { ALICE, CARLA, createProject, signIn, uniqueTitle } from './steps.ts'

test('invites a collaborator, who joins and shares a change back', async ({ browser, context, page }) => {
  test.slow()
  await signIn(page, CARLA)
  const title = uniqueTitle('Shared Map')
  await createProject(page, title, 'First draft', 'A map we make together.')

  // Carla adds Alice from the account search and copies the invite link.
  const collaborators = page.getByRole('region', { name: 'Collaborators' })
  await collaborators.getByLabel('Add a collaborator').fill('alice')
  await collaborators.getByRole('button', { name: `@${ALICE}` }).click()
  await expect(collaborators.getByText('Pending')).toBeVisible()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await collaborators.getByRole('button', { name: 'Copy invite link' }).click()
  await expect(collaborators.getByRole('button', { name: 'Copied' })).toBeVisible()
  const inviteUrl = await page.evaluate(() => navigator.clipboard.readText())

  // Alice opens the link in her own browser and accepts, which opens her copy.
  const alicesBrowser = await browser.newContext()
  const alice = await alicesBrowser.newPage()
  await signIn(alice, ALICE)
  await alice.goto(inviteUrl)
  await expect(alice.getByText(`@${CARLA} invited you to collaborate on this project.`)).toBeVisible()
  await alice.getByRole('button', { name: 'Accept' }).click()
  // Copying the project to her PDS takes a moment, then her copy opens.
  await expect(alice).toHaveURL(new RegExp(`/profile/${ALICE}/project/`), { timeout: 30_000 })
  await expect(alice.getByRole('heading', { level: 1, name: title })).toBeVisible()
  // Each lists the other, so both pages credit the collaboration.
  await expect(alice.getByText(`with @${CARLA}`)).toBeVisible()
  await page.reload()
  await expect(collaborators.getByText('Joined')).toBeVisible()
  await expect(page.getByText(`with @${ALICE}`)).toBeVisible()

  // Alice changes her copy.
  await alice.getByRole('button', { name: 'Edit project' }).click()
  await alice.getByLabel('Summary').fill('Second draft')
  await alice.getByRole('button', { name: 'Save changes' }).click()
  await expect(alice.getByText('Second draft')).toBeVisible()
  await alicesBrowser.close()

  // Carla is told, sees the change as a diff, and takes it into her copy.
  await page.reload()
  const updates = page.getByRole('dialog', { name: 'Collaborators made changes' })
  await updates.getByRole('link', { name: `Review @${ALICE}'s changes` }).click()
  await expect(page.getByRole('heading', { level: 1, name: `Changes from @${ALICE}` })).toBeVisible()
  await expect(page.locator('ins', { hasText: 'Second' })).toBeVisible()
  await page.getByRole('button', { name: 'Take their changes' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByText('Second draft')).toBeVisible()
})
