import { Node, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Youtube from '@tiptap/extension-youtube'

// styles the description in both the editor and the preview
// tiptap renders plain html so the tags get styled from the outside
export const DOCUMENT_CLASS = [
  'space-y-4 leading-relaxed',
  '[&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold',
  '[&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold',
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6',
  '[&_a]:underline [&_a]:underline-offset-4',
  '[&_img]:mx-auto [&_img]:my-6 [&_img]:block [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg',
  '[&_audio]:my-6 [&_audio]:block [&_audio]:w-full',
  '[&_iframe]:my-6 [&_iframe]:block [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:w-full [&_iframe]:rounded-lg',
  '[&_model-viewer]:my-6 [&_model-viewer]:block [&_model-viewer]:h-96 [&_model-viewer]:w-full [&_model-viewer]:rounded-lg [&_model-viewer]:bg-neutral-100 dark:[&_model-viewer]:bg-neutral-800',
  '[&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-offset-4 [&_.ProseMirror-selectednode]:outline-neutral-500',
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

const ProjectImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), mediaCid: { default: null, rendered: false } }
  },
}).configure({ allowBase64: true })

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

// model-viewer is loaded separately (and only when a project has a 3d model)
const Model = Node.create({
  name: 'model3d',
  group: 'block',
  atom: true,
  addAttributes: mediaAttributes,
  parseHTML: () => [{ tag: 'model-viewer[src]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'model-viewer',
    mergeAttributes(HTMLAttributes, {
      'camera-controls': '',
      'disable-pan': '',
      'touch-action': 'pan-y',
      alt: HTMLAttributes.alt || 'Interactive 3D model',
    }),
  ],
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('model-viewer')
      dom.contentEditable = 'false'
      dom.setAttribute('src', node.attrs.src)
      dom.setAttribute('alt', node.attrs.alt || 'Interactive 3D model')
      dom.setAttribute('camera-controls', '')
      dom.setAttribute('disable-pan', '')
      dom.setAttribute('touch-action', 'pan-y')
      // dragging spins the model instead of moving the block
      dom.addEventListener('dragstart', (event) => event.preventDefault())
      return { dom, stopEvent: () => true, ignoreMutation: () => true }
    }
  },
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
        HTMLAttributes: { target: null, rel: 'noopener noreferrer' },
      },
    }),
    ProjectImage,
    Youtube.configure({ nocookie: true }),
    AudioRecording,
    Model,
  ]
}
