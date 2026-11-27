import { NextResponse } from 'next/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'

const SETTINGS_FILE = 'shared-system-settings.json'

export interface SharedSystemSettingsDoc {
  params: Record<string, boolean | string | number>
  updatedAt?: string
  updatedBy?: string
}

const DEFAULT_DOC: SharedSystemSettingsDoc = {
  params: {},
}

function normalizeSettingValue(val: unknown): boolean | string | number {
  if (typeof val === 'boolean' || typeof val === 'number') return val
  if (val === undefined || val === null) return ''
  return String(val)
}

export async function GET() {
  try {
    const doc = await readJsonSafely<SharedSystemSettingsDoc>(
      getCandidateFilePaths(SETTINGS_FILE),
      DEFAULT_DOC
    )
    const params = doc?.params && typeof doc.params === 'object' ? doc.params : {}
    return NextResponse.json({
      success: true,
      params,
      updatedAt: doc?.updatedAt ?? null,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to load system settings' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const targetPath = getSharedFilePath(SETTINGS_FILE)
    const now = new Date().toISOString()

    if (body?.params && typeof body.params === 'object' && !Array.isArray(body.params)) {
      const incoming: Record<string, boolean | string | number> = {}
      for (const [k, v] of Object.entries(body.params)) {
        incoming[String(k)] = normalizeSettingValue(v)
      }
      const next = await updateJsonAtomically<SharedSystemSettingsDoc>(
        targetPath,
        DEFAULT_DOC,
        (current) => ({
          params: { ...(current?.params || {}), ...incoming },
          updatedAt: now,
          updatedBy: body?.updatedBy ? String(body.updatedBy) : current?.updatedBy,
        })
      )
      return NextResponse.json({
        success: true,
        params: next.params,
        updatedAt: next.updatedAt,
      })
    }

    if (typeof body?.key === 'string' && body.key.trim()) {
      const key = body.key.trim()
      const value = normalizeSettingValue(body?.value)
      const next = await updateJsonAtomically<SharedSystemSettingsDoc>(
        targetPath,
        DEFAULT_DOC,
        (current) => ({
          params: { ...(current?.params || {}), [key]: value },
          updatedAt: now,
          updatedBy: body?.updatedBy ? String(body.updatedBy) : current?.updatedBy,
        })
      )
      return NextResponse.json({
        success: true,
        params: next.params,
        updatedAt: next.updatedAt,
      })
    }

    return NextResponse.json(
      { error: 'Expected params object or key/value pair' },
      { status: 400 }
    )
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save system settings' },
      { status: 500 }
    )
  }
}
