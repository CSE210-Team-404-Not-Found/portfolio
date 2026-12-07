import { Link } from '@tanstack/react-router'
import { PageMessage } from '../components/ui/PageMessage.tsx'
import { PageShell } from '../components/ui/PageShell.tsx'
import { useDocumentTitle } from '../components/useDocumentTitle.ts'

// any url the router doesn't know, like a mistyped link
export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <PageShell className="max-w-3xl py-12">
      <PageMessage title="Page not found">
        There's nothing at this address. Check the link, or{' '}
        <Link to="/" className="font-medium underline underline-offset-4">
          go to the home page
        </Link>
        .
      </PageMessage>
    </PageShell>
  )
}
