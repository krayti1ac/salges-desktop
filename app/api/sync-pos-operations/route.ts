import { createSharedCollectionHandlers } from '@/lib/shared-json-route'
import { POS_OPERATIONS_FILE, type PosOperationRecord } from '@/lib/operational-loop-service'

export const { GET, POST } = createSharedCollectionHandlers<PosOperationRecord>({
  filename: POS_OPERATIONS_FILE,
  collectionKey: 'operations',
  maxItems: 2000,
  idField: 'id',
})
