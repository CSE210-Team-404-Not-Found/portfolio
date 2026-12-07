import type { FieldDiff, VersionDiff } from '../../collaboration/review/version-diff.ts'

type VersionDiffViewProps = {
  diff: VersionDiff
  myThumbnailUrl?: string
  theirThumbnailUrl?: string
}

// what's different in their version: removed words struck through in red, added words in green
export function VersionDiffView({ diff, myThumbnailUrl, theirThumbnailUrl }: VersionDiffViewProps) {
  if (diff.fields.length === 0 && !diff.thumbnailChanged && !diff.layoutChanged) {
    return <p className="mt-6 text-neutral-600 dark:text-neutral-400">The text and thumbnail are the same in both versions.</p>
  }

  return (
    <div className="mt-6 space-y-8">
      {diff.layoutChanged && (
        <section className="rounded-lg border border-warm-gray bg-surface p-4">
          <h2 className="text-sm font-medium text-ink">Layout or media presentation changed</h2>
          <p className="mt-2 text-sm text-taupe">
            Section layouts, image sizes, crops, or formatting differ. Taking their version also replaces these settings.
          </p>
        </section>
      )}
      {diff.fields.map((field) => (
        <FieldDiffView key={field.field} diff={field} />
      ))}
      {diff.thumbnailChanged && (
        <section>
          <h2 className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Thumbnail</h2>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <Thumbnail label="Yours" url={myThumbnailUrl} />
            <Thumbnail label="Theirs" url={theirThumbnailUrl} />
          </div>
        </section>
      )}
    </div>
  )
}

function FieldDiffView({ diff }: { diff: FieldDiff }) {
  return (
    <section>
      <h2 className="text-sm font-medium text-neutral-600 dark:text-neutral-400">{diff.field}</h2>
      {/* pre-wrap keeps the blank lines between paragraphs */}
      <p className="mt-2 whitespace-pre-wrap rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
        {diff.parts.map((part, index) => {
          if (part.added) {
            return (
              <ins key={index} className="bg-green-100 text-green-900 no-underline dark:bg-green-950 dark:text-green-200">
                {part.value}
              </ins>
            )
          }
          if (part.removed) {
            return (
              <del key={index} className="bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200">
                {part.value}
              </del>
            )
          }
          return <span key={index}>{part.value}</span>
        })}
      </p>
    </section>
  )
}

function Thumbnail({ label, url }: { label: string; url?: string }) {
  return (
    <figure>
      {url ? (
        <img src={url} alt="" className="aspect-video w-full rounded-lg object-cover" />
      ) : (
        <div className="aspect-video w-full rounded-lg bg-neutral-100 dark:bg-neutral-900" />
      )}
      <figcaption className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{url ? label : `${label}: none`}</figcaption>
    </figure>
  )
}
