import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import {
  code,
  distinctLocales,
  filled,
  missingLocales,
  nonNegativeInteger,
  publishedLocalesMessage,
  slugify,
} from '@/actions/admin/fields'

describe('missingLocales', () => {
  it('elenca le lingue del sito che le righe non portano', () => {
    expect(missingLocales([])).toEqual(['it'])
  })

  it('non elenca niente quando ogni lingua del sito ha la sua riga', () => {
    expect(missingLocales([{ locale: 'it' }])).toEqual([])
  })
})

describe('distinctLocales', () => {
  it('distingue le righe in lingue diverse da quelle con una lingua ripetuta', () => {
    expect(distinctLocales([{ locale: 'it' }, { locale: 'en' }])).toBe(true)
    expect(distinctLocales([{ locale: 'it' }, { locale: 'it' }])).toBe(false)
  })
})

describe('publishedLocalesMessage', () => {
  it('nomina le lingue mancanti per esteso, nella lingua di default del sito', () => {
    const expected = dictionary['admin.validation.publishedLocales'].replace('{languages}', 'inglese e tedesco')

    expect(publishedLocalesMessage(['en', 'de'])).toBe(expected)
  })
})

describe('slugify', () => {
  it('porta un accento sulla sua lettera di base', () => {
    expect(slugify('Custodia à Tracolla')).toBe('custodia-a-tracolla')
  })

  it('fa di ogni sequenza di punteggiatura un trattino solo', () => {
    expect(slugify('Borsa — Uomo / 115')).toBe('borsa-uomo-115')
  })

  it('non lascia trattini ai bordi', () => {
    expect(slugify('  ...Zaino!  ')).toBe('zaino')
  })
})

describe('i campi condivisi', () => {
  it('rifiutano un testo di soli spazi, con il messaggio del dizionario', () => {
    expect(filled.safeParse('   ').error?.issues[0]?.message).toBe(dictionary['admin.validation.filled'])
  })

  it('tengono un intero nel tetto della colonna integer di Postgres', () => {
    expect(nonNegativeInteger.safeParse(0).success).toBe(true)
    expect(nonNegativeInteger.safeParse(2_147_483_647).success).toBe(true)
    expect(nonNegativeInteger.safeParse(2_147_483_648).success).toBe(false)
    expect(nonNegativeInteger.safeParse(-1).success).toBe(false)
    expect(nonNegativeInteger.safeParse(1.5).success).toBe(false)
  })

  it.each(['b2c-it', 'usa', 'borse-uomo'])('accettano il codice %s', (value) => {
    expect(code.parse(` ${value} `)).toBe(value)
  })

  it.each(['B2C', 'b2c_it', '-b2c', 'b2c-', 'b2c--it', ''])('rifiutano il codice %j', (value) => {
    expect(code.safeParse(value).error?.issues[0]?.message).toBe(dictionary['admin.validation.code'])
  })
})
