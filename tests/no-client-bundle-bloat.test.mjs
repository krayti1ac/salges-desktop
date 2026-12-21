import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  extractClientCatalogMeta,
  loadAccessClientByCode,
  loadAccessClientsArchive,
  resetAccessClientsLoaderCache,
} from '../lib/clients/access-clients-loader.ts'

const DESKTOP_ROOT = path.resolve(import.meta.dirname, '..')
const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'tests'])

function walkCodeFiles(dirPath, results = []) {
  if (!fs.existsSync(dirPath)) return results
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      walkCodeFiles(full, results)
    } else if (CODE_EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full)
    }
  }
  return results
}

const STATIC_IMPORT_MS_ACCESS_CLIENTS_RE =
  /(?:import\s+[\s\S]*?from\s+['"][^'"]*ms_access_clients\.json['"]|require\(\s*['"][^'"]*ms_access_clients\.json['"]\s*\))/

const USE_CLIENT_DIRECTIVE_RE = /^\s*(?:\/\/[^\n]*\n|\s)*['"]use client['"]/

test('no-client-bundle-bloat: ms_access_clients.json is never statically imported in client files, hooks/, or components/', () => {
  const rootsToScan = ['app', 'components', 'hooks', 'lib']
  const offenders = []

  for (const rootRel of rootsToScan) {
    const files = walkCodeFiles(path.join(DESKTOP_ROOT, rootRel))
    for (const absPath of files) {
      const relPath = path.relative(DESKTOP_ROOT, absPath).replace(/\\/g, '/')
      const content = fs.readFileSync(absPath, 'utf8')
      if (!STATIC_IMPORT_MS_ACCESS_CLIENTS_RE.test(content)) continue

      const isHookOrComponent =
        relPath.startsWith('hooks/') || relPath.startsWith('components/')
      const isUseClientFile = USE_CLIENT_DIRECTIVE_RE.test(content)
      const isAllowedServerRoute = relPath === 'app/api/clients/access-archive/route.ts'

      if (isHookOrComponent || isUseClientFile || !isAllowedServerRoute) {
        offenders.push(relPath)
      }
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `Static import of ms_access_clients.json is forbidden outside app/api/clients/access-archive/route.ts; found in: ${offenders.join(', ')}`
  )
})

test('no-client-bundle-bloat: server-only access-archive route exists with caching and query modes', () => {
  const routePath = path.join(DESKTOP_ROOT, 'app', 'api', 'clients', 'access-archive', 'route.ts')
  assert.ok(fs.existsSync(routePath), 'Missing app/api/clients/access-archive/route.ts')

  const src = fs.readFileSync(routePath, 'utf8')
  assert.equal(USE_CLIENT_DIRECTIVE_RE.test(src), false, 'API route must remain server-only')
  assert.match(src, /ms_access_clients\.json/)
  assert.match(src, /export async function GET/)
  assert.match(src, /Cache-Control/)
  assert.match(src, /private,\s*max-age=/)
  assert.doesNotMatch(src, /public,\s*max-age=/)
  assert.match(src, /mode === 'compact'/)
  assert.match(src, /searchParams\.get\('code'\)/)
})

test('access-clients-loader: deduplicates concurrent requests, caches in memory, and fails open safely', async () => {
  const originalFetch = globalThis.fetch
  resetAccessClientsLoaderCache()

  try {
    let fetchCount = 0
    globalThis.fetch = async (url) => {
      fetchCount++
      const urlStr = String(url)
      if (urlStr.includes('code=1001')) {
        return new Response(
          JSON.stringify({
            success: true,
            client: { id: '2', code: '1001', nom: 'CLIENT TEST', secteur: 'FAT: Nador', vendeur: '105:SAID' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({
          success: true,
          clients: [
            { id: '1', code: '1000', nom: 'EPICERIE A', secteur: 'SEL: Selouane', commerciale: '105:SAID' },
            { id: '2', code: '1001', nom: 'EPICERIE B', secteur: 'FAT: Nador', vendeur: '309:FATH' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Concurrent calls share a single in-flight promise
    const [first, second] = await Promise.all([
      loadAccessClientsArchive({ mode: 'full' }),
      loadAccessClientsArchive({ mode: 'full' }),
    ])
    assert.equal(fetchCount, 1)
    assert.equal(first.length, 2)
    assert.deepEqual(first, second)

    // Subsequent compact call reuses full cache without refetching
    const compact = await loadAccessClientsArchive({ mode: 'compact' })
    assert.equal(fetchCount, 1)
    assert.equal(compact.length, 2)

    // Lookup by code reuses full cache without hitting network
    const byCode = await loadAccessClientByCode('1001')
    assert.equal(fetchCount, 1)
    assert.equal(byCode?.nom, 'EPICERIE B')

    // Extract catalog options
    const meta = extractClientCatalogMeta(first)
    assert.deepEqual(meta.secteurs, ['FAT: Nador', 'SEL: Selouane'])
    assert.deepEqual(meta.commerciaux, ['105:SAID', '309:FATH'])

    // Fail-open on network/server failure and recover on retry
    resetAccessClientsLoaderCache()
    globalThis.fetch = async () => new Response('Server Error', { status: 500 })
    const failed = await loadAccessClientsArchive({ mode: 'compact' })
    assert.deepEqual(failed, [])

    let retryCount = 0
    globalThis.fetch = async () => {
      retryCount++
      return new Response(
        JSON.stringify({ success: true, clients: [{ id: '9', code: '9009', nom: 'RECOVERED' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }
    const recovered = await loadAccessClientsArchive({ mode: 'compact' })
    assert.equal(retryCount, 1)
    assert.equal(recovered[0]?.code, '9009')
  } finally {
    resetAccessClientsLoaderCache()
    globalThis.fetch = originalFetch
  }
})
