import { describe, expect, it } from 'vitest'

import { homepageCollectionSchema } from '@/lib/schemas/homepage'
import { heroSectionSchema } from '@/lib/schemas/homepage/hero'

const hero = {
  section: 'hero',
  title: 'Titolo',
  buttons: [{ label: 'Azione', url: '/contatti' }],
}

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'

describe('heroSectionSchema', () => {
  it('accepts a well-formed section', () => {
    expect(heroSectionSchema().safeParse(hero).success).toBe(true)
  })

  it.each([CLOUDINARY, '/background.jpg'])('accepts an optional background without alt: %s', (src) => {
    expect(heroSectionSchema().safeParse({ ...hero, image: { src } }).success).toBe(true)
  })

  it('rejects a background outside Cloudinary and the site', () => {
    const result = heroSectionSchema().safeParse({ ...hero, image: { src: 'https://example.com/a.jpg' } })
    expect(result.success).toBe(false)
  })

  it('rejects an alt on the background, which renders as decorative', () => {
    const result = heroSectionSchema().safeParse({ ...hero, image: { src: CLOUDINARY, alt: 'A landscape' } })
    expect(result.success).toBe(false)
  })

  it('rejects an unknown key instead of stripping it', () => {
    const result = heroSectionSchema().safeParse({ ...hero, subtitile: 'typo' })
    expect(result.success).toBe(false)
  })

  it('rejects an unknown key inside a nested cta', () => {
    const result = heroSectionSchema().safeParse({
      ...hero,
      buttons: [{ label: 'Azione', url: '/contatti', target: '_blank' }],
    })
    expect(result.success).toBe(false)
  })

  it('labels every editable field for the content panel', () => {
    const { shape } = heroSectionSchema()
    const labels = Object.entries(shape)
      .filter(([key]) => key !== 'section')
      .map(([key, field]) => [key, field.meta()?.label])
    expect(labels).toEqual([
      ['eyebrow', 'Occhiello'],
      ['title', 'Titolo'],
      ['subtitle', 'Sottotitolo'],
      ['image', 'Sfondo'],
      ['buttons', 'Pulsanti'],
    ])
  })
})

describe('homepageCollectionSchema', () => {
  it('carries the strictness through the discriminated union', () => {
    expect(homepageCollectionSchema().safeParse(hero).success).toBe(true)
    expect(homepageCollectionSchema().safeParse({ ...hero, subtitile: 'typo' }).success).toBe(false)
  })
})
