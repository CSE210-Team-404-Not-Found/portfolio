import { Image } from '@tiptap/extension-image'
import type { DOMOutputSpec } from '@tiptap/pm/model'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { ProjectImageView } from './ProjectImage.tsx'
import { cssText, presentationStyles } from './image-presentation.ts'

function imageElement(element: HTMLElement) {
  return element.matches('img') ? element : element.querySelector('img')
}

function dataAttribute(name: string, fallback: string | number) {
  return {
    default: fallback,
    rendered: false,
    parseHTML: (element: HTMLElement) => {
      const value = element.getAttribute(`data-${name}`) ?? imageElement(element)?.getAttribute(`data-${name}`)
      return typeof fallback === 'number' ? value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : fallback : value ?? fallback
    },
  }
}

export const ProjectImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: { default: null, parseHTML: (element: HTMLElement) => imageElement(element)?.getAttribute('src') },
      alt: { default: '', parseHTML: (element: HTMLElement) => imageElement(element)?.getAttribute('alt') ?? '' },
      title: { default: null, parseHTML: (element: HTMLElement) => imageElement(element)?.getAttribute('title') },
      mediaCid: { default: null, rendered: false, parseHTML: (element: HTMLElement) => element.getAttribute('data-media-cid') },
      widthPercent: dataAttribute('width-percent', 100),
      align: dataAttribute('align', 'center'),
      aspectRatio: dataAttribute('aspect-ratio', 'original'),
      focalX: dataAttribute('focal-x', 50),
      focalY: dataAttribute('focal-y', 50),
      zoom: dataAttribute('zoom', 1),
      caption: { default: '', rendered: false, parseHTML: (element: HTMLElement) => element.querySelector('figcaption')?.textContent ?? '' },
    }
  },
  parseHTML() { return [{ tag: 'figure[data-project-image]' }, { tag: 'img[src]' }] },
  renderHTML({ node }) {
    const { value, figure, viewport, image } = presentationStyles(node.attrs)
    const attributes = {
      'data-project-image': '',
      'data-width-percent': value.widthPercent,
      'data-align': value.align,
      'data-aspect-ratio': value.aspectRatio,
      'data-focal-x': value.focalX,
      'data-focal-y': value.focalY,
      'data-zoom': value.zoom,
      ...(node.attrs.mediaCid ? { 'data-media-cid': node.attrs.mediaCid } : {}),
      style: `${cssText(figure)};max-width:100%;margin:1.5rem ${value.align === 'right' ? '0' : 'auto'} 1.5rem ${value.align === 'left' ? '0' : 'auto'}`,
    }
    const children: DOMOutputSpec[] = [
      ['div', { style: `${cssText(viewport)};overflow:hidden;border-radius:0.75rem` }, ['img', { src: node.attrs.src, alt: node.attrs.alt || '', ...(node.attrs.title ? { title: node.attrs.title } : {}), style: cssText(image) }]],
    ]
    if (value.caption) children.push(['figcaption', { style: 'margin-top:0.75rem;font-size:0.875rem;line-height:1.5' }, value.caption])
    return ['figure', attributes, ...children]
  },
  addNodeView() { return ReactNodeViewRenderer(ProjectImageView) },
}).configure({ allowBase64: true })
