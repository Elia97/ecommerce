import { panelActions } from '@elia97/pannello/actions'

import { admin } from '@/actions/admin'
import { contact } from '@/actions/contact'

export const server = {
  contact,
  panel: panelActions,
  admin,
}
