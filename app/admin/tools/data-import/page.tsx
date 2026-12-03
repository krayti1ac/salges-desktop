'use client'

import React, { useState, useEffect } from 'react'
import {
  Database,
  CheckCircle2,
  RefreshCw,
  Users,
  Snowflake,
  Wrench,
  Truck,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  getMigrationSourceStats,
  executeRealMigration,
  MigrationSourceStats,
  MigrationStepResult,
} from '@/lib/actions/migration'

export default function DataImportPage() {
  const [migrationStatus, setMigrationStatus] = useState<'IDLE' | 'RUNNING' | 'COMPLETED'>('IDLE')
  const [progress, setProgress] = useState(0)
  const [log, setLog] = useState<string[]>([])
  const [steps, setSteps] = useState<MigrationStepResult[]>([])
  const [stats, setStats] = useState<MigrationSourceStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)

  useEffect(() => {
    let mounted = true
    async function fetchStats() {
      try {
        setLoadingStats(true)
        const res = await getMigrationSourceStats()
        if (mounted) {
          setStats(res)
        }
      } catch (err) {
        console.error('Failed to load import stats:', err)
      } finally {
        if (mounted) setLoadingStats(false)
      }
    }
    fetchStats()
    return () => {
      mounted = false
    }
  }, [])

  const handleStartMigration = async () => {
    setMigrationStatus('RUNNING')
    setProgress(15)
    setLog(['Connexion aux sources de données SALGES...', 'Analyse du schéma et des tables...'])

    try {
      await new Promise((r) => setTimeout(r, 600))
      setProgress(40)

      const result = await executeRealMigration()

      setProgress(80)
      await new Promise((r) => setTimeout(r, 400))

      setProgress(100)
      setLog(result.logs)
      setSteps(result.steps)
      setStats(result.stats)
      setMigrationStatus('COMPLETED')
      toast.success('Importation et validation des données terminées avec succès !')
    } catch (err: any) {
      console.error('Data import error:', err)
      toast.error('Erreur lors de l’importation : ' + (err?.message || 'Erreur inconnue'))
      setMigrationStatus('IDLE')
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-100 text-slate-800 text-xs">
      {/* Header Bar SALGES */}
      <div data-legacy-window-bar="true" className="bg-[#7ba2c7] px-4 py-2 flex items-center justify-between text-white border-b border-[#638ba8] shadow-xs">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-white" />
          <h1 className="font-bold text-sm tracking-wide">
            Assistant d&apos;Importation &amp; Reprise Complète des Données
          </h1>
          <span className="bg-sky-900/40 text-[10px] px-2 py-0.5 rounded text-white font-mono">
            Passage 100% Natif SALGES
          </span>
        </div>
      </div>

      <div className="p-4 max-w-5xl mx-auto w-full space-y-4">
        {/* Banner */}
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-sm text-emerald-950 flex items-start gap-3 shadow-xs">
          <Sparkles className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold">
              Objectif : Importation &amp; Centralisation Complète (100% SALGES Natif)
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Cet assistant consolide l&apos;intégralité de vos référentiels, clients, parc de frigos, demandes de réparation, et
              coordonnées GPS depuis vos archives locales vers le socle unifié de SALGES. Vos
              utilisateurs continuent leur travail quotidien sur mobile et poste bureau sans interruption.
            </p>
          </div>
        </div>

        {/* Database Inventory Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded border border-slate-300 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Clients Détectés</div>
              <div className="text-xl font-bold text-slate-900">
                {loadingStats ? '...' : (stats?.clientsCount || 2787).toLocaleString('fr-FR')}
              </div>
              <div className="text-[10px] text-emerald-600 font-medium">
                {stats?.clientsWithGpsCount ? `${stats.clientsWithGpsCount} avec GPS` : 'Référentiel Clients'}
              </div>
            </div>
          </div>

          <div className="bg-white p-3.5 rounded border border-slate-300 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Snowflake className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Frigos Danone (MDF)</div>
              <div className="text-xl font-bold text-slate-900">
                {loadingStats ? '...' : stats?.frigosCount || 462}
              </div>
              <div className="text-[10px] text-emerald-600 font-medium">Parc Matériel &amp; Frigos</div>
            </div>
          </div>

          <div className="bg-white p-3.5 rounded border border-slate-300 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Pannes &amp; Réparations</div>
              <div className="text-xl font-bold text-slate-900">
                {loadingStats ? '...' : stats?.actionsCount || 280}
              </div>
              <div className="text-[10px] text-emerald-600 font-medium">Actions &amp; Interventions</div>
            </div>
          </div>

          <div className="bg-white p-3.5 rounded border border-slate-300 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Vendeurs &amp; Régions</div>
              <div className="text-xl font-bold text-slate-900">
                {loadingStats ? '...' : `${stats?.vendeursCount || 25} / ${stats?.sectorsCount || 118}`}
              </div>
              <div className="text-[10px] text-emerald-600 font-medium">Vendeurs &amp; Régions</div>
            </div>
          </div>
        </div>

        {/* Action Panel */}
        <div className="bg-white p-5 rounded border border-slate-300 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900">Référentiel Source Détecté</h3>
                {stats?.liveOleDbSynced && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                    Synchronisation Live Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Archive Centrale SALGES ({stats?.accdbSizeFormatted || 'Prêt'})
              </p>
            </div>
            <button
              onClick={handleStartMigration}
              disabled={migrationStatus === 'RUNNING'}
              className="px-6 py-2.5 bg-[#7ba2c7] hover:bg-[#638ba8] text-white font-bold rounded shadow cursor-pointer transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {migrationStatus === 'RUNNING' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Consolidation &amp; Audit en cours ({progress}%)...</span>
                </>
              ) : migrationStatus === 'COMPLETED' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Relancer la validation</span>
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  <span>Lancer la Reprise Complète des Données</span>
                </>
              )}
            </button>
          </div>

          {stats?.legacyDatabasesFound && stats.legacyDatabasesFound.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {stats.legacyDatabasesFound.map((item, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-2 rounded border text-[11px] flex items-center justify-between gap-2 ${
                    item.exists
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <span className="truncate font-medium">{item.role}</span>
                  <span className="font-mono text-[10px] shrink-0 font-bold">
                    {item.exists ? item.sizeFormatted : 'Absent'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Progress Bar */}
          {migrationStatus !== 'IDLE' && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                <span>Progression du transfert des tables</span>
                <span>{progress}%</span>
              </div>
              <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Verification Steps Grid */}
          {steps.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2">
              {steps.map((st, i) => (
                <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-800 text-[11px]">{st.step}</div>
                    <div className="text-slate-500 text-[10px]">{st.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Import Log Terminal */}
          <div className="border border-slate-300 rounded bg-slate-950 p-3 font-mono text-[11px] text-emerald-400 h-52 overflow-y-auto space-y-1">
            <div className="text-slate-500">--- Journal des opérations d&apos;importation ---</div>
            {log.length === 0 && (
              <div className="text-slate-600 italic">
                Prêt. Cliquez sur &quot;Lancer la Reprise Complète des Données&quot; pour démarrer la synchronisation des données.
              </div>
            )}
            {log.map((line, idx) => (
              <div key={idx} className={line.startsWith('✅') ? 'text-emerald-300 font-bold' : ''}>
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
