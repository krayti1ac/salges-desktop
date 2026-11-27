import { createSharedCollectionHandlers } from '@/lib/shared-json-route'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-ventes-commandes.json',
  collectionKey: 'commandes',
  maxItems: 500,
})
