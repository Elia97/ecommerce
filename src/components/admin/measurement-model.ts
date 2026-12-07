export const CENTIMETRES_PATTERN = '[1-9]\\d{0,7}(?:[.,]\\d)?|0[.,][1-9]'

export function formatCentimetres(valueMm: number): string {
  return valueMm % 10 === 0 ? String(valueMm / 10) : (valueMm / 10).toFixed(1)
}

export function centimetresToMm(raw: string): number {
  return Math.round(Number(raw.trim().replace(',', '.')) * 10)
}
