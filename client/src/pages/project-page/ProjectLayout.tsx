import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { DOCUMENT_CLASS, projectExtensions } from '../../projects/document-schema.ts'
import { hasVisibleContent, isMediaNode, splitProjectSections, type ProjectSection } from '../../projects/sections.ts'

// the project page and the editor share these so editing looks like the page itself
export const COVER_CLASS = 'aspect-[2/1] w-full rounded-2xl object-cover'
export const TITLE_CLASS = 'text-[clamp(2.5rem,5.5vw,5.5rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-ink'
export const SUMMARY_CLASS = 'text-lg leading-relaxed text-taupe md:text-xl'

type ProjectLayoutProps = {
  cover?: ReactNode
  title: ReactNode
  summary: ReactNode
  // next to the title, like the edit button
  action?: ReactNode
  // a bar between two lines above the header, like the editor's preview toggle
  toolbar?: ReactNode
  // the description
  children: ReactNode
}

export function ProjectLayout({ cover, title, summary, action, toolbar, children }: ProjectLayoutProps) {
  return (
    <article className="mt-8 text-ink">
      {toolbar && <div className="border-t border-warm-gray py-4">{toolbar}</div>}
      <header className={`grid items-center gap-10 border-t border-warm-gray py-8 ${cover ? 'lg:grid-cols-[0.9fr_1.1fr] lg:gap-16' : ''}`}>
        <div className="min-w-0">
          <p className="mb-5 text-xs tracking-[0.18em] text-taupe uppercase">A project by its makers</p>
          <div className="break-words">{title}</div>
          <div className="mt-6 max-w-xl">{summary}</div>
          {action && <div className="mt-8">{action}</div>}
        </div>
        {cover && <div className="min-w-0">{cover}</div>}
      </header>
      {children}
    </article>
  )
}

/** The saved description, read only. */
export function ProjectDescription({ content }: { content: JSONContent }) {
  const sections = splitProjectSections(content).filter((section) => hasVisibleContent(section.content))
  const named = sections.filter((section) => section.title.trim())
  const prefix = useId().replace(/:/g, '')
  const container = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState('')
  const anchors = named.map((section, index) => ({
    section,
    anchor: `${prefix}-note-${index + 1}`,
  }))
  const anchorKey = anchors.map(({ anchor }) => anchor).join(',')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const visible = new Set<string>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id)
        else visible.delete(entry.target.id)
      }
      const ids = anchorKey.split(',')
      const current = ids.find((id) => visible.has(id))
      if (current) setActiveId(current)
    }, { rootMargin: '-12% 0px -45% 0px', threshold: 0 })
    container.current?.querySelectorAll('[data-project-section]').forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [anchorKey])

  if (!sections.length) return null

  const links = anchors.map(({ section, anchor }, index) => (
    <a
      key={anchor}
      href={`#${anchor}`}
      aria-current={(activeId || anchors[0]?.anchor) === anchor ? 'location' : undefined}
      onClick={() => setActiveId(anchor)}
      className="flex gap-3 border-l-2 border-warm-gray px-4 py-3 text-sm text-taupe transition-colors hover:bg-warm-gray/40 hover:text-ink aria-[current=location]:border-taupe aria-[current=location]:bg-warm-gray/60 aria-[current=location]:text-ink"
    >
      <span className="pt-0.5 font-mono text-[10px] opacity-60">{String(index + 1).padStart(2, '0')}</span>
      <span>{section.title}</span>
    </a>
  ))

  return (
    <div ref={container} className="border-t border-warm-gray pb-12">
      <div className="flex items-baseline justify-between gap-4 py-9 md:py-12">
        <h2 className="text-3xl font-semibold tracking-[-0.04em] md:text-5xl">Design Notes</h2>
        {named.length > 1 && <span className="hidden text-xs text-taupe sm:block">The thinking behind the work</span>}
      </div>
      <div className={`grid items-start gap-8 lg:gap-16 ${named.length > 1 ? 'lg:grid-cols-[13rem_minmax(0,1fr)]' : ''}`}>
        {named.length > 1 && (
          <>
            <aside className="sticky top-8 hidden lg:block">
              <p className="mb-4 font-mono text-xs text-taupe">On this page</p>
              <nav aria-label="On this page">{links}</nav>
            </aside>
            <details className="rounded-xl border border-warm-gray bg-surface p-4 lg:hidden">
              <summary className="cursor-pointer text-sm font-medium">On this page</summary>
              <nav aria-label="Project sections" className="mt-3">{links}</nav>
            </details>
          </>
        )}
        <div className="min-w-0">
          {sections.map((section, index) => (
            <section
              key={`${section.id}-${index}`}
              id={anchors.find((item) => item.section === section)?.anchor}
              data-project-section=""
              className="scroll-mt-8 border-b border-warm-gray pb-10 not-first:pt-10 last:border-b-0 last:pb-0 md:pb-14 md:not-first:pt-14 md:last:pb-0"
            >
              {section.title.trim() && <h3 className="mb-6 break-words text-2xl leading-tight font-semibold tracking-[-0.035em] md:text-3xl">{section.title}</h3>}
              <SectionContent section={section} />
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

function SectionContent({ section }: { section: ProjectSection }) {
  const nodes = section.content.content ?? []
  const media = nodes.filter(isMediaNode)
  const text = nodes.filter((node) => !isMediaNode(node))
  if (section.layout === 'stacked' || !media.length) return <DocumentFragment content={section.content} />

  if (section.layout === 'gallery') {
    return (
      <div className="space-y-6">
        {text.some(hasVisibleContent) && <DocumentFragment content={{ type: 'doc', content: text }} />}
        <div className="grid items-start gap-5 sm:grid-cols-2">
          {media.map((node, index) => <DocumentFragment key={index} content={{ type: 'doc', content: [node] }} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="grid items-start gap-7 md:grid-cols-2 md:gap-10">
      <div className={section.layout === 'text-right' ? 'md:order-2' : ''}>
        <DocumentFragment content={{ type: 'doc', content: text.length ? text : [{ type: 'paragraph' }] }} />
      </div>
      <div className={`min-w-0 ${section.layout === 'text-right' ? 'md:order-1' : ''}`}>
        <DocumentFragment content={{ type: 'doc', content: media }} />
      </div>
    </div>
  )
}

export function ProjectModelVisual({ node }: { node: JSONContent }) {
  return <div className="overflow-hidden rounded-2xl bg-warm-gray/30 p-4"><DocumentFragment content={{ type: 'doc', content: [node] }} /></div>
}

function DocumentFragment({ content }: { content: JSONContent }) {
  const editor = useEditor(
    {
      extensions: projectExtensions(),
      content,
      editable: false,
      editorProps: { attributes: { class: DOCUMENT_CLASS } },
    },
    // shows the new description after it's saved
    [JSON.stringify(content)],
  )
  return <EditorContent editor={editor} />
}
