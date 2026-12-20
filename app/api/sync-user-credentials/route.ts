import { NextResponse } from 'next/server'
import {
  findUserCredentialRecord,
  readUserCredentialsDoc,
  upsertUserCredentialRecord,
  verifyStoredUserLogin,
  type StoredUserCredentialRecord,
} from '@/lib/user-credentials-store'

function sanitizeUserRecord(record: StoredUserCredentialRecord) {
  const { passwordHash, ...rest } = record
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const userParam = searchParams.get('user')?.trim()
    const doc = await readUserCredentialsDoc()

    const sanitizedUsers: Record<string, ReturnType<typeof sanitizeUserRecord>> = {}
    for (const [k, rec] of Object.entries(doc.users || {})) {
      if (rec) {
        sanitizedUsers[k] = sanitizeUserRecord(rec)
      }
    }

    const single = userParam ? await findUserCredentialRecord(userParam) : null

    return NextResponse.json({
      success: true,
      user: single ? sanitizeUserRecord(single) : null,
      users: sanitizedUsers,
      updatedAt: doc.updatedAt ?? null,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to read user credentials'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()

    if (body?.action === 'verify') {
      const username = typeof body?.username === 'string' ? body.username.trim() : ''
      const password = typeof body?.password === 'string' ? body.password : ''
      const check = await verifyStoredUserLogin(username, password)
      return NextResponse.json({
        success: true,
        status: check.status,
        user: check.record ? sanitizeUserRecord(check.record) : null,
        valid:
          check.status === 'verified' ||
          check.status === 'no_password_set' ||
          check.status === 'not_found',
      })
    }

    const username = typeof body?.username === 'string' ? body.username.trim() : ''
    if (!username) {
      return NextResponse.json({ error: 'Username is required' }, { status: 400 })
    }

    const saved = await upsertUserCredentialRecord({
      username,
      previousUsername: typeof body?.previousUsername === 'string' ? body.previousUsername : undefined,
      fullName: typeof body?.fullName === 'string' ? body.fullName : undefined,
      sellerCode: typeof body?.sellerCode === 'string' ? body.sellerCode : undefined,
      role:
        body?.role === 'admin' || body?.role === 'seller' || body?.role === 'operator'
          ? body.role
          : undefined,
      type: typeof body?.type === 'string' ? body.type : undefined,
      roleId: typeof body?.roleId === 'string' ? body.roleId : undefined,
      assignedRoles: Array.isArray(body?.assignedRoles)
        ? (body.assignedRoles as string[]).filter((x) => typeof x === 'string' && x.trim())
        : undefined,
      defaultAgency: typeof body?.defaultAgency === 'string' ? body.defaultAgency : undefined,
      authorizedAgencies:
        body?.authorizedAgencies && typeof body.authorizedAgencies === 'object'
          ? (body.authorizedAgencies as Record<string, boolean>)
          : undefined,
      phone: typeof body?.phone === 'string' || body?.phone === null ? body.phone : undefined,
      rfid: typeof body?.rfid === 'string' || body?.rfid === null ? body.rfid : undefined,
      active: typeof body?.active === 'boolean' ? body.active : undefined,
      password: typeof body?.password === 'string' ? body.password : undefined,
      updatedBy: typeof body?.updatedBy === 'string' ? body.updatedBy : undefined,
    })

    return NextResponse.json({
      success: true,
      user: sanitizeUserRecord(saved),
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save user credentials'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
