import { createSharedCollectionHandlers } from '@/lib/shared-json-route'
import { DEFAULT_CLIENT_TYPES } from '@/lib/user-client-types'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-client-types.json',
  collectionKey: 'clientTypes',
  defaultItems: DEFAULT_CLIENT_TYPES,
  maxItems: 500,
})
