// the big band above the footer in figma
// with an email it's a two part pill, email | bluesky, and each half lights up on its own when hovered
const HALF_CLASS =
  'px-6 py-3 text-sm text-white hover:bg-neutral-700 dark:text-neutral-900 dark:hover:bg-neutral-300'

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
      <div className="flex shrink-0 self-start divide-x divide-white/20 overflow-hidden rounded-full bg-neutral-900 sm:self-auto dark:divide-neutral-900/20 dark:bg-neutral-100">
        {email && (
          <a href={`mailto:${email}`} target="_blank" rel="noreferrer" className={HALF_CLASS}>
            Email ↗
          </a>
        )}
        <a href={`https://bsky.app/profile/${handle}`} target="_blank" rel="noreferrer" className={HALF_CLASS}>
          Say hi on Bluesky ↗
        </a>
      </div>
    </section>
  )
}
