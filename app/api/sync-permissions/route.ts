import { NextResponse } from 'next/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import type { MenuItemNode } from '@/lib/menu-permissions-tree'

const PERMISSIONS_FILE = 'shared-permissions.json'

export interface StoredUserExtraSettings {
  posType?: string
  roleId?: string
  assignedRoles?: string[]
  quotaChangeLimit?: string
  transferLimit?: string
  desktopPerms?: Record<string, boolean>
}

export interface StoredPermissionsDoc {
  users: Record<string, MenuItemNode[]>
  mobilePermissions?: Record<string, Record<string, boolean>>
  userSettings?: Record<string, StoredUserExtraSettings>
  updatedAt?: string
  updatedBy?: string
}

const DEFAULT_DOC: StoredPermissionsDoc = {
  users: {},
  mobilePermissions: {},
  userSettings: {},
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
    const mobilePermissions =
      doc?.mobilePermissions && typeof doc.mobilePermissions === 'object' ? doc.mobilePermissions : {}
    const userSettings =
      doc?.userSettings && typeof doc.userSettings === 'object' ? doc.userSettings : {}

    return NextResponse.json({
      success: true,
      users,
      mobilePermissions,
      userSettings,
      menuTree: user ? users[user] ?? null : null,
      mobilePerms: user ? mobilePermissions[user] ?? null : null,
      settings: user ? userSettings[user] ?? null : null,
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

    if (
      (body?.users && typeof body.users === 'object' && !Array.isArray(body.users)) ||
      (body?.mobilePermissions && typeof body.mobilePermissions === 'object') ||
      (body?.userSettings && typeof body.userSettings === 'object')
    ) {
      const next = await updateJsonAtomically<StoredPermissionsDoc>(
        targetPath,
        DEFAULT_DOC,
        (current) => ({
          users: { ...(current?.users || {}), ...(body.users || {}) },
          mobilePermissions: {
            ...(current?.mobilePermissions || {}),
            ...(body.mobilePermissions || {}),
          },
          userSettings: {
            ...(current?.userSettings || {}),
            ...(body.userSettings || {}),
          },
          updatedAt: now,
          updatedBy: body?.updatedBy ? String(body.updatedBy) : current?.updatedBy,
        })
      )
      return NextResponse.json({
        success: true,
        users: next.users,
        mobilePermissions: next.mobilePermissions,
        userSettings: next.userSettings,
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
        mobilePermissions: {
          ...(current?.mobilePermissions || {}),
          ...(body?.mobilePerms && typeof body.mobilePerms === 'object' ? { [user]: body.mobilePerms } : {}),
        },
        userSettings: current?.userSettings || {},
        updatedAt: now,
        updatedBy: body?.updatedBy ? String(body.updatedBy) : user,
      })
    )

    return NextResponse.json({
      success: true,
      user,
      users: next.users,
      mobilePermissions: next.mobilePermissions,
      updatedAt: next.updatedAt,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save permissions' },
      { status: 500 }
    )
  }
}
