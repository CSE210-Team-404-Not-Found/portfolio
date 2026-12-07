import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useDocumentTitle } from './useDocumentTitle.ts'

describe('useDocumentTitle', () => {
  it('names the tab after the page, and after the app again when the page goes', () => {
    const { rerender, unmount } = renderHook((title?: string) => useDocumentTitle(title), {
      initialProps: 'Alice',
    })
    expect(document.title).toBe('Alice · ATFolio')

    rerender('Bike Map')
    expect(document.title).toBe('Bike Map · ATFolio')

    rerender(undefined)
    expect(document.title).toBe('ATFolio')

    rerender('Alice')
    unmount()
    expect(document.title).toBe('ATFolio')
  })
})
