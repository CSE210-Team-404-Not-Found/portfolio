import { Extension, Node, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Youtube from '@tiptap/extension-youtube'
import { ProjectImage } from './project-image.ts'
import { ProjectModel } from './ProjectModel.ts'
import { sectionLayout } from './sections.ts'

// styles the description in both the editor and the preview
// tiptap renders plain html so the tags get styled from the outside
export const DOCUMENT_CLASS = [
  'space-y-4 leading-relaxed outline-none [&_.ProseMirror-selectednode]:outline-none',
  '[&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold',
  '[&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold',
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6',
  '[&_a]:underline [&_a]:underline-offset-4',
  '[&_img]:block [&_img]:max-w-full',
  '[&_audio]:my-6 [&_audio]:block [&_audio]:w-full',
  '[&_iframe]:my-6 [&_iframe]:block [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:w-full [&_iframe]:rounded-lg',
  '[&_model-viewer]:block [&_model-viewer]:w-full [&_model-viewer]:rounded-lg',
].join(' ')

export function isYoutubeUrl(value: string) {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return false
    const host = url.hostname.replace(/^(www\.|m\.)/, '')
    let id: string | null = ''
    if (host === 'youtu.be') id = url.pathname.slice(1)
    else if (['youtube.com', 'youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (/^\/(embed|shorts)\//.test(url.pathname)) id = url.pathname.split('/')[2]
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id ?? '')
  } catch {
    return false
  }
}

// mediaCid ties a node to the blob on the record so it's kept when saving again
function mediaAttributes() {
  return {
    src: { default: null },
    alt: { default: '' },
    mediaCid: { default: null, rendered: false },
  }
}

// Section metadata stays on ordinary H2s, so older clients can still read the content.
const SectionAttributes = Extension.create({
  name: 'sectionAttributes',
  addGlobalAttributes() {
    return [{
      types: ['heading'],
      attributes: {
        sectionId: {
          default: null,
          parseHTML: (element: HTMLElement) => element.getAttribute('data-section-id'),
          renderHTML: (attrs: Record<string, unknown>) => attrs.sectionId ? { 'data-section-id': String(attrs.sectionId) } : {},
        },
        sectionLayout: {
          default: 'stacked',
          parseHTML: (element: HTMLElement) => sectionLayout(element.getAttribute('data-section-layout')),
          renderHTML: (attrs: Record<string, unknown>) => ({ 'data-section-layout': sectionLayout(attrs.sectionLayout) }),
        },
      },
    }]
  },
})

const AudioRecording = Node.create({
  name: 'audioRecording',
  group: 'block',
  atom: true,
  addAttributes: mediaAttributes,
  parseHTML: () => [{ tag: 'audio[src]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'audio',
    mergeAttributes(HTMLAttributes, {
      controls: '',
      preload: 'metadata',
      'aria-label': 'Audio recording',
    }),
  ],
})

export function projectExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      blockquote: false,
      code: false,
      codeBlock: false,
      hardBreak: false,
      horizontalRule: false,
      strike: false,
      underline: false,
      link: {
        openOnClick: false,
        autolink: false,
        linkOnPaste: false,
        isAllowedUri: (url) => /^(https?:\/\/|mailto:)/i.test(url),
        HTMLAttributes: {
          target: '_blank', rel: 'noopener noreferrer',
          class: "relative after:pointer-events-none after:absolute after:top-full after:left-0 after:z-30 after:mt-2 after:hidden after:w-max after:max-w-[min(18rem,75vw)] after:rounded-lg after:border after:border-warm-gray after:bg-surface after:px-3 after:py-2 after:text-xs after:font-normal after:break-all after:text-ink after:shadow-md after:content-[attr(href)] hover:after:block focus-visible:after:block",
        },
      },
    }),
    ProjectImage,
    SectionAttributes,
    Youtube.configure({ nocookie: true }),
    AudioRecording,
    ProjectModel,
  ]
}
