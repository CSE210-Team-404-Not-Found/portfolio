import { describe, expect, it } from 'vitest'
import { EditorError } from './editor/media.ts'
import { editErrorMessage } from './useProject.ts'

describe('editErrorMessage', () => {
  it("shows an editor error's own message", () => {
    const error = new EditorError('Enter a title and summary.')
    expect(editErrorMessage(error, "Couldn't save the project.")).toBe('Enter a title and summary.')
  })

  it('adds the retry hint to what failed for any other error', () => {
    expect(editErrorMessage(new Error('boom'), "Couldn't save the project.")).toBe(
      "Couldn't save the project. Check your connection and try again.",
    )
  })
})
