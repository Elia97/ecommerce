import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { listOrderTransitions } from '@/lib/db/order-transitions'

const ORDER = '00000000-0000-4000-8000-0000000000aa'

const WHEN = '2026-09-12T14:03:22.123Z'

describe('listOrderTransitions', () => {
  it('reads the moves of one order in the order they happened, with the person who made each', async () => {
    const { db, calls } = rowsHarness(() => [
      {
        from_status: 'preparing',
        to_status: 'shipped',
        created_at: WHEN,
        actor_name: 'Staff',
        actor_email: 'staff@example.test',
      },
    ])

    expect(await listOrderTransitions(db, ORDER)).toEqual([
      {
        fromStatus: 'preparing',
        toStatus: 'shipped',
        createdAt: WHEN,
        actorName: 'Staff',
        actorEmail: 'staff@example.test',
      },
    ])
    expect(calls[0]?.text).toContain('left join "user" on "user"."id" = "order_transition"."actor_id"')
    expect(calls[0]?.text).toContain('where "order_transition"."order_id" = $1')
    expect(calls[0]?.text).toContain('order by "order_transition"."created_at"')
  })
})
