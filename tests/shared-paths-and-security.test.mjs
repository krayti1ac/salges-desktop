import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs/promises'
import {
  SHARED_DATA_FILES,
  updateJsonAtomically,
  readJsonSafely,
  writeJsonAtomically,
} from '../lib/shared-paths.ts'
import { restoreSystemBackup } from '../lib/actions/backup.ts'

test('SHARED_DATA_FILES uses canonical filenames without typos', () => {
  assert.ok(SHARED_DATA_FILES.includes('shared-banks.json'))
  assert.ok(SHARED_DATA_FILES.includes('shared-achats-data.json'))
  assert.equal(SHARED_DATA_FILES.includes('shared-banques.json'), false)
  assert.equal(SHARED_DATA_FILES.includes('shared-purchases.json'), false)
})

test('updateJsonAtomically prevents lost updates under concurrent writes', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-desktop-lock-'))
  const filePath = path.join(tmpDir, 'counter.json')
  try {
    await writeJsonAtomically(filePath, { count: 0 })
    await Promise.all(
      Array.from({ length: 12 }, () =>
        updateJsonAtomically(filePath, { count: 0 }, (cur) => ({ count: cur.count + 1 }))
      )
    )
    const result = await readJsonSafely(filePath, { count: 0 })
    assert.equal(result.count, 12)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})

test('restoreSystemBackup rejects path traversal backupId values', async () => {
  const res = await restoreSystemBackup('../../etc')
  assert.equal(res.success, false)
  assert.match(res.error || '', /invalide/i)
})
