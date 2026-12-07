import { describe, expect, it } from 'vitest'

import { TRACKING_CODE_PLACEHOLDER } from '@/lib/shipping/tracking'

import { it as dictionary } from '@/i18n/admin/it'

import { carrierCreateSchema, carrierUpdateSchema } from '@/actions/admin/carriers-input'

const CARRIER = '00000000-0000-4000-8000-0000000000bb'
const TEMPLATE = `https://corriere.example/traccia?spedizione=${TRACKING_CODE_PLACEHOLDER}`

describe('carrierCreateSchema', () => {
  it('ripulisce i campi e tiene il modello di tracking', () => {
    expect(carrierCreateSchema.parse({ code: ' brt ', name: ' BRT ', trackingUrl: ` ${TEMPLATE} ` })).toEqual({
      code: 'brt',
      name: 'BRT',
      trackingUrl: TEMPLATE,
    })
  })

  it('trasforma un modello vuoto in nessun modello', () => {
    expect(carrierCreateSchema.parse({ code: 'brt', name: 'BRT', trackingUrl: '  ' }).trackingUrl).toBeNull()
  })

  it.each(['BRT', 'poste_italiane', ''])('rifiuta il codice %j', (code) => {
    expect(carrierCreateSchema.safeParse({ code, name: 'BRT', trackingUrl: '' }).error?.issues[0]?.message).toBe(
      dictionary['admin.validation.code'],
    )
  })

  it('rifiuta un corriere senza nome', () => {
    expect(carrierCreateSchema.safeParse({ code: 'brt', name: ' ', trackingUrl: '' }).error?.issues[0]?.message).toBe(
      dictionary['admin.validation.filled'],
    )
  })

  it.each([
    'https://corriere.example/traccia',
    `http://corriere.example/traccia?spedizione=${TRACKING_CODE_PLACEHOLDER}`,
    `https://${TRACKING_CODE_PLACEHOLDER}.example/traccia`,
  ])('rifiuta il modello %s, con il segnaposto scritto nel messaggio', (trackingUrl) => {
    const message = carrierCreateSchema.safeParse({ code: 'brt', name: 'BRT', trackingUrl }).error?.issues[0]?.message

    expect(message).toBe(dictionary['admin.validation.trackingUrl'].replace('{placeholder}', TRACKING_CODE_PLACEHOLDER))
    expect(message).toContain(TRACKING_CODE_PLACEHOLDER)
  })
})

describe('carrierUpdateSchema', () => {
  it('vuole il corriere da modificare, e non porta il codice', () => {
    expect(carrierUpdateSchema.parse({ id: CARRIER, code: 'altro', name: 'SDA', trackingUrl: '' })).toEqual({
      id: CARRIER,
      name: 'SDA',
      trackingUrl: null,
    })
    expect(carrierUpdateSchema.safeParse({ name: 'SDA', trackingUrl: '' }).success).toBe(false)
    expect(carrierUpdateSchema.safeParse({ id: 'brt', name: 'SDA', trackingUrl: '' }).success).toBe(false)
  })
})
