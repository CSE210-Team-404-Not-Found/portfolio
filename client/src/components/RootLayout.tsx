import { Outlet } from '@tanstack/react-router'
import { AuthErrorBanner } from './AuthErrorBanner.tsx'
import { Header } from './Header.tsx'
import { SignInRedirect } from './SignInRedirect.tsx'

export function RootLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <SignInRedirect />
      <Header />
      <AuthErrorBanner />
      <Outlet />
    </div>
  )
}
