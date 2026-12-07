import { timestamp } from 'drizzle-orm/pg-core'

import type { Site } from '@/lib/site'

export type Locale = keyof Site['localeTags']

export const timestamps = {
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}
