import { register } from 'node:module'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const loaderCode = `
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = ${JSON.stringify(path.resolve(import.meta.dirname, '..'))}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const subPath = specifier.slice(2)
    const base = path.join(rootDir, subPath)
    const candidates = [
      base,
      base + '.ts',
      base + '.tsx',
      base + '.mjs',
      base + '.js',
      path.join(base, 'index.ts'),
      path.join(base, 'index.tsx'),
      path.join(base, 'index.js'),
    ]
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return nextResolve(pathToFileURL(candidate).href, context)
      }
    }
  }
  return nextResolve(specifier, context)
}
`

register('data:text/javascript,' + encodeURIComponent(loaderCode), pathToFileURL(import.meta.filename).href)
