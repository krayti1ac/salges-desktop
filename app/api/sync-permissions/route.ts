import { NextResponse } from 'next/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import type { MenuItemNode } from '@/lib/menu-permissions-tree'

const PERMISSIONS_FILE = 'shared-permissions.json'

export interface StoredPermissionsDoc {
  users: Record<string, MenuItemNode[]>
  updatedAt?: string
  updatedBy?: string
}

const DEFAULT_DOC: StoredPermissionsDoc = {
  users: {},
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const user = searchParams.get('user')?.trim()
    const doc = await readJsonSafely<StoredPermissionsDoc>(
      getCandidateFilePaths(PERMISSIONS_FILE),
      DEFAULT_DOC
    )
    const users = doc?.users && typeof doc.users === 'object' ? doc.users : {}
    return NextResponse.json({
      success: true,
      users,
      menuTree: user ? users[user] ?? null : null,
      updatedAt: doc?.updatedAt ?? null,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to read permissions' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const targetPath = getSharedFilePath(PERMISSIONS_FILE)
    const now = new Date().toISOString()

    if (body?.users && typeof body.users === 'object' && !Array.isArray(body.users)) {
      const next = await updateJsonAtomically<StoredPermissionsDoc>(
        targetPath,
        DEFAULT_DOC,
        (current) => ({
          users: { ...(current?.users || {}), ...body.users },
          updatedAt: now,
          updatedBy: body?.updatedBy ? String(body.updatedBy) : current?.updatedBy,
        })
      )
      return NextResponse.json({
        success: true,
        users: next.users,
        updatedAt: next.updatedAt,
      })
    }

    const user = typeof body?.user === 'string' ? body.user.trim() : ''
    const menuTree = Array.isArray(body?.menuTree) ? (body.menuTree as MenuItemNode[]) : null
    if (!user || !menuTree) {
      return NextResponse.json(
        { error: 'Fields user and menuTree array are required' },
        { status: 400 }
      )
    }

    const next = await updateJsonAtomically<StoredPermissionsDoc>(
      targetPath,
      DEFAULT_DOC,
      (current) => ({
        users: {
          ...(current?.users || {}),
          [user]: menuTree,
        },
        updatedAt: now,
        updatedBy: body?.updatedBy ? String(body.updatedBy) : user,
      })
    )

    return NextResponse.json({
      success: true,
      user,
      users: next.users,
      updatedAt: next.updatedAt,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save permissions' },
      { status: 500 }
    )
  }
}
