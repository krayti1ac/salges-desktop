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
import {
  getCachedControlVentesArchive,
  loadControlVentesArchive,
  loadControlVentesSection,
  resetControlVentesArchiveLoaderCache,
} from '../lib/control-ventes/archive-loader.ts'
import { getControlVentesArchiveCache } from '../lib/msAccessControlVentesEngine.ts'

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

const STATIC_IMPORT_ACCESS_CONTROL_VENTES_RE =
  /(?:import\s+[\s\S]*?from\s+['"][^'"]*access_control_ventes\.json['"]|require\(\s*['"][^'"]*access_control_ventes\.json['"]\s*\))/

const USE_CLIENT_DIRECTIVE_RE = /^\s*(?:\/\/[^\n]*\n|\s)*['"]use client['"]/
const USE_SERVER_DIRECTIVE_RE = /^\s*(?:\/\/[^\n]*\n|\s)*['"]use server['"]/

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

test('no-client-bundle-bloat: access_control_ventes.json is never statically imported in client files, hooks/, components/, or msAccessControlVentesEngine', () => {
  const rootsToScan = ['app', 'components', 'hooks', 'lib']
  const offenders = []

  for (const rootRel of rootsToScan) {
    const files = walkCodeFiles(path.join(DESKTOP_ROOT, rootRel))
    for (const absPath of files) {
      const relPath = path.relative(DESKTOP_ROOT, absPath).replace(/\\/g, '/')
      const content = fs.readFileSync(absPath, 'utf8')
      if (!STATIC_IMPORT_ACCESS_CONTROL_VENTES_RE.test(content)) continue

      const isHookOrComponent =
        relPath.startsWith('hooks/') || relPath.startsWith('components/')
      const isUseClientFile = USE_CLIENT_DIRECTIVE_RE.test(content)
      const isEngineFile = relPath === 'lib/msAccessControlVentesEngine.ts'
      const isAllowedServerFile =
        relPath === 'app/api/control-ventes/archive/route.ts' ||
        (relPath.startsWith('lib/actions/') && USE_SERVER_DIRECTIVE_RE.test(content))

      if (isHookOrComponent || isUseClientFile || isEngineFile || !isAllowedServerFile) {
        offenders.push(relPath)
      }
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `Static import of access_control_ventes.json is forbidden in browser-reachable files; found in: ${offenders.join(', ')}`
  )
})

test('no-client-bundle-bloat: server-only control-ventes archive route enforces private caching and section modes', () => {
  const routePath = path.join(DESKTOP_ROOT, 'app', 'api', 'control-ventes', 'archive', 'route.ts')
  assert.ok(fs.existsSync(routePath), 'Missing app/api/control-ventes/archive/route.ts')

  const src = fs.readFileSync(routePath, 'utf8')
  assert.equal(USE_CLIENT_DIRECTIVE_RE.test(src), false, 'API route must remain server-only')
  assert.match(src, /access_control_ventes\.json/)
  assert.match(src, /export async function GET/)
  assert.match(src, /Cache-Control/)
  assert.match(src, /private,\s*max-age=/)
  assert.doesNotMatch(src, /public,\s*max-age=/)
  assert.match(src, /mode === 'meta'/)
  assert.match(src, /searchParams\.get\('section'\)/)
})

test('control-ventes archive-loader: deduplicates requests, hydrates engine cache, and fails open safely', async () => {
  const originalFetch = globalThis.fetch
  resetControlVentesArchiveLoaderCache()

  try {
    let fetchCount = 0
    globalThis.fetch = async (url) => {
      fetchCount++
      const urlStr = String(url)
      if (urlStr.includes('section=frigos')) {
        return new Response(
          JSON.stringify({
            success: true,
            items: [{ CodeClient: '1001', code: 'EVR100', frigo: '555', Etat: 'bon' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            frigos: [{ CodeClient: '1001', code: 'EVR100', frigo: '555', Etat: 'bon' }],
            vendeurs: [{ vendeur: '105:SAID', TelVendeur: '0661' }],
            actions: [{ ID: 1, REFCLIENTS: '1001', OBSFRIGO: 'OK' }],
            clients: [{ Code: '1001', Nom: 'CLIENT A', Vendeur: '105:SAID' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Concurrent calls deduplicate to 1 network fetch and hydrate engine cache
    const [a, b] = await Promise.all([loadControlVentesArchive(), loadControlVentesArchive()])
    assert.equal(fetchCount, 1)
    assert.equal(a.frigos.length, 1)
    assert.deepEqual(a, b)
    assert.equal(getCachedControlVentesArchive().clients.length, 1)
    assert.equal(getControlVentesArchiveCache().frigos.length, 1)

    // Section call reuses already-loaded full archive without hitting network
    const frigos = await loadControlVentesSection('frigos')
    assert.equal(fetchCount, 1)
    assert.equal(frigos.length, 1)

    // Fail-open on server error and allow retry recovery
    resetControlVentesArchiveLoaderCache()
    globalThis.fetch = async () => new Response('Server Error', { status: 500 })
    const failed = await loadControlVentesArchive()
    assert.deepEqual(failed, { frigos: [], vendeurs: [], actions: [], clients: [] })

    let retryCount = 0
    globalThis.fetch = async () => {
      retryCount++
      return new Response(
        JSON.stringify({ success: true, items: [{ CodeClient: '2002', code: 'UGU200' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    }
    const recoveredFrigos = await loadControlVentesSection('frigos')
    assert.equal(retryCount, 1)
    assert.equal(recoveredFrigos[0]?.code, 'UGU200')
  } finally {
    resetControlVentesArchiveLoaderCache()
    globalThis.fetch = originalFetch
  }
})
