import { NextResponse } from 'next/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import {
  getDefaultSalgesRoles,
  mergeRolesWithDefaults,
  normalizeRoleDefinition,
  type SalgesRoleDefinition,
  type StoredRolesDoc,
} from '@/lib/salges-roles-engine'

const ROLES_FILE = 'shared-roles.json'

const DEFAULT_DOC: StoredRolesDoc = {
  roles: [],
}

export async function GET() {
  try {
    const doc = await readJsonSafely<StoredRolesDoc>(
      getCandidateFilePaths(ROLES_FILE),
      DEFAULT_DOC
    )
    const merged = mergeRolesWithDefaults(doc?.roles)
    return NextResponse.json({
      success: true,
      roles: merged,
      updatedAt: doc?.updatedAt ?? null,
      updatedBy: doc?.updatedBy ?? null,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to read roles'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const targetPath = getSharedFilePath(ROLES_FILE)
    const now = new Date().toISOString()
    const updatedBy = typeof body?.updatedBy === 'string' ? body.updatedBy : 'admin'

    if (body?.action === 'delete') {
      const roleId = typeof body?.roleId === 'string' ? body.roleId.trim() : ''
      if (!roleId) {
        return NextResponse.json({ error: 'roleId is required' }, { status: 400 })
      }
      const systemIds = new Set(getDefaultSalgesRoles().map((r) => r.id))
      if (systemIds.has(roleId)) {
        return NextResponse.json(
          { error: 'Les rôles système de base ne peuvent pas être supprimés (modifiez leurs permissions).' },
          { status: 400 }
        )
      }

      const next = await updateJsonAtomically<StoredRolesDoc>(targetPath, DEFAULT_DOC, (current) => {
        const merged = mergeRolesWithDefaults(current?.roles)
        return {
          roles: merged.filter((r) => r.id !== roleId),
          updatedAt: now,
          updatedBy,
        }
      })

      return NextResponse.json({
        success: true,
        roles: mergeRolesWithDefaults(next.roles),
        updatedAt: next.updatedAt,
      })
    }

    if (body?.action === 'reset_role') {
      const roleId = typeof body?.roleId === 'string' ? body.roleId.trim() : ''
      const defaultRole = getDefaultSalgesRoles().find((r) => r.id === roleId)
      if (!defaultRole) {
        return NextResponse.json({ error: 'Default role not found' }, { status: 404 })
      }

      const next = await updateJsonAtomically<StoredRolesDoc>(targetPath, DEFAULT_DOC, (current) => {
        const merged = mergeRolesWithDefaults(current?.roles)
        return {
          roles: merged.map((r) => (r.id === roleId ? { ...defaultRole, updatedAt: now, updatedBy } : r)),
          updatedAt: now,
          updatedBy,
        }
      })

      return NextResponse.json({
        success: true,
        roles: mergeRolesWithDefaults(next.roles),
        updatedAt: next.updatedAt,
      })
    }

    if (Array.isArray(body?.roles)) {
      const incoming = (body.roles as Array<Partial<SalgesRoleDefinition> & { id: string }>)
        .filter((r) => r && typeof r.id === 'string' && r.id.trim())
        .map((r) => normalizeRoleDefinition({ ...r, updatedAt: r.updatedAt || now }))

      const next = await updateJsonAtomically<StoredRolesDoc>(targetPath, DEFAULT_DOC, () => ({
        roles: mergeRolesWithDefaults(incoming),
        updatedAt: now,
        updatedBy,
      }))

      return NextResponse.json({
        success: true,
        roles: mergeRolesWithDefaults(next.roles),
        updatedAt: next.updatedAt,
      })
    }

    if (body?.role && typeof body.role === 'object' && typeof body.role.id === 'string') {
      const roleId = body.role.id.trim()
      if (!roleId) {
        return NextResponse.json({ error: 'Role id is required' }, { status: 400 })
      }

      const next = await updateJsonAtomically<StoredRolesDoc>(targetPath, DEFAULT_DOC, (current) => {
        const merged = mergeRolesWithDefaults(current?.roles)
        const existing = merged.find((r) => r.id === roleId)
        const normalized = normalizeRoleDefinition(
          {
            ...body.role,
            id: roleId,
            isSystem: existing ? existing.isSystem : false,
            updatedAt: now,
            updatedBy,
          },
          existing
        )
        const existsIdx = merged.findIndex((r) => r.id === roleId)
        const updatedRoles =
          existsIdx >= 0
            ? merged.map((r, idx) => (idx === existsIdx ? normalized : r))
            : [...merged, normalized]

        return {
          roles: updatedRoles,
          updatedAt: now,
          updatedBy,
        }
      })

      return NextResponse.json({
        success: true,
        roles: mergeRolesWithDefaults(next.roles),
        updatedAt: next.updatedAt,
      })
    }

    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save roles'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
