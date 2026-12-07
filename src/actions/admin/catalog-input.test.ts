import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { gridAxesSchema, gridSchema, productSchema } from '@/actions/admin/catalog-input'

const PRODUCT = '00000000-0000-4000-8000-0000000000aa'
const LIST = '00000000-0000-4000-8000-0000000000bb'
const VARIANT = '00000000-0000-4000-8000-000000000001'

const TRANSLATION = { locale: 'it', name: 'Borsa a tracolla', description: '  in tela  ' }

const BASE = { code: 'borsa-01', position: 0, isPublished: false }

function parseProduct(overrides: Record<string, unknown> = {}) {
  return productSchema.safeParse({ ...BASE, translations: [TRANSLATION], ...overrides })
}

function issuesOf(overrides: Record<string, unknown>) {
  return parseProduct(overrides).error?.issues.map((issue) => [issue.path, issue.message])
}

describe('il payload del prodotto', () => {
  it('ricava lo slug dal nome quando nessuno lo ha scritto', () => {
    expect(parseProduct().data?.translations[0]?.slug).toBe('borsa-a-tracolla')
  })

  it('normalizza lo slug scritto a mano', () => {
    const translations = [{ ...TRANSLATION, slug: 'Borsa Tracolla 2!' }]
    expect(parseProduct({ translations }).data?.translations[0]?.slug).toBe('borsa-tracolla-2')
  })

  it('ripulisce descrizione e descrizione breve, e quelle vuote o assenti diventano null', () => {
    const [entry] = parseProduct({ translations: [{ ...TRANSLATION, summary: '  ' }] }).data?.translations ?? []

    expect(entry?.description).toBe('in tela')
    expect(entry?.summary).toBeNull()
    expect(
      parseProduct({ translations: [{ locale: 'it', name: 'Borsa', summary: ' Comoda. ' }] }).data?.translations[0],
    ).toMatchObject({ summary: 'Comoda.', description: null })
  })

  it("lascia fuori l'id di un prodotto che non esiste ancora", () => {
    expect(parseProduct().data).not.toHaveProperty('id')
    expect(parseProduct({ id: PRODUCT }).data?.id).toBe(PRODUCT)
  })

  it('rifiuta una lingua che il sito non serve', () => {
    expect(parseProduct({ translations: [{ ...TRANSLATION, locale: 'fr' }] }).success).toBe(false)
  })

  it('rifiuta un codice vuoto, un nome vuoto e un ordine fuori dalla colonna', () => {
    expect(issuesOf({ code: '  ' })).toEqual([[['code'], dictionary['admin.validation.code']]])
    expect(issuesOf({ code: 'Borsa 01' })).toEqual([[['code'], dictionary['admin.validation.code']]])
    expect(parseProduct({ translations: [{ ...TRANSLATION, name: ' ' }] }).success).toBe(false)
    expect(parseProduct({ position: -1 }).success).toBe(false)
    expect(parseProduct({ position: 1.5 }).success).toBe(false)
  })

  it('rifiuta la stessa lingua due volte, che l’upsert toccherebbe due volte nella stessa riga', () => {
    expect(issuesOf({ translations: [TRANSLATION, TRANSLATION] })).toEqual([
      [['translations'], dictionary['admin.validation.oneTextPerLocale']],
    ])
  })

  it('mette sul campo dello slug il messaggio di uno slug rimasto vuoto', () => {
    expect(issuesOf({ translations: [{ locale: 'it', name: '★' }] })).toEqual([
      [['translations', 0, 'slug'], dictionary['admin.validation.emptySlug']],
    ])
  })

  it('pubblica una scheda con il nome nella lingua del sito', () => {
    expect(parseProduct({ isPublished: true }).success).toBe(true)
  })

  it('rifiuta di pubblicare una scheda senza testi, sulla casella della pubblicazione', () => {
    expect(issuesOf({ isPublished: true, translations: [] })).toEqual([
      [['isPublished'], dictionary['admin.validation.publishedLocales'].replace('{languages}', 'italiano')],
    ])
  })
})

describe('il payload degli assi', () => {
  it('ripulisce i codici in maiuscolo, toglie quelli vuoti e tiene ognuno una volta sola', () => {
    const parsed = gridAxesSchema.parse({
      productId: PRODUCT,
      productCode: 'BORSA-01',
      sizes: [' S ', 'M', 's', '  '],
      colors: ['nero'],
    })

    expect(parsed.sizes).toEqual(['S', 'M'])
    expect(parsed.colors).toEqual(['NERO'])
  })

  it('rifiuta un prodotto che non è un identificatore', () => {
    const payload = { productId: 'BORSA-01', productCode: 'BORSA-01', sizes: [], colors: [] }
    expect(gridAxesSchema.safeParse(payload).success).toBe(false)
  })
})

function parseEdit(edit: Record<string, unknown>) {
  return gridSchema.parse({ priceListId: LIST, edits: [{ variantId: VARIANT, ...edit }] }).edits[0]
}

describe('il payload della griglia', () => {
  it('distingue un prezzo non toccato da uno cancellato, che saveGrid tratta in modo diverso', () => {
    expect(parseEdit({})).toEqual({ variantId: VARIANT })
    expect(parseEdit({ amountCents: null })).toEqual({ variantId: VARIANT, amountCents: null })
  })

  it('porta i campi che il pannello ha modificato', () => {
    expect(parseEdit({ sku: 'BORSA-01-M-NERO', amountCents: 14900 })).toEqual({
      variantId: VARIANT,
      sku: 'BORSA-01-M-NERO',
      amountCents: 14900,
    })
  })

  it('rifiuta un importo che il check del database respingerebbe, e uno SKU vuoto', () => {
    expect(() => parseEdit({ amountCents: -1 })).toThrow()
    expect(() => parseEdit({ amountCents: 14900.5 })).toThrow()
    expect(() => parseEdit({ sku: '  ' })).toThrow()
  })

  it('rifiuta una variante e un listino che non sono identificatori', () => {
    expect(() => parseEdit({ variantId: 'cella-1' })).toThrow()
    expect(gridSchema.safeParse({ priceListId: 'b2c', edits: [] }).success).toBe(false)
  })
})
