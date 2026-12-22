import { PANEL_ROUTE } from '../panel/route'

// biome-ignore format: una voce per riga, così i cherry-pick da vetrina non confliggono
export const ROBOTS_DISALLOWED_PATHS: readonly string[] = [
]

// biome-ignore format: una voce per riga, così i cherry-pick da vetrina non confliggono
export const NOINDEX_PATHS: readonly string[] = [
  PANEL_ROUTE,
  '/accedi',
  '/reimposta-password',
  '/admin',
]

// biome-ignore format: una voce per riga, così i cherry-pick da vetrina non confliggono
export const CUSTOM_SITEMAP_PATHS: readonly string[] = [
]
