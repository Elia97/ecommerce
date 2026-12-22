import { existsSync } from 'node:fs'
import type { PanelCollections } from '@elia97/pannello'
import { describe, expect, it } from 'vitest'

import { collections } from '@/lib/panel/collections'
import { pages } from '@/lib/panel/pages'

const registered: PanelCollections = collections
const sections = Object.values(pages).flatMap((page) => Object.entries(page.sections))

describe('the content panel registry of pages', () => {
  it('opens the homepage with its hero', () => {
    expect(Object.keys(pages.homepage?.sections ?? {})).toContain('hero')
  })

  it.each(sections)('%s points to the content file of the default language', (name, section) => {
    expect(existsSync(section.file), section.file).toBe(true)
    expect(section.schema.shape.section.value).toBe(name)
  })

  it.each(sections)('%s carries the component the canvas renders', (_name, section) => {
    expect(section.component).toBeTypeOf('function')
  })
})

describe('the content panel registry of collections', () => {
  it('points every collection to an existing folder', () => {
    for (const [name, collection] of Object.entries(registered)) {
      expect(existsSync(collection.folder), name).toBe(true)
    }
  })
})
