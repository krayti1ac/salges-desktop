import { createSharedCollectionHandlers } from '@/lib/shared-json-route'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-pos-sales.json',
  collectionKey: 'tickets',
  maxItems: 1000,
})
