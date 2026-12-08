// Files when a project is copied (docs/collaboration.md, "Copying a project"):
// a record can only use files in its own repo, so joining re-uploads the
// thumbnail and the description's media to the joiner's PDS. Every account here
// shares one PDS, so an image that shows proves little: the test checks whose
// repo each image is read from. Carla invites Alice.
import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test } from './coverage.ts'
import { ALICE, CARLA, pngFile, signIn, uniqueTitle } from './steps.ts'
import {
  acceptInvite,
  addCollaborator,
  closeBrowser,
  copyInviteLink,
  editSummary,
  openAs,
  takeChanges,
} from './collaboration-steps.ts'

async function didOf(request: APIRequestContext, handle: string) {
  const res = await request.get(`${process.env.E2E_PDS_URL}/xrpc/com.atproto.identity.resolveHandle`, {
    params: { handle },
  })
  return ((await res.json()) as { did: string }).did
}

/** The project page's images read from a PDS: the thumbnail and the description's image. */
const savedImages = (page: Page) => page.locator('main img[src*="com.atproto.sync.getBlob"]')

/** Checks every saved image on the page comes from `did`'s repo and has loaded. */
async function expectImagesFrom(page: Page, did: string) {
  await expect(savedImages(page)).toHaveCount(2)
  for (const image of await savedImages(page).all()) {
    await expect(image).toHaveAttribute('src', new RegExp(`[?&]did=${encodeURIComponent(did)}(&|$)`))
    // a file missing from that repo would leave a broken image
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
  }
}

test("joining copies the project's files into the joiner's own repo", async ({ browser, page, request }) => {
  test.slow()
  const [aliceDid, carlaDid] = await Promise.all([didOf(request, ALICE), didOf(request, CARLA)])

  // Carla makes a project with a thumbnail and an image in the description.
  await signIn(page, CARLA)
  const title = uniqueTitle('Shared Map')
  await page.getByRole('link', { name: /^Add (a|your first) project$/ }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Summary').fill('First draft')
  await page.getByLabel('Thumbnail').setInputFiles(pngFile('cover.png'))
  await page.getByRole('dialog', { name: 'Crop thumbnail' }).getByRole('button', { name: 'Use thumbnail' }).click()
  const description = page.getByRole('textbox', { name: 'Description' })
  await description.click()
  await page.keyboard.type('Where the racks are.')
  await page.getByLabel('Body image').setInputFiles(pngFile('rack.png'))
  await expect(description.getByRole('img', { name: 'rack' })).toBeVisible()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expectImagesFrom(page, carlaDid)

  // Alice joins: both files now come from her repo, not Carla's.
  await addCollaborator(page, ALICE)
  const inviteUrl = await copyInviteLink(page, ALICE)
  const alice = await openAs(browser, ALICE)
  await acceptInvite(alice, ALICE, inviteUrl)
  await expect(alice.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expectImagesFrom(alice, aliceDid)

  // Taking a change that only touches the text keeps them in her repo too.
  await editSummary(page, 'Second draft')
  await takeChanges(alice, CARLA, 'Second draft')
  await expectImagesFrom(alice, aliceDid)
  await closeBrowser(alice)
})
