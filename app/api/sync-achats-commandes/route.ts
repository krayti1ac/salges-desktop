import { createSharedCollectionHandlers } from '@/lib/shared-json-route'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-achats-commandes.json',
  collectionKey: 'orders',
  maxItems: 500,
})
