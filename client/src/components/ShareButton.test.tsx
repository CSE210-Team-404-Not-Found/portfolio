import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ShareButton } from './ShareButton.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('ShareButton', () => {
  it('copies the link and says so for a moment', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    render(<ShareButton title="Bike Map" url="https://atfolio.example/profile/alice.test/project/3abc" />)

    // the clipboard write settles before the label changes
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    })
    expect(writeText).toHaveBeenCalledWith('https://atfolio.example/profile/alice.test/project/3abc')
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
  })

  it('shares the page itself when no link is given', () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    render(<ShareButton title="Alice" />)

    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(writeText).toHaveBeenCalledWith(window.location.href)
  })

  it('uses the share sheet on a touch device', () => {
    const share = vi.fn(async () => {})
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, share, clipboard: { writeText } })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    render(<ShareButton title="Bike Map" url="https://atfolio.example/p" />)

    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(share).toHaveBeenCalledWith({ title: 'Bike Map', url: 'https://atfolio.example/p' })
    expect(writeText).not.toHaveBeenCalled()
  })
})
