import { describe, expect, it } from 'vitest'
import { cropRect } from './thumbnail-crop.ts'

describe('cropRect', () => {
  it('takes the middle 2:1 strip of a tall image when centred', () => {
    expect(cropRect(1000, 1000, { x: 50, y: 50, zoom: 1 })).toEqual({ left: 0, top: 250, width: 1000, height: 500 })
  })

  it('takes the middle of a wide image when centred', () => {
    expect(cropRect(3000, 1000, { x: 50, y: 50, zoom: 1 })).toEqual({ left: 500, top: 0, width: 2000, height: 1000 })
  })

  it('moves to the edges at 0 and 100', () => {
    expect(cropRect(1000, 1000, { x: 50, y: 0, zoom: 1 })).toMatchObject({ top: 0 })
    expect(cropRect(1000, 1000, { x: 50, y: 100, zoom: 1 })).toMatchObject({ top: 500 })
    expect(cropRect(3000, 1000, { x: 100, y: 50, zoom: 1 })).toMatchObject({ left: 1000 })
  })

  it('zooms in around the focus point', () => {
    // half the size, still centred
    expect(cropRect(1000, 1000, { x: 50, y: 50, zoom: 2 })).toEqual({ left: 250, top: 375, width: 500, height: 250 })
    // pinned to the top left corner
    expect(cropRect(1000, 1000, { x: 0, y: 0, zoom: 2 })).toEqual({ left: 0, top: 0, width: 500, height: 250 })
  })
})
