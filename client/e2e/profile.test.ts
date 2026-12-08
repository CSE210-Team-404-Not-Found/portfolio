// The portfolio profile record: edited on your own page, then shown to anyone.
// Bob's account.
import { expect, test } from './coverage.ts'
import { BOB, signIn } from './steps.ts'

test('edits the portfolio profile, which visitors then see', async ({ page }) => {
  test.slow()
  await signIn(page, BOB)
  await page.getByRole('button', { name: 'Edit profile' }).click()
  const form = page.getByRole('form', { name: 'Edit profile' })
  await form.getByLabel('Full name').fill('Bob Builder')
  await form.getByLabel('Job title').fill('Software engineer')
  await form.getByLabel('Headline').fill('Curiosity, in many forms.')
  await form.getByLabel('Intro').fill('I build small tools for students.')
  await form.getByLabel('Based in').fill('San Diego')
  await form.getByLabel('Email').fill('bob@example.com')
  await form.getByRole('button', { name: 'Add link' }).click()
  await form.getByLabel('Link 1 name').fill('GitHub')
  await form.getByLabel('Link 1 url').fill('https://github.com/bob')
  await form.getByRole('button', { name: 'Save', exact: true }).click()

  // The popup closes and the page shows the saved record.
  await expect(form).toHaveCount(0)
  const about = page.getByRole('region', { name: 'About' })
  await expect(about.getByRole('heading', { level: 1, name: 'Curiosity, in many forms.' })).toBeVisible()
  await expect(about.getByText('Software engineer')).toBeVisible()
  await expect(about.getByText('I build small tools for students.')).toBeVisible()
  await expect(about.getByText('Based in San Diego.')).toBeVisible()
  await expect(about.getByRole('link', { name: 'GitHub ↗' })).toHaveAttribute('href', 'https://github.com/bob')
  await expect(about.getByRole('link', { name: 'Email ↗' })).toHaveAttribute('href', 'mailto:bob@example.com')
  await expect(page.getByRole('navigation', { name: 'Portfolio sections' }).getByText('Bob Builder')).toBeVisible()

  // Visitors who aren't signed in see the same, read from Bob's PDS, without the editing controls.
  await page.getByRole('banner').getByText(`@${BOB}`).hover()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('banner').getByRole('link', { name: /Sign in with Bluesky/ })).toBeVisible()
  await page.goto(`/profile/${BOB}`)
  await expect(about.getByRole('heading', { level: 1, name: 'Curiosity, in many forms.' })).toBeVisible()
  await expect(about.getByText('Software engineer')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit profile' })).toHaveCount(0)
})
