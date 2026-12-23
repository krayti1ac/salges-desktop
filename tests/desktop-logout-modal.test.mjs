import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const DESKTOP_ROOT = path.resolve(import.meta.dirname, '..')

test('desktop-logout-modal: LogoutConfirmModal exists and uses no heavy deps', () => {
  const p = path.join(DESKTOP_ROOT, 'components', 'admin', 'shell', 'LogoutConfirmModal.tsx')
  assert.ok(fs.existsSync(p), 'Missing LogoutConfirmModal.tsx')
  const src = fs.readFileSync(p, 'utf8')
  assert.match(src, /role="dialog"/)
  assert.match(src, /aria-modal="true"/)
  assert.match(src, /Escape/)
  assert.doesNotMatch(src, /sweetalert2/)
  assert.match(src, /bg-\[#5c6bc0\]/)
  assert.match(src, /bg-slate-500/)
})

test('desktop-logout-modal: wired into ShellSidebar and SalgesDesktopShell', () => {
  const sidebar = fs.readFileSync(path.join(DESKTOP_ROOT, 'components', 'admin', 'shell', 'ShellSidebar.tsx'), 'utf8')
  const shell = fs.readFileSync(path.join(DESKTOP_ROOT, 'components', 'admin', 'SalgesDesktopShell.tsx'), 'utf8')
  assert.match(sidebar, /LogOut/)
  assert.match(sidebar, /onLogout/)
  assert.match(shell, /LogoutConfirmModal/)
  assert.match(shell, /logoutConfirmOpen/)
})
