import { readdirSync, readFileSync } from 'node:fs'

export function migrations(): [name: string, text: string][] {
  return readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => [name, readFileSync(`drizzle/${name}`, 'utf8')])
}

export function journalTags(): string[] {
  const journal: { entries: { tag: string }[] } = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'))
  return journal.entries.map((entry) => entry.tag)
}
