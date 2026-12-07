import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import { projectExtensions } from '../../../projects/document-schema.ts'
import { LinkDialog } from './LinkDialog.tsx'

let editor: Editor

function createEditor(content = '<p>My project link</p>') {
  editor = new Editor({ extensions: projectExtensions(), content })
  return editor
}

afterEach(() => {
  editor?.destroy()
})

describe('LinkDialog', () => {
  it('keeps the selected text and links it', () => {
    createEditor().commands.setTextSelection({ from: 1, to: 11 })
    const close = vi.fn()
    render(<LinkDialog editor={editor} onClose={close} />)

    expect(screen.getByLabelText('Text')).toHaveValue('My project')
    fireEvent.change(screen.getByLabelText('Link URL'), { target: { value: 'https://example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply link' }))

    expect(editor.getHTML()).toContain('href="https://example.com">My project</a> link')
    expect(editor.getText()).toBe('My project link')
    expect(close).toHaveBeenCalledOnce()
  })

  it('edits and removes the whole link when the cursor is inside it', () => {
    createEditor('<p><a href="https://old.example">Existing link</a> after</p>')
    editor.commands.setTextSelection(5)
    const view = render(<LinkDialog editor={editor} onClose={() => {}} />)

    expect(screen.getByLabelText('Text')).toHaveValue('Existing link')
    expect(screen.getByLabelText('Link URL')).toHaveValue('https://old.example')
    fireEvent.change(screen.getByLabelText('Link URL'), { target: { value: 'https://new.example' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply link' }))
    expect(editor.getHTML()).toContain('href="https://new.example">Existing link</a> after')

    view.unmount()
    editor.commands.setTextSelection(5)
    render(<LinkDialog editor={editor} onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove link' }))
    expect(editor.getHTML()).toBe('<p>Existing link after</p>')
  })

  it('rejects links that are not http, https, or mailto', () => {
    createEditor()
    render(<LinkDialog editor={editor} onClose={() => {}} />)
    fireEvent.change(screen.getByLabelText('Link URL'), { target: { value: 'javascript:alert(1)' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply link' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Use an http://, https://, or mailto: link.')
    expect(editor.getHTML()).not.toContain('javascript')
  })
})
