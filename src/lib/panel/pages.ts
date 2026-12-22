import { definePanelPages } from '@elia97/pannello'

import Hero from '@/components/homepage/hero.astro'

import { heroSectionSchema } from '@/lib/schemas/homepage/hero'

export const pages = definePanelPages({
  homepage: {
    title: 'Homepage',
    sections: {
      hero: {
        title: 'Hero',
        file: 'src/content/homepage/hero.yml',
        schema: heroSectionSchema(),
        component: Hero,
      },
    },
  },
})
