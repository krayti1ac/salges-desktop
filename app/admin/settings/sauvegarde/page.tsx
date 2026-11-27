'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Database,
  ArrowLeft,
  Download,
  RotateCcw,
  RefreshCw,
  Archive,
  ShieldCheck,
  Loader2,
  Trash2,
  HardDrive,
  Clock,
  Sparkles,
} from 'lucide-react'
import {
  listSystemBackups,
  createSystemBackup,
  restoreSystemBackup,
  BackupItem,
} from '@/lib/actions/backup'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function ParametresSauvegardePage() {
  const { isAr } = useLanguage()
  const [backups, setBackups] = useState<BackupItem[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)

  const fetchBackups = async () => {
    try {
      setLoading(true)
      const list = await listSystemBackups()
      setBackups(list)
    } catch {
      toast.error('Erreur chargement des sauvegardes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBackups()
  }, [])

  const handleCreate = async () => {
    try {
      setCreating(true)
      const res = await createSystemBackup()
      if (res.success && res.backup) {
        toast.success(`Sauvegarde créée avec succès (${res.backup.totalSizeFormatted})`)
        fetchBackups()
      } else {
        toast.error(res.error || 'Erreur lors de la sauvegarde')
      }
    } catch {
      toast.error('Erreur lors de la création de la sauvegarde')
    } finally {
      setCreating(false)
    }
  }

  const handleRestore = async (bId: string) => {
    if (
      !(await salgesConfirm(
        `Attention ! Voulez-vous vraiment restaurer la sauvegarde ${bId} ? Vos fichiers actuels seront écrasés.`,
        { variant: 'danger' }
      ))
    ) {
      return
    }
    try {
      const res = await restoreSystemBackup(bId)
      if (res.success) {
        toast.success(`Restauration terminée (${res.restoredCount} fichiers restaurés)`)
        fetchBackups()
      } else {
        toast.error(res.error || 'Erreur lors de la restauration')
      }
    } catch {
      toast.error('Erreur lors de la restauration')
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-800">
              <Database className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href="/admin/settings"
                  className="text-xs text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 flex items-center gap-1 font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Hub Paramètres
                </Link>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                  Sécurité Système
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-3">
                <span>{isAr ? 'النسخ الاحتياطي واسترجاع البيانات' : 'Sauvegarde & Restauration Système'}</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                Archivage complet des bases de données locales, clients, stocks, agences et configurations système avec restauration instantanée.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={fetchBackups}
              disabled={loading}
              className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              {creating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
              <span>{creating ? 'Création de l archive...' : 'Créer une sauvegarde maintenant'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Backups List */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-purple-500" />
            Archives et Points de Restauration Disponibles
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            {backups.length} sauvegarde(s)
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {backups.map((b) => (
            <div
              key={b.id}
              className="p-4 hover:bg-slate-50/80 dark:hover:bg-slate-750 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Archive className="w-4 h-4 text-purple-500" />
                  <span>{b.id}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {new Date((b as any).date || (b as any).createdAt || (b as any).timestamp || Date.now()).toLocaleString()}
                  </span>
                  <span>•</span>
                  <span>Taille : <strong className="text-slate-700 dark:text-slate-300">{b.totalSizeFormatted}</strong></span>
                  <span>•</span>
                  <span>Fichiers : {(b as any).fileCount ?? (b as any).filesCount ?? 0}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRestore(b.id)}
                  className="px-3 py-1.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-semibold hover:bg-purple-100 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurer</span>
                </button>
              </div>
            </div>
          ))}

          {backups.length === 0 && !loading && (
            <div className="p-8 text-center text-slate-500 text-xs space-y-2">
              <Archive className="w-8 h-8 text-slate-400 mx-auto" />
              <p>Aucune archive système trouvée.</p>
              <button
                onClick={handleCreate}
                className="text-xs text-purple-600 hover:underline font-semibold"
              >
                Créer votre première sauvegarde maintenant
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

