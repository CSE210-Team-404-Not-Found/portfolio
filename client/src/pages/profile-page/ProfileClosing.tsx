// the big band above the footer in figma
// the button emails them if they added an email and goes to their bluesky if not
export function ProfileClosing({ handle, email }: { handle: string; email?: string }) {
  return (
    <section
      aria-label="Get in touch"
      className="flex flex-col gap-6 border-t border-neutral-200 py-12 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800"
    >
      <p className="text-2xl sm:text-3xl">
        Like what you see?
        <span className="block text-neutral-500 dark:text-neutral-400">Let's make something.</span>
      </p>
      <a
        href={email ? `mailto:${email}` : `https://bsky.app/profile/${handle}`}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 rounded-full bg-neutral-900 px-6 py-3 text-sm text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
      >
        {email ? 'Email ↗' : 'Say hi on Bluesky ↗'}
      </a>
    </section>
  )
}
