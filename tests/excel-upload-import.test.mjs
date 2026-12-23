import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = path.resolve(import.meta.dirname, '..')

test('excel-upload-import: utility module exports expected functions', async () => {
  const mod = await import('../lib/import/excel-upload-utils.ts')
  assert.equal(typeof mod.validateExcelFile, 'function')
  assert.equal(typeof mod.parseExcelBuffer, 'function')
  assert.equal(typeof mod.buildImportPreview, 'function')
  assert.equal(typeof mod.fileToBase64, 'function')
  assert.equal(typeof mod.base64ToArrayBuffer, 'function')
  assert.equal(typeof mod.detectProductColumns, 'function')
  assert.equal(typeof mod.detectClientColumns, 'function')
})

test('excel-upload-import: dropzone component exists', () => {
  const filePath = path.join(rootDir, 'components', 'admin', 'import', 'ExcelUploadDropzone.tsx')
  assert.ok(fs.existsSync(filePath), 'ExcelUploadDropzone.tsx should exist')
})

test('excel-upload-import: import pages use dropzone not hardcoded paths', () => {
  const productsPage = fs.readFileSync(path.join(rootDir, 'app', 'admin', 'import', 'page.tsx'), 'utf8')
  const clientsPage = fs.readFileSync(path.join(rootDir, 'app', 'admin', 'import-clients', 'page.tsx'), 'utf8')
  assert.ok(productsPage.includes('ExcelUploadDropzone'), 'products page should use dropzone')
  assert.ok(clientsPage.includes('ExcelUploadDropzone'), 'clients page should use dropzone')
  assert.ok(!productsPage.includes('E:\\\\SALGES'), 'products page should not have hardcoded path')
  assert.ok(!clientsPage.includes('E:\\\\SALGES'), 'clients page should not have hardcoded path')
})

test('excel-upload-import: server actions accept base64 data', () => {
  const productsAction = fs.readFileSync(path.join(rootDir, 'lib', 'actions', 'import-products.ts'), 'utf8')
  const clientsAction = fs.readFileSync(path.join(rootDir, 'lib', 'actions', 'import-clients.ts'), 'utf8')
  assert.ok(productsAction.includes('base64Data'), 'products action should accept base64Data')
  assert.ok(clientsAction.includes('base64Data'), 'clients action should accept base64Data')
})
