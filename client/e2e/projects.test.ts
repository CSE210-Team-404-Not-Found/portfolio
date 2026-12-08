// A project's life on its owner's PDS: made with media, read back, changed,
// and deleted. Alice's account; the other files use other accounts, since
// Playwright can run them at the same time.
import { expect, test } from './coverage.ts'
import { ALICE, createProject, pngFile, signIn, uniqueTitle } from './steps.ts'

test('makes a project with media, which its page and the profile read back from the PDS', async ({ context, page }) => {
  test.slow()
  await signIn(page, ALICE)
  const title = uniqueTitle('Bike Map')

  await page.getByRole('link', { name: /^Add (a|your first) project$/ }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Summary').fill('Bike racks around campus')
  await page.getByLabel('Thumbnail').setInputFiles(pngFile('thumb.png'))
  await page.getByRole('dialog', { name: 'Crop thumbnail' }).getByRole('button', { name: 'Use thumbnail' }).click()
  await expect(page.getByAltText('Project thumbnail')).toBeVisible()
  const description = page.getByRole('textbox', { name: 'Description' })
  await description.click()
  await page.keyboard.type('Where to park a bike on campus.')
  await page.getByLabel('Body image').setInputFiles(pngFile('rack.png'))
  // An added image is named after its file.
  await expect(description.getByRole('img', { name: 'rack' })).toBeVisible()
  await page.getByRole('button', { name: 'Create project' }).click()

  // The project page shows the saved record, with both files served by the PDS.
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByText('Bike racks around campus')).toBeVisible()
  await expect(page.getByText('Where to park a bike on campus.')).toBeVisible()
  await expect(page.locator('main img[src*="com.atproto.sync.getBlob"]')).toHaveCount(2)

  // sharing copies the page's address
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())

  // The profile lists it, with its thumbnail.
  await page.getByRole('link', { name: `Back to @${ALICE}` }).click()
  const card = page.getByRole('link', { name: title })
  await expect(card).toBeVisible()
  await expect(card.locator('img')).toHaveAttribute('src', /com\.atproto\.sync\.getBlob/)
})

test('changes a project and deletes it', async ({ page }) => {
  test.slow()
  await signIn(page, ALICE)
  const title = uniqueTitle('Study Bot')
  await createProject(page, title, 'Pairs up classmates before exams', 'A bot that finds study partners.')
  const projectUrl = page.url()

  await page.getByRole('button', { name: 'Edit project' }).click()
  await page.getByLabel('Title', { exact: true }).fill(`${title} v2`)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('heading', { level: 1, name: `${title} v2` })).toBeVisible()
  // Still there after a reload, so it was saved rather than only shown.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: `${title} v2` })).toBeVisible()

  // Deleting asks first, then goes back to the profile, which no longer lists it.
  await page.getByRole('button', { name: 'Edit project' }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Delete project' }).click()
  const work = page.getByRole('region', { name: 'Selected work' })
  await expect(work).toBeVisible()
  await expect(work.getByText('Loading projects…')).toHaveCount(0)
  await expect(work.getByRole('link', { name: title })).toHaveCount(0)
  await page.goto(projectUrl)
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
})

test('says when a profile or a project does not exist', async ({ page }) => {
  await page.goto('/profile/nobody.test')
  await expect(page.getByRole('heading', { name: 'Profile not found' })).toBeVisible()
  await page.goto(`/profile/${ALICE}/project/3nosuchproject`)
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
})
