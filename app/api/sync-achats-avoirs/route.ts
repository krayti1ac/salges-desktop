import { createSharedCollectionHandlers } from '@/lib/shared-json-route'

export const { GET, POST } = createSharedCollectionHandlers({
  filename: 'shared-achats-avoirs.json',
  collectionKey: 'records',
  maxItems: 500,
})
