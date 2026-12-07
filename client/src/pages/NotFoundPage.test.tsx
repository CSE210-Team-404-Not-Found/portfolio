import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderAt } from '../test/render-at.tsx'

describe('NotFoundPage', () => {
  it('shows for a url no route matches, with a way home', async () => {
    renderAt('/no/such/page')

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'go to the home page' })).toHaveAttribute('href', '/')
    expect(document.title).toBe('Page not found · ATFolio')
  })

  it('shows for a review url whose collaborator is not a did', async () => {
    renderAt('/profile/alice.test/project/3abc/review/not-a-did')

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
  })
})
