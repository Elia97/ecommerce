import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import PanelImage from './panel-image.astro'

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1712/site/photo.jpg'
const props = { alt: 'A photo', widths: [640, 1280], sizes: '100vw' }

async function renderImage(extra: Record<string, unknown>) {
  const document = await renderToFragment(PanelImage, { props: { ...props, ...extra } })
  return document.querySelector('img')
}

describe('panel-image.astro', () => {
  it('serves a Cloudinary photo at the widths the layout asks for', async () => {
    const image = await renderImage({ src: CLOUDINARY })

    expect(image?.getAttribute('src')).toContain('/upload/f_auto,q_auto,c_limit,w_1280/')
    expect(image?.getAttribute('srcset')).toContain('w_640/v1712/site/photo.jpg 640w')
    expect(image?.getAttribute('sizes')).toBe('100vw')
    expect(image?.getAttribute('alt')).toBe('A photo')
  })

  it('serves a site path as it is, without candidates', async () => {
    const image = await renderImage({ src: '/background.jpg' })

    expect(image?.getAttribute('src')).toBe('/background.jpg')
    expect(image?.hasAttribute('srcset')).toBe(false)
    expect(image?.hasAttribute('sizes')).toBe(false)
  })

  it('loads lazily by default, and eagerly when the caller asks', async () => {
    expect((await renderImage({ src: CLOUDINARY }))?.getAttribute('loading')).toBe('lazy')
    const eager = await renderImage({ src: CLOUDINARY, loading: 'eager', fetchpriority: 'high', class: 'w-full' })

    expect(eager?.getAttribute('loading')).toBe('eager')
    expect(eager?.getAttribute('fetchpriority')).toBe('high')
    expect(eager?.getAttribute('class')).toBe('w-full')
  })
})
