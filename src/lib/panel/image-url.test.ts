import { describe, expect, it } from 'vitest'

import { panelImageSrcset, panelImageUrl } from '@/lib/panel/image-url'

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1712/site/photo.jpg'

describe('panelImageUrl', () => {
  it('asks Cloudinary for the width, in the best format and quality for the browser', () => {
    expect(panelImageUrl(CLOUDINARY, 640)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v1712/site/photo.jpg',
    )
  })

  it('leaves a site path as it is', () => {
    expect(panelImageUrl('/background.jpg', 640)).toBe('/background.jpg')
  })

  it('leaves a Cloudinary address that is not an upload as it is', () => {
    const fetched = 'https://res.cloudinary.com/demo/image/fetch/https://example.com/a.jpg'
    expect(panelImageUrl(fetched, 640)).toBe(fetched)
  })
})

describe('panelImageSrcset', () => {
  it('lists one candidate per width', () => {
    expect(panelImageSrcset(CLOUDINARY, [640, 1280])).toBe(
      [
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v1712/site/photo.jpg 640w',
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1280/v1712/site/photo.jpg 1280w',
      ].join(', '),
    )
  })

  it('has no candidates for a site path, which is served as it is', () => {
    expect(panelImageSrcset('/background.jpg', [640, 1280])).toBeUndefined()
  })
})
