import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const DESKTOP_ROOT = process.cwd()
const POS_ROOT = path.resolve(DESKTOP_ROOT, '..', 'SALGES_pos')

test('SALGES_Desktop has custom high-resolution app icons and desktop manifest', () => {
  const requiredFiles = [
    'public/icon.svg',
    'public/icon-192.png',
    'public/icon-512.png',
    'public/apple-touch-icon.png',
    'public/favicon.ico',
    'app/favicon.ico',
  ]

  for (const rel of requiredFiles) {
    const abs = path.join(DESKTOP_ROOT, rel)
    assert.ok(fs.existsSync(abs), `Missing icon file: ${rel}`)
    const stat = fs.statSync(abs)
    assert.ok(stat.size > 1000, `Icon file unexpectedly small: ${rel} (${stat.size} bytes)`)
  }

  const icon512 = fs.statSync(path.join(DESKTOP_ROOT, 'public', 'icon-512.png'))
  assert.ok(icon512.size > 4000, `public/icon-512.png should exceed 4000 bytes (got ${icon512.size})`)

  const manifest = JSON.parse(
    fs.readFileSync(path.join(DESKTOP_ROOT, 'public', 'manifest.json'), 'utf8')
  )
  assert.equal(manifest.short_name, 'SALGES Bureau')
  assert.equal(manifest.theme_color, '#0f766e')
})

test('SALGES_Desktop icons are distinct from SALGES_pos icons', (t) => {
  const candidatePosRoots = [POS_ROOT, path.resolve(DESKTOP_ROOT, '..')]
  const resolvedPosRoot = candidatePosRoots.find(
    (dir) =>
      fs.existsSync(path.join(dir, 'app', 'favicon.ico')) &&
      fs.existsSync(path.join(dir, 'public', 'icon.svg'))
  )
  if (!resolvedPosRoot) {
    t.skip('Sibling SALGES POS repository not checked out in standalone CI')
    return
  }

  const deskFavicon = fs.readFileSync(path.join(DESKTOP_ROOT, 'app', 'favicon.ico'))
  const posFavicon = fs.readFileSync(path.join(resolvedPosRoot, 'app', 'favicon.ico'))
  assert.notDeepEqual(deskFavicon, posFavicon)

  const deskSvg = fs.readFileSync(path.join(DESKTOP_ROOT, 'public', 'icon.svg'), 'utf8')
  const posSvg = fs.readFileSync(path.join(resolvedPosRoot, 'public', 'icon.svg'), 'utf8')
  assert.notEqual(deskSvg, posSvg)
  assert.ok(deskSvg.includes('#0F766E'))
  assert.ok(posSvg.includes('#2563EB'))
})
