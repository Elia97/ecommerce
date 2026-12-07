export const TRACKING_CODE_PLACEHOLDER = '{codice}'

export const TRACKING_URL_PATTERN = `https://.*${TRACKING_CODE_PLACEHOLDER.replace(/[{}]/g, '\\$&')}.*`

function originWith(template: string, code: string): string | null {
  const url = template.replaceAll(TRACKING_CODE_PLACEHOLDER, code)
  return URL.canParse(url) ? new URL(url).origin : null
}

export function isTrackingTemplate(value: string): boolean {
  if (!value.startsWith('https://') || !value.includes(TRACKING_CODE_PLACEHOLDER)) return false
  const origin = originWith(value, 'a')
  return origin !== null && origin === originWith(value, 'b')
}

export function trackingLink(template: string | null, code: string): string | null {
  return template === null ? null : template.replaceAll(TRACKING_CODE_PLACEHOLDER, encodeURIComponent(code))
}
