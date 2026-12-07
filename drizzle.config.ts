import process from 'node:process'
import { defineConfig } from 'drizzle-kit'

// drizzle-kit gira sotto Node, dove il modulo virtuale `astro:env/server` non esiste.
// La diretta prima della pooled: PgBouncer in transaction mode respinge una migrazione senza dirlo.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL_UNPOOLED or DATABASE_URL unset — required by drizzle-kit')

export default defineConfig({
  // drizzle-kit importa ogni file che il glob restituisce, i test compresi.
  schema: './src/lib/db/schema/!(*.test).ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url },
})
