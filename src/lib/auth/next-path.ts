export function safeNextPath(next: string | null, origin: string, fallback: string): string {
  if (!next?.startsWith('/')) return fallback
  const base = new URL(origin)
  const target = URL.parse(next, base)
  if (!target || target.origin !== base.origin) return fallback
  const path = `${target.pathname}${target.search}${target.hash}`
  return path.startsWith('//') ? fallback : path
}
