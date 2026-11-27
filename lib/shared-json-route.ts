import { NextResponse } from 'next/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
  writeJsonAtomically,
} from '@/lib/shared-paths'

export interface SharedCollectionRouteOptions<T extends Record<string, any>> {
  filename: string
  collectionKey: string
  defaultItems?: T[]
  maxItems?: number
  idField?: keyof T & string
}

/**
 * Shared GET/POST handlers for list-backed JSON files stored under the SALGES root.
 * Supports full-array sync, single-item upsert (`{ item }` or single object), and `{ action: 'delete', id }`.
 */
export function createSharedCollectionHandlers<T extends Record<string, any>>(
  options: SharedCollectionRouteOptions<T>
) {
  const {
    filename,
    collectionKey,
    defaultItems = [],
    maxItems = 500,
    idField = 'id' as keyof T & string,
  } = options

  async function GET() {
    try {
      const items = await readJsonSafely<T[]>(
        getCandidateFilePaths(filename),
        defaultItems
      )
      const list = Array.isArray(items) ? items : defaultItems
      return NextResponse.json({
        success: true,
        [collectionKey]: list,
        items: list,
        count: list.length,
      })
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || `Failed to load ${filename}` },
        { status: 500 }
      )
    }
  }

  async function POST(req: Request) {
    try {
      const body = await req.json()
      const filePath = getSharedFilePath(filename)

      if (body?.action === 'delete' && body?.id !== undefined) {
        const targetId = String(body.id)
        const next = await updateJsonAtomically<T[]>(filePath, defaultItems, (current) => {
          const list = Array.isArray(current) ? current : defaultItems
          return list.filter((entry) => String(entry?.[idField]) !== targetId)
        })
        return NextResponse.json({
          success: true,
          [collectionKey]: next,
          items: next,
          count: next.length,
        })
      }

      const rawList = Array.isArray(body)
        ? body
        : Array.isArray(body?.[collectionKey])
          ? body[collectionKey]
          : Array.isArray(body?.items)
            ? body.items
            : null

      if (rawList) {
        const trimmed = rawList.slice(0, maxItems)
        await writeJsonAtomically(filePath, trimmed)
        return NextResponse.json({
          success: true,
          [collectionKey]: trimmed,
          items: trimmed,
          count: trimmed.length,
        })
      }

      const candidateItem: T | null =
        body?.item && typeof body.item === 'object'
          ? body.item
          : body && typeof body === 'object' && body[idField] !== undefined
            ? (body as T)
            : null

      if (!candidateItem) {
        return NextResponse.json(
          { error: `Invalid payload for ${filename}` },
          { status: 400 }
        )
      }

      const itemId = String(candidateItem[idField] ?? '')
      if (!itemId) {
        return NextResponse.json(
          { error: `Missing '${idField}' on item` },
          { status: 400 }
        )
      }

      const next = await updateJsonAtomically<T[]>(filePath, defaultItems, (current) => {
        const list = Array.isArray(current) ? [...current] : [...defaultItems]
        const idx = list.findIndex((entry) => String(entry?.[idField]) === itemId)
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...candidateItem }
        } else {
          list.unshift(candidateItem)
        }
        return list.slice(0, maxItems)
      })

      return NextResponse.json({
        success: true,
        item: candidateItem,
        [collectionKey]: next,
        items: next,
        count: next.length,
      })
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || `Failed to save ${filename}` },
        { status: 500 }
      )
    }
  }

  return { GET, POST }
}
