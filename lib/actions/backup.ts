'use server'

import fs from 'fs'
import fsPromises from 'fs/promises'
import path from 'path'
import { getSalgesRootDir, SHARED_DATA_FILES, writeJsonAtomically } from '@/lib/shared-paths'
import { APP_VERSION } from '@/lib/app-version'

export interface BackupItem {
  id: string
  folderName: string
  createdAt: string
  totalSizeBytes: number
  totalSizeFormatted: string
  filesCount: number
  files: string[]
}

const SHARED_FILES_TO_BACKUP: readonly string[] = SHARED_DATA_FILES

function getBackupsDirectory(): string {
  const root = getSalgesRootDir()
  const bkpDir = path.join(/*turbopackIgnore: true*/ root, 'backups')
  if (!fs.existsSync(/*turbopackIgnore: true*/ bkpDir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ bkpDir, { recursive: true })
  }
  return bkpDir
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko'
  return (bytes / (1024 * 1024)).toFixed(2) + ' Mo'
}

/**
 * Liste les sauvegardes système disponibles dans le dossier backups/
 */
export async function listSystemBackups(): Promise<BackupItem[]> {
  try {
    const bkpDir = getBackupsDirectory()
    const entries = await fsPromises.readdir(bkpDir, { withFileTypes: true })

    const backups: BackupItem[] = []

    for (const ent of entries) {
      if (ent.isDirectory() && ent.name.startsWith('backup-')) {
        const fullPath = path.join(bkpDir, ent.name)
        try {
          const files = await fsPromises.readdir(fullPath)
          let totalSize = 0

          for (const f of files) {
            const stat = await fsPromises.stat(path.join(fullPath, f))
            totalSize += stat.size
          }

          const statDir = await fsPromises.stat(fullPath)

          backups.push({
            id: ent.name,
            folderName: ent.name,
            createdAt: statDir.mtime.toISOString(),
            totalSizeBytes: totalSize,
            totalSizeFormatted: formatBytes(totalSize),
            filesCount: files.length,
            files,
          })
        } catch {}
      }
    }

    return backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  } catch (err) {
    console.error('Error listing backups:', err)
    return []
  }
}

/**
 * Crée une sauvegarde horodatée complète de toutes les bases partagées JSON.
 */
export async function createSystemBackup(): Promise<{ success: boolean; backup?: BackupItem; error?: string }> {
  try {
    const root = getSalgesRootDir()
    const bkpDir = getBackupsDirectory()

    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const timestampStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
    const backupFolderName = `backup-${timestampStr}`
    const targetDir = path.join(bkpDir, backupFolderName)

    await fsPromises.mkdir(targetDir, { recursive: true })

    const copiedFiles: string[] = []
    let totalSize = 0

    for (const fileName of SHARED_FILES_TO_BACKUP) {
      const srcPath = path.join(/*turbopackIgnore: true*/ root, fileName)
      if (fs.existsSync(/*turbopackIgnore: true*/ srcPath)) {
        const destPath = path.join(/*turbopackIgnore: true*/ targetDir, fileName)
        await fsPromises.copyFile(srcPath, destPath)
        const stat = await fsPromises.stat(destPath)
        totalSize += stat.size
        copiedFiles.push(fileName)
      }
    }

    // Copier aussi les données desktop locales si présentes
    const accessControlSrc = path.join(/*turbopackIgnore: true*/ root, 'SALGES_Desktop', 'lib', 'data', 'access_control_ventes.json')
    if (fs.existsSync(/*turbopackIgnore: true*/ accessControlSrc)) {
      const dest = path.join(targetDir, 'access_control_ventes.json')
      await fsPromises.copyFile(accessControlSrc, dest)
      const stat = await fsPromises.stat(dest)
      totalSize += stat.size
      copiedFiles.push('access_control_ventes.json')
    }

    // Créer le manifeste de la sauvegarde
    const manifest = {
      backupId: backupFolderName,
      createdAt: now.toISOString(),
      filesCount: copiedFiles.length,
      totalBytes: totalSize,
      files: copiedFiles,
      salgesVersion: APP_VERSION,
    }

    await fsPromises.writeFile(
      path.join(targetDir, 'backup-manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf-8'
    )

    const result: BackupItem = {
      id: backupFolderName,
      folderName: backupFolderName,
      createdAt: now.toISOString(),
      totalSizeBytes: totalSize,
      totalSizeFormatted: formatBytes(totalSize),
      filesCount: copiedFiles.length,
      files: copiedFiles,
    }

    return { success: true, backup: result }
  } catch (err: unknown) {
    console.error('Error creating backup:', err)
    return { success: false, error: err instanceof Error ? err.message : 'Erreur inconnue lors de la sauvegarde' }
  }
}

/**
 * Restaure une sauvegarde choisie en écrasant les fichiers partagés avec vérification de sécurité.
 */
export async function restoreSystemBackup(backupId: string): Promise<{ success: boolean; restoredCount?: number; error?: string }> {
  try {
    if (!backupId || !/^backup-[A-Za-z0-9_-]+$/.test(backupId)) {
      return { success: false, error: 'Identifiant de sauvegarde invalide' }
    }

    const root = getSalgesRootDir()
    const bkpDir = path.resolve(getBackupsDirectory())
    const sourceDir = path.resolve(bkpDir, backupId)

    if (!sourceDir.startsWith(bkpDir + path.sep) || !fs.existsSync(/*turbopackIgnore: true*/ sourceDir)) {
      return { success: false, error: 'Dossier de sauvegarde introuvable' }
    }

    // 1. Sauvegarde préventive avant écrasement
    await createSystemBackup()

    // 2. Restauration des fichiers via writeJsonAtomically (pour préserver .bak et rafraîchir le cache)
    const files = await fsPromises.readdir(sourceDir)
    let restored = 0

    for (const file of files) {
      if (file === 'backup-manifest.json') continue

      const src = path.join(/*turbopackIgnore: true*/ sourceDir, file)
      if (SHARED_FILES_TO_BACKUP.includes(file)) {
        const dest = path.join(/*turbopackIgnore: true*/ root, file)
        const raw = await fsPromises.readFile(src, 'utf-8')
        await writeJsonAtomically(dest, JSON.parse(raw))
        restored++
      } else if (file === 'access_control_ventes.json') {
        const dest = path.join(/*turbopackIgnore: true*/ root, 'SALGES_Desktop', 'lib', 'data', file)
        if (fs.existsSync(/*turbopackIgnore: true*/ path.dirname(dest))) {
          const raw = await fsPromises.readFile(src, 'utf-8')
          await writeJsonAtomically(dest, JSON.parse(raw))
          restored++
        }
      }
    }

    return { success: true, restoredCount: restored }
  } catch (err: unknown) {
    console.error('Error restoring backup:', err)
    return { success: false, error: err instanceof Error ? err.message : 'Erreur lors de la restauration' }
  }
}

