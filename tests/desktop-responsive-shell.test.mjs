import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const DESKTOP_ROOT = path.resolve(import.meta.dirname, '..')

function read(relPath) {
  return fs.readFileSync(path.join(DESKTOP_ROOT, relPath), 'utf8')
}

function walkTsx(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'api' || entry.name === 'node_modules' || entry.name === '.next') continue
      walkTsx(full, acc)
    } else if (entry.name.endsWith('.tsx')) {
      acc.push(full)
    }
  }
  return acc
}

test('responsive: RootLayout exports mobile-ready Viewport config', () => {
  const layout = read('app/layout.tsx')
  assert.match(layout, /export const viewport:\s*Viewport/)
  assert.match(layout, /width:\s*["']device-width["']/)
  assert.match(layout, /viewportFit:\s*["']cover["']/)
})

test('responsive: SalgesDesktopShell uses dynamic viewport height and never w-screen', () => {
  const shell = read('components/admin/SalgesDesktopShell.tsx')
  assert.match(shell, /h-dvh/)
  assert.match(shell, /w-full/)
  assert.doesNotMatch(shell, /\bw-screen\b/)
})

test('responsive: ShellSidebar supports full-width mobile off-canvas drawer with backdrop', () => {
  const sidebar = read('components/admin/shell/ShellSidebar.tsx')
  assert.match(sidebar, /data-shell-sidebar="true"/)
  assert.match(sidebar, /hidden md:flex/)
  assert.match(sidebar, /max-md:fixed/)
  assert.match(sidebar, /lg:hidden fixed inset-0/)
})

test('responsive: ShellTopRoleBar and ShellHeaderBar avoid mobile overflow', () => {
  const topBar = read('components/admin/shell/ShellTopRoleBar.tsx')
  const header = read('components/admin/shell/ShellHeaderBar.tsx')
  assert.match(topBar, /overflow-x-auto/)
  assert.match(header, /calc\(100vw-1rem\)/)
  assert.match(header, /md:hidden/)
})

test('responsive: globals.css provides mobile rules for dialogs, 12-col grids, fieldsets, and scrollbars', () => {
  const css = read('app/globals.css')
  assert.match(css, /min-inline-size:\s*0/)
  assert.match(css, /@media\s*\(max-width:\s*767px\)/)
  assert.match(css, /max-width:\s*calc\(100vw\s*-\s*1rem\)\s*!important/)
  assert.match(css, /\.grid-cols-12/)
  assert.match(css, /@media\s*\(max-width:\s*639px\)/)
})

test('responsive: no TSX screen uses w-screen causing horizontal mobile overflow', () => {
  const files = [
    ...walkTsx(path.join(DESKTOP_ROOT, 'app')),
    ...walkTsx(path.join(DESKTOP_ROOT, 'components')),
  ]
  const offenders = files.filter((file) => /\bw-screen\b/.test(fs.readFileSync(file, 'utf8')))
  assert.deepEqual(
    offenders.map((f) => path.relative(DESKTOP_ROOT, f)),
    []
  )
})
