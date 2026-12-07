'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import AgencyQuickNav from '@/components/admin/AgencyQuickNav'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Save,
  RotateCcw,
  Search,
  CheckCircle2,
  Sliders,
  ArrowLeft,
  Info,
  Check,
  X,
  Sparkles,
} from 'lucide-react'
import {
  SystemParamDef,
  ParamCategory,
  getSavedSystemParams,
  saveSystemParams,
  getParamDefsByCategory,
} from '@/lib/system-settings'
import { saveSystemConfig } from '@/lib/actions/admin'
import { useLanguage } from '@/lib/context/LanguageContext'

interface ParamSectionEditorProps {
  category: ParamCategory
  title: string
  titleAr: string
  subtitle: string
  icon: React.ComponentType<{ className?: string }>
  badgeColor?: string
}

export default function ParamSectionEditor({
  category,
  title,
  titleAr,
  subtitle,
  icon: Icon,
  badgeColor = 'indigo',
}: ParamSectionEditorProps) {
  const { isAr } = useLanguage()
  const defs = useMemo(() => getParamDefsByCategory(category), [category])
  const [params, setParams] = useState<Record<string, boolean | string | number>>({})
  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [saving, setSaving] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    const localParams = getSavedSystemParams()
    setParams(localParams)
    fetch('/api/sync-system-settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.params && typeof json.params === 'object' && Object.keys(json.params).length > 0) {
          const merged = { ...localParams, ...json.params }
          setParams(merged)
          saveSystemParams(merged)
        }
      })
      .catch(() => {})
  }, [])

  const handleToggle = (key: string) => {
    setParams((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      setHasChanges(true)
      return next
    })
  }

  const handleStringChange = (key: string, val: string) => {
    setParams((prev) => {
      const next = { ...prev, [key]: val }
      setHasChanges(true)
      return next
    })
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      saveSystemParams(params)

      // Synchronisation API partagée (Desktop <-> POS) + Cloud Supabase
      await fetch('/api/sync-system-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ params }),
      }).catch(() => {})

      const payload = defs.map((d) => ({
        tab_name: category,
        label: d.label,
        is_enabled: Boolean(params[d.key]),
      }))
      await saveSystemConfig(payload)

      setHasChanges(false)
      toast.success(`Paramètres « ${title} » enregistrés et synchronisés !`)
    } catch {
      toast.error('Erreur lors de l enregistrement des paramètres')
    } finally {
      setSaving(false)
    }
  }

  const handleResetDefaults = async () => {
    if (!(await salgesConfirm('Voulez-vous rétablir les valeurs par défaut pour cette section ?', { variant: 'danger' }))) return
    const next = { ...params }
    defs.forEach((d) => {
      next[d.key] = d.defaultValue
    })
    setParams(next)
    setHasChanges(true)
    toast.info('Valeurs par défaut restaurées. Cliquez sur Enregistrer pour valider.')
  }

  const handleToggleAll = (val: boolean) => {
    const next = { ...params }
    filteredDefs.forEach((d) => {
      next[d.key] = val
    })
    setParams(next)
    setHasChanges(true)
    toast.info(val ? 'Toutes les options affichées sont activées' : 'Toutes les options affichées sont désactivées')
  }

  const filteredDefs = useMemo(() => {
    return defs.filter((d) => {
      const val = Boolean(params[d.key])
      if (filterMode === 'enabled' && !val) return false
      if (filterMode === 'disabled' && val) return false

      if (search.trim()) {
        const q = search.toLowerCase()
        const matchLabel = d.label.toLowerCase().includes(q)
        const matchAr = d.labelAr.toLowerCase().includes(q)
        const matchDesc = d.description.toLowerCase().includes(q)
        const matchBadge = d.badge?.toLowerCase().includes(q)
        return matchLabel || matchAr || matchDesc || matchBadge
      }
      return true
    })
  }, [defs, params, filterMode, search])

  const totalEnabled = useMemo(() => {
    return defs.filter((d) => Boolean(params[d.key])).length
  }, [defs, params])

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {category === 'agences' && <AgencyQuickNav active="security" />}
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800`}>
              <Icon className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href="/admin/settings"
                  className="text-xs text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Hub Paramètres
                </Link>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  Paramètres
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-3">
                <span>{isAr ? titleAr : title}</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                {subtitle}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rétablir par défaut</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer ${
                hasChanges
                  ? 'bg-indigo-600 hover:bg-indigo-700 ring-2 ring-indigo-300 animate-pulse'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Enregistrement...' : hasChanges ? 'Enregistrer les modifications *' : 'Enregistré'}</span>
            </button>
          </div>
        </div>

        {/* Counter Pill Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Total options : <strong className="font-bold text-slate-900 dark:text-white">{defs.length}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Activées : <strong className="font-bold">{totalEnabled}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="font-semibold text-slate-400">
              Désactivées : <strong className="font-bold">{defs.length - totalEnabled}</strong>
            </span>
          </div>
          {hasChanges && (
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Modifications non enregistrées
            </span>
          )}
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'البحث عن خيار...' : 'Rechercher une option...'}
            className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
          <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Toutes ({defs.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('enabled')}
              className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                filterMode === 'enabled'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Activées ({totalEnabled})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('disabled')}
              className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                filterMode === 'disabled'
                  ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Désactivées ({defs.length - totalEnabled})
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleToggleAll(true)}
            title="Tout activer"
            className="p-2 text-slate-500 hover:text-emerald-600 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleAll(false)}
            title="Tout désactiver"
            className="p-2 text-slate-500 hover:text-red-600 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Options Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDefs.map((def) => {
          const isString = def.type === 'string'
          const strVal = isString ? String(params[def.key] ?? def.defaultValue ?? '') : ''
          const isEnabled = isString ? Boolean(strVal.trim()) : Boolean(params[def.key])
          return (
            <div
              key={def.key}
              onClick={() => {
                if (!isString) handleToggle(def.key)
              }}
              className={`rounded-xl border p-4.5 transition-all ${isString ? '' : 'cursor-pointer select-none'} flex flex-col justify-between ${
                isEnabled
                  ? 'bg-white dark:bg-slate-800 border-indigo-200 dark:border-indigo-800 shadow-xs hover:border-indigo-400'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:bg-white dark:hover:bg-slate-800 opacity-80 hover:opacity-100'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {isAr ? def.labelAr : def.label}
                      </span>
                      {def.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800">
                          {def.badge}
                        </span>
                      )}
                      {def.ycomKey && (
                        <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
                          [{def.ycomKey}]
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Switch Toggle for boolean options */}
                  {!isString && (
                    <div
                      className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-200 shrink-0 ${
                        isEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                          isEnabled ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  {def.description}
                </p>

                {isString && (
                  <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      dir="ltr"
                      value={strVal}
                      onChange={(e) => handleStringChange(def.key, e.target.value)}
                      placeholder="Ex: 0661234567"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">
                  {isString ? (
                    <>
                      Valeur actuelle : <strong className="font-mono">{strVal || 'Non défini'}</strong>
                    </>
                  ) : (
                    <>
                      Valeur par défaut : <strong>{def.defaultValue ? 'Activé' : 'Désactivé'}</strong>
                    </>
                  )}
                </span>
                <span
                  className={`font-bold flex items-center gap-1 ${
                    isEnabled ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                  }`}
                >
                  {isEnabled ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      {isString ? 'Configuré' : 'Activé'}
                    </>
                  ) : isString ? (
                    'À configurer'
                  ) : (
                    'Désactivé'
                  )}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {filteredDefs.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center text-slate-500 space-y-2">
          <Info className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold">Aucun paramètre ne correspond à votre recherche.</p>
          <button
            onClick={() => {
              setSearch('')
              setFilterMode('all')
            }}
            className="text-xs text-indigo-600 hover:underline font-semibold"
          >
            Réinitialiser les filtres
          </button>
        </div>
      )}
    </div>
  )
}

