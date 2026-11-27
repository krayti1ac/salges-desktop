import { createSharedCollectionHandlers } from '@/lib/shared-json-route'
import { DEFAULT_CHARGES } from '@/lib/user-charges'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-charges.json',
  collectionKey: 'charges',
  defaultItems: DEFAULT_CHARGES,
  maxItems: 500,
})
