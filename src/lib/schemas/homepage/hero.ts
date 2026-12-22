import { backgroundSchema } from '@elia97/pannello'
import { z } from 'astro/zod'

import { ctaSchema } from '../common'

export function heroSectionSchema() {
  return z.strictObject({
    section: z.literal('hero'),
    eyebrow: z.string().optional().meta({ label: 'Occhiello' }),
    title: z.string().min(1).meta({ label: 'Titolo' }),
    subtitle: z.string().optional().meta({ label: 'Sottotitolo', widget: 'textarea' }),
    image: backgroundSchema().optional().meta({ label: 'Sfondo' }),
    buttons: z.array(ctaSchema).max(2).default([]).meta({ label: 'Pulsanti' }),
  })
}

export type HeroSection = z.infer<ReturnType<typeof heroSectionSchema>>
