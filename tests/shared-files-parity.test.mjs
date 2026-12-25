import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DESKTOP_ROOT = path.resolve(import.meta.dirname, '..')

function resolveSiblingPosRoot() {
  const candidates = [
    path.resolve(DESKTOP_ROOT, '..'),
    path.resolve(DESKTOP_ROOT, '..', 'SALGES_pos'),
  ]
  for (const dir of candidates) {
    if (
      dir !== DESKTOP_ROOT &&
      fs.existsSync(path.join(dir, 'lib', 'fefo-engine.ts')) &&
      fs.existsSync(path.join(dir, 'lib', 'shared-paths.ts'))
    ) {
      return dir
    }
  }
  return null
}

const normalizeLf = (content) => content.replace(/\r\n/g, '\n')

const PURE_SHARED_ENGINES = [
  'lib/fefo-engine.ts',
  'lib/canonical-client-normalizer.ts',
  'lib/return-policy.ts',
  'lib/visit-scheduler.ts',
  'lib/audit/field-audit-engine.ts',
  'lib/fleet/fleet-tracking-engine.ts',
]

test('shared pure engines stay byte-for-byte identical (LF-normalized) between Desktop and POS', (t) => {
  const posRoot = resolveSiblingPosRoot()
  if (!posRoot) {
    t.skip('Sibling salges-pos repository not present (standalone CI mode)')
    return
  }

  for (const relPath of PURE_SHARED_ENGINES) {
    const desktopPath = path.join(DESKTOP_ROOT, relPath)
    const posPath = path.join(posRoot, relPath)

    assert.ok(fs.existsSync(desktopPath), `Missing Desktop file: ${relPath}`)
    assert.ok(fs.existsSync(posPath), `Missing POS file: ${relPath}`)

    const desktopContent = normalizeLf(fs.readFileSync(desktopPath, 'utf8'))
    const posContent = normalizeLf(fs.readFileSync(posPath, 'utf8'))

    assert.equal(
      desktopContent,
      posContent,
      `Shared engine drift detected in ${relPath} between salges-desktop and salges-pos`
    )
  }
})

test('SHARED_DATA_FILES in lib/shared-paths.ts stays strictly synchronized between Desktop and POS', async (t) => {
  const posRoot = resolveSiblingPosRoot()
  if (!posRoot) {
    t.skip('Sibling salges-pos repository not present (standalone CI mode)')
    return
  }

  const desktopMod = await import(
    pathToFileURL(path.join(DESKTOP_ROOT, 'lib', 'shared-paths.ts')).href
  )
  const posMod = await import(
    pathToFileURL(path.join(posRoot, 'lib', 'shared-paths.ts')).href
  )

  assert.deepEqual(
    [...desktopMod.SHARED_DATA_FILES],
    [...posMod.SHARED_DATA_FILES],
    'SHARED_DATA_FILES list must match identically in salges-desktop and salges-pos'
  )
})

test('fr-ar-dictionary.ts preserves core business keys across Desktop and POS without regressions', async (t) => {
  const posRoot = resolveSiblingPosRoot()
  if (!posRoot) {
    t.skip('Sibling salges-pos repository not present (standalone CI mode)')
    return
  }

  const desktopMod = await import(
    pathToFileURL(path.join(DESKTOP_ROOT, 'lib', 'i18n', 'fr-ar-dictionary.ts')).href
  )
  const posMod = await import(
    pathToFileURL(path.join(posRoot, 'lib', 'i18n', 'fr-ar-dictionary.ts')).href
  )

  const deskKeys = new Map(
    desktopMod.RAW_FR_AR_ENTRIES.map(([k, v]) => [String(k).trim().toLowerCase(), String(v).trim()])
  )
  const posKeys = new Map(
    posMod.RAW_FR_AR_ENTRIES.map(([k, v]) => [String(k).trim().toLowerCase(), String(v).trim()])
  )

  let sharedCount = 0
  const missingInDesktop = []
  for (const k of posKeys.keys()) {
    if (deskKeys.has(k)) {
      sharedCount++
    } else {
      missingInDesktop.push(k)
    }
  }

  assert.equal(
    missingInDesktop.length,
    0,
    `Desktop fr-ar-dictionary.ts is missing ${missingInDesktop.length} key(s) present in salges-pos: ${missingInDesktop.join(', ')}`
  )

  assert.ok(
    sharedCount >= 2299,
    `Expected at least 2299 synchronized dictionary keys between Desktop & POS, found ${sharedCount}`
  )

  const CORE_ESSENTIAL_KEYS = [
    'clients',
    'ventes',
    'achats',
    'stock',
    'caisse',
    'retours',
    'secteurs',
    'facture',
    'bon de livraison',
    'crédit',
    'espèces',
    'enregistrer',
    'annuler',
    'supprimer',
    'modifier',
    'ajouter',
    'imprimer',
    'exporter',
    'fournisseurs',
    'total',
  ]

  for (const key of CORE_ESSENTIAL_KEYS) {
    assert.ok(
      deskKeys.get(key),
      `Desktop fr-ar-dictionary.ts is missing essential translation key "${key}"`
    )
    assert.ok(
      posKeys.get(key),
      `POS fr-ar-dictionary.ts is missing essential translation key "${key}"`
    )
  }

  // Translation sanity check on both sides
  assert.notEqual(desktopMod.translateFrToAr('Bon de Livraison'), 'Bon de Livraison')
  assert.notEqual(posMod.translateFrToAr('Bon de Livraison'), 'Bon de Livraison')
})
