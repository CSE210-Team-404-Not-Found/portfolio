import { Check, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './ui/Button.tsx'

type ShareButtonProps = {
  // what the share sheet calls the page
  title: string
  // the page's own address unless given another
  url?: string
}

/** Shares the page: through the device's share sheet on phones and tablets, otherwise by copying the link. */
export function ShareButton({ title, url }: ShareButtonProps) {
  const [copied, setCopied] = useState(false)

  // "Link copied" turns back into "Share" after a moment
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function share() {
    const link = url ?? window.location.href
    if (hasShareSheet()) {
      // closing the sheet without sharing rejects, and needs no message
      await navigator.share({ title, url: link }).catch(() => {})
      return
    }
    await navigator.clipboard.writeText(link)
    setCopied(true)
  }

  return (
    <Button variant="secondary" className="inline-flex items-center gap-2" onClick={() => void share()}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
      {copied ? 'Link copied' : 'Share'}
    </Button>
  )
}

// a share sheet is what people expect on a touch device; on a desktop it's the clipboard
function hasShareSheet() {
  return typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches === true
}
