// AUTO-GENERATED FILE BY scripts/auto-version.mjs — DO NOT EDIT MANUALLY
export interface AppVersionHistoryEntry {
  version: string
  build: number
  bumpType: 'initial' | 'patch' | 'minor' | 'major' | 'deploy'
  date: string
  deployId?: string
  summary: string
}

export const APP_VERSION = "3.0.19"
export const APP_BUILD_NUMBER = 20
export const APP_VERSION_UPDATED_AT = "2026-11-29"
export const APP_DEPLOY_ID = "git-commit"
export const APP_VERSION_HISTORY: AppVersionHistoryEntry[] = [
  {
    "version": "3.0.19",
    "build": 20,
    "bumpType": "patch",
    "date": "2026-11-29",
    "deployId": "git-commit",
    "summary": "تحديث تلقائي قبل الرفع إلى GitHub (24 ملف)"
  },
  {
    "version": "3.0.18",
    "build": 19,
    "bumpType": "patch",
    "date": "2026-11-29",
    "deployId": "git-commit",
    "summary": "تحديث تلقائي قبل الرفع إلى GitHub (24 ملف)"
  },
  {
    "version": "3.0.3",
    "build": 4,
    "bumpType": "patch",
    "date": "2026-11-27",
    "deployId": "git-commit",
    "summary": "تحديث تلقائي قبل الرفع إلى GitHub (4 ملف)"
  },
  {
    "version": "3.0.1",
    "build": 2,
    "bumpType": "patch",
    "date": "2026-11-27",
    "deployId": "git-commit",
    "summary": "تحديث تلقائي قبل الرفع إلى GitHub (5 ملف)"
  },
  {
    "version": "3.0.0",
    "build": 1,
    "bumpType": "initial",
    "date": "2026-11-27",
    "deployId": "local",
    "summary": "تهيئة نظام التحديث التلقائي للنسخة"
  }
]
