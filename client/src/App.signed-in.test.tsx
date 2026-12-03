// The signed-in screen, with auth and the record editors stubbed out.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type Auth } from './auth/auth-context.ts'
import App from './App.tsx'

const signOut = vi.fn(async () => {})

vi.mock('./auth/AuthProvider.tsx', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => {
    const auth: Auth = {
      status: 'signed-in',
      session: { did: 'did:example:alice', handle: 'alice.test' },
      signIn: async () => {},
      signOut,
    }
    return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
  },
}))
vi.mock('./components/ProfileEditor.tsx', () => ({
  ProfileEditor: ({ did }: { did: string }) => <p>profile editor for {did}</p>,
}))
vi.mock('./components/ProjectEditor.tsx', () => ({
  ProjectEditor: ({ did }: { did: string }) => <p>project editor for {did}</p>,
}))

describe('App when signed in', () => {
  afterEach(cleanup)

  it('shows the account, both editors, and signs out', () => {
    render(<App />)
    expect(screen.getByText('@alice.test')).toBeTruthy()
    expect(screen.getByText('profile editor for did:example:alice')).toBeTruthy()
    expect(screen.getByText('project editor for did:example:alice')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalled()
  })
})
