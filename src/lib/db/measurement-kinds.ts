export const MEASUREMENT_KINDS = ['waist', 'length', 'width', 'height', 'depth'] as const

export type MeasurementKind = (typeof MEASUREMENT_KINDS)[number]

export function isMeasurementKind(value: string): value is MeasurementKind {
  return (MEASUREMENT_KINDS as readonly string[]).includes(value)
}
