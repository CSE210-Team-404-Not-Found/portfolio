import { useAuth } from '../auth/auth-context.ts'
import { PageShell } from '../components/ui/PageShell.tsx'

export function HomePage() {
  const auth = useAuth()

  return (
    <PageShell className="max-w-2xl py-12">
      <h1 className="text-3xl font-semibold">ATFolio</h1>
      <p className="mt-3 text-neutral-600 dark:text-neutral-400">
        {auth.status === 'signed-in'
          ? 'You are signed in. Project pages are coming soon.'
          : 'Showcase your projects under an identity you own. Project pages are coming soon.'}
      </p>
    </PageShell>
  )
}
