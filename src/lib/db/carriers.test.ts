import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { carrierExists, createCarrier, listCarriers, updateCarrier } from '@/lib/db/carriers'

const CARRIER = '00000000-0000-4000-8000-0000000000bb'
const TEMPLATE = 'https://corriere.example/traccia?spedizione={codice}'

describe('listCarriers', () => {
  it("offre i corrieri in ordine di nome, con il modello dell'URL di tracking", async () => {
    const { db, calls } = rowsHarness(() => [{ id: CARRIER, code: 'sda', name: 'SDA', tracking_url: TEMPLATE }])

    expect(await listCarriers(db)).toEqual([{ id: CARRIER, code: 'sda', name: 'SDA', trackingUrl: TEMPLATE }])
    expect(calls[0]?.text).toContain('order by "carrier"."name"')
  })
})

describe('createCarrier', () => {
  it('scrive codice, nome e modello', async () => {
    const { db, calls } = rowsHarness(() => [{ id: CARRIER }])

    expect(await createCarrier(db, { code: 'brt', name: 'BRT', trackingUrl: TEMPLATE })).toBe('applied')
    expect(calls[0]?.params).toEqual(['brt', 'BRT', TEMPLATE])
  })

  it("risponde code-taken quando il codice è già di un altro corriere, invece di sollevare l'errore della chiave", async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await createCarrier(db, { code: 'sda', name: 'SDA', trackingUrl: null })).toBe('code-taken')
    expect(calls[0]?.text).toContain('on conflict (code) do nothing')
  })
})

describe('updateCarrier', () => {
  it('cambia nome e modello, mai il codice', async () => {
    const { db, calls } = rowsHarness(() => [{ id: CARRIER }])

    expect(await updateCarrier(db, CARRIER, { name: 'SDA Express', trackingUrl: null })).toBe(true)
    expect(calls[0]?.text).toContain('set name = $1, tracking_url = $2, updated_at = now()')
    expect(calls[0]?.text).not.toContain('code =')
    expect(calls[0]?.params).toEqual(['SDA Express', null, CARRIER])
  })

  it('risponde false quando il corriere non esiste più', async () => {
    const { db } = rowsHarness(() => [])

    expect(await updateCarrier(db, CARRIER, { name: 'SDA', trackingUrl: null })).toBe(false)
  })
})

describe('carrierExists', () => {
  it('answers false for an id that is not a uuid, without asking the database', async () => {
    const { db, calls } = rowsHarness(() => [{}])

    expect(await carrierExists(db, 'brt')).toBe(false)
    expect(calls).toHaveLength(0)
  })

  it('answers whether the carrier is still there', async () => {
    const { db } = rowsHarness((_text, params) => (params[0] === CARRIER ? [{}] : []))

    expect(await carrierExists(db, CARRIER)).toBe(true)
    expect(await carrierExists(db, '00000000-0000-4000-8000-0000000000cc')).toBe(false)
  })
})
