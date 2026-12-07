import type { CSSProperties } from 'react'

export const ratios = ['original', '1:1', '4:3', '16:9'] as const
type Ratio = (typeof ratios)[number]
type Alignment = 'left' | 'center' | 'right'

function numberWithin(value: unknown, fallback: number, min: number, max: number) {
  const number = Number(value)
  return value !== null && value !== '' && Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

/** Limits saved presentation values before using them as CSS. The image source stays intact. */
export function imagePresentation(attrs: Record<string, unknown>) {
  return {
    widthPercent: numberWithin(attrs.widthPercent, 100, 20, 100),
    align: (['left', 'center', 'right'].includes(String(attrs.align)) ? attrs.align : 'center') as Alignment,
    aspectRatio: (ratios.includes(attrs.aspectRatio as Ratio) ? attrs.aspectRatio : 'original') as Ratio,
    focalX: numberWithin(attrs.focalX, 50, 0, 100),
    focalY: numberWithin(attrs.focalY, 50, 0, 100),
    zoom: numberWithin(attrs.zoom, 1, 1, 3),
    caption: typeof attrs.caption === 'string' ? attrs.caption : '',
  }
}

export function presentationStyles(attrs: Record<string, unknown>) {
  const value = imagePresentation(attrs)
  const cropped = value.aspectRatio !== 'original'
  const figure: CSSProperties = {
    width: `${value.widthPercent}%`,
    marginLeft: value.align === 'left' ? 0 : 'auto',
    marginRight: value.align === 'right' ? 0 : 'auto',
  }
  const viewport: CSSProperties = cropped ? { aspectRatio: value.aspectRatio.replace(':', '/') } : {}
  const image: CSSProperties = {
    display: 'block', width: '100%', maxWidth: '100%', margin: 0,
    height: cropped ? '100%' : 'auto',
    objectFit: cropped ? 'cover' : 'contain',
    objectPosition: `${value.focalX}% ${value.focalY}%`,
    transform: cropped ? `scale(${value.zoom})` : undefined,
    transformOrigin: `${value.focalX}% ${value.focalY}%`,
  }
  return { value, figure, viewport, image }
}

export function cssText(style: CSSProperties) {
  return Object.entries(style).filter(([, value]) => value !== undefined).map(([key, value]) => {
    const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    return `${name}:${typeof value === 'number' && value !== 0 ? `${value}px` : value}`
  }).join(';')
}
