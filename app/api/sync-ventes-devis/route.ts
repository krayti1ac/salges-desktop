import { createSharedCollectionHandlers } from '@/lib/shared-json-route'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-ventes-devis.json',
  collectionKey: 'devis',
  maxItems: 500,
})
