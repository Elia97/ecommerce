import { describe, expect, it } from 'vitest'

import { isTrackingTemplate, TRACKING_URL_PATTERN, trackingLink } from '@/lib/shipping/tracking'

const TEMPLATE = 'https://corriere.example/traccia?spedizione={codice}'

describe('isTrackingTemplate', () => {
  it('accetta un URL https con il segnaposto del codice', () => {
    expect(isTrackingTemplate(TEMPLATE)).toBe(true)
    expect(isTrackingTemplate('https://corriere.example/spedizioni/{codice}/stato')).toBe(true)
  })

  it('rifiuta un URL senza il segnaposto, che porterebbe ogni cliente alla stessa pagina', () => {
    expect(isTrackingTemplate('https://corriere.example/traccia')).toBe(false)
  })

  it('rifiuta un URL che non è https', () => {
    expect(isTrackingTemplate('http://corriere.example/traccia?spedizione={codice}')).toBe(false)
    expect(isTrackingTemplate('javascript:alert({codice})')).toBe(false)
  })

  it('rifiuta il segnaposto nel dominio, dove il codice deciderebbe a quale sito porta il link', () => {
    expect(isTrackingTemplate('https://{codice}.example/traccia')).toBe(false)
    expect(isTrackingTemplate('https://corriere.example@{codice}/traccia')).toBe(false)
  })

  it('rifiuta un testo che non è un URL', () => {
    expect(isTrackingTemplate('https:// {codice}')).toBe(false)
  })
})

describe('TRACKING_URL_PATTERN', () => {
  const asBrowsersCompileIt = new RegExp(`^(?:${TRACKING_URL_PATTERN})$`, 'v')

  it('accetta nel browser un modello https con il segnaposto', () => {
    expect(asBrowsersCompileIt.test(TEMPLATE)).toBe(true)
  })

  it.each(['https://corriere.example/traccia', 'http://corriere.example/traccia?spedizione={codice}'])(
    'ferma nel browser %s, prima del server',
    (value) => {
      expect(asBrowsersCompileIt.test(value)).toBe(false)
    },
  )
})

describe('trackingLink', () => {
  it('mette il codice al posto del segnaposto', () => {
    expect(trackingLink(TEMPLATE, 'SDA123456')).toBe('https://corriere.example/traccia?spedizione=SDA123456')
  })

  it("codifica il codice, così un carattere riservato non cambia l'URL", () => {
    expect(trackingLink(TEMPLATE, 'AB 12/3&x=1')).toBe(
      'https://corriere.example/traccia?spedizione=AB%2012%2F3%26x%3D1',
    )
  })

  it('senza un modello non dà nessun link', () => {
    expect(trackingLink(null, 'SDA123456')).toBeNull()
  })
})
