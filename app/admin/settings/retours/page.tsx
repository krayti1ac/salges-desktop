'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Save,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Percent,
  CalendarRange,
  Truck,
  Ban,
  Unlock,
  Lock,
  Plus,
  Trash2,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react'
import {
  DEFAULT_EXCLUDED_CATEGORIES,
  DEFAULT_EXCLUDED_KEYWORDS,
  DEFAULT_RETURN_POLICY,
  checkArticleExclusion,
  isGlobalOverrideActive,
  normalizeReturnPolicy,
  type ReturnPolicyConfig,
} from '@/lib/return-policy'
import { useLiveAgencies, useLiveArticles } from '@/lib/use-live-master-data'
import { getAllSystemAgencies, getStaticSystemAgencies, getCurrentUsername } from '@/lib/user-agencies'
import { useLanguage } from '@/lib/context/LanguageContext'

interface SimpleClientOption {
  code: string
  name: string
}

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function ParametresRetoursPage() {
  const { isAr } = useLanguage()
  const { articles: liveArticles } = useLiveArticles()
  const liveAgencies = useLiveAgencies()

  const [policy, setPolicy] = useState<ReturnPolicyConfig>(DEFAULT_RETURN_POLICY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingOverride, setSavingOverride] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)

  // Live master data for pickers
  const [clientsList, setClientsList] = useState<SimpleClientOption[]>([])
  const [staticAgencies, setStaticAgencies] = useState<string[]>(() => getStaticSystemAgencies())

  // Add per-client override form
  const [clientSearch, setClientSearch] = useState('')
  const [newClientCode, setNewClientCode] = useState('')
  const [newClientName, setNewClientName] = useState('')
  const [newClientRatio, setNewClientRatio] = useState('')
  const [newClientMonthlyCap, setNewClientMonthlyCap] = useState('')

  // Add per-seller daily cap form
  const [newSellerCode, setNewSellerCode] = useState('')
  const [newSellerDailyCap, setNewSellerDailyCap] = useState('')

  // Add excluded keyword / category / product
  const [newKeyword, setNewKeyword] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [productSearch, setProductSearch] = useState('')

  // Global override quick controls
  const [overrideReason, setOverrideReason] = useState('')
  const [overrideExpiryLocal, setOverrideExpiryLocal] = useState('')

  const loadPolicy = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/return-policy', { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        const normalized = normalizeReturnPolicy(json?.policy)
        setPolicy(normalized)
        setOverrideReason(normalized.globalOverride.reason || '')
        setOverrideExpiryLocal(toLocalDateTimeInput(normalized.globalOverride.expiresAt))
        setHasChanges(false)
      }
    } catch {
      toast.error('Impossible de charger la politique des retours')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPolicy()
    setStaticAgencies(getAllSystemAgencies())

    fetch('/api/sync-clients', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const list = Array.isArray(json?.clients)
          ? json.clients
          : Array.isArray(json)
          ? json
          : []
        const mapped: SimpleClientOption[] = list
          .map((c: any) => ({
            code: String(c.code || c.id || '').trim(),
            name: String(c.nom || c.name || '').trim(),
          }))
          .filter((c: SimpleClientOption) => c.code && c.name)
        setClientsList(mapped)
      })
      .catch(() => {})
  }, [])

  const sellerOptions = useMemo(() => {
    const raw = [...liveAgencies.allAgencies, ...staticAgencies]
    const seen = new Set<string>()
    const out: Array<{ code: string; label: string }> = []
    for (const entry of raw) {
      const str = String(entry || '').trim()
      if (!str) continue
      const [codePart, ...rest] = str.split(':')
      const code = codePart.trim()
      if (!code || seen.has(code)) continue
      seen.add(code)
      out.push({
        code,
        label: rest.length > 0 ? `${code} — ${rest.join(':').trim()}` : code,
      })
    }
    return out.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
  }, [liveAgencies.allAgencies, staticAgencies])

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase()
    if (!q) return clientsList.slice(0, 40)
    return clientsList
      .filter(
        (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
      )
      .slice(0, 40)
  }, [clientsList, clientSearch])

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase()
    const base = liveArticles || []
    if (!q) return base.slice(0, 25)
    return base
      .filter(
        (a) =>
          a.ref.toLowerCase().includes(q) ||
          a.designation.toLowerCase().includes(q) ||
          (a.category || '').toLowerCase().includes(q)
      )
      .slice(0, 25)
  }, [liveArticles, productSearch])

  const matchedExcludedArticles = useMemo(() => {
    return (liveArticles || []).filter(
      (a) =>
        checkArticleExclusion(
          { code: a.ref, designation: a.designation, category: a.category },
          policy
        ).excluded
    )
  }, [liveArticles, policy])

  const overrideActive = isGlobalOverrideActive(policy)

  const updatePolicy = (updater: (prev: ReturnPolicyConfig) => ReturnPolicyConfig) => {
    setPolicy((prev) => {
      const next = updater(prev)
      setHasChanges(true)
      return next
    })
  }

  const handleSaveAll = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/return-policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          policy,
          updatedBy: getCurrentUsername() || 'admin',
        }),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Échec de sauvegarde')
      }
      setPolicy(normalizeReturnPolicy(json.policy))
      setHasChanges(false)
      toast.success(
        isAr
          ? 'تم حفظ ومزامنة سياسة المرتجعات مع نسخة الموبايل POS بنجاح'
          : 'Politique des retours enregistrée et synchronisée avec le POS mobile !'
      )
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  const applyQuickDuration = (hours: number | 'eod' | null) => {
    if (hours === null) {
      setOverrideExpiryLocal('')
      return
    }
    const target = new Date()
    if (hours === 'eod') {
      target.setHours(23, 59, 0, 0)
    } else {
      target.setTime(target.getTime() + hours * 60 * 60 * 1000)
    }
    setOverrideExpiryLocal(toLocalDateTimeInput(target.toISOString()))
  }

  const handleToggleGlobalOverride = async (nextEnabled: boolean) => {
    setSavingOverride(true)
    try {
      const expiresAtIso =
        nextEnabled && overrideExpiryLocal
          ? new Date(overrideExpiryLocal).toISOString()
          : null

      const res = await fetch('/api/return-policy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextEnabled,
          expiresAt: expiresAtIso,
          reason:
            overrideReason.trim() ||
            (nextEnabled ? 'Dérogation temporaire autorisée depuis Desktop' : ''),
          activatedBy: getCurrentUsername() || 'admin',
        }),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Échec mise à jour dérogation')
      }
      const saved = normalizeReturnPolicy(json.policy)
      setPolicy(saved)
      setOverrideReason(saved.globalOverride.reason || '')
      setOverrideExpiryLocal(toLocalDateTimeInput(saved.globalOverride.expiresAt))
      toast.success(
        nextEnabled
          ? isAr
            ? 'تم تفعيل الاستثناء العام لجميع البائعين فوراً'
            : 'Dérogation globale ACTIVÉE pour tous les vendeurs (Desktop & Mobile)'
          : isAr
          ? 'تم إيقاف الاستثناء العام — عودة حظر المنتجات المستثناة'
          : 'Dérogation globale DÉSACTIVÉE — exclusions réappliquées'
      )
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la mise à jour de la dérogation')
    } finally {
      setSavingOverride(false)
    }
  }

  const handleAddClientOverride = () => {
    const code = newClientCode.trim()
    if (!code) {
      toast.error('Veuillez saisir ou sélectionner un code client')
      return
    }
    const ratioVal = newClientRatio.trim() === '' ? null : Number(newClientRatio)
    const capVal = newClientMonthlyCap.trim() === '' ? null : Number(newClientMonthlyCap)
    if (ratioVal === null && capVal === null) {
      toast.error('Renseignez au moins un seuil ratio (%) ou un plafond mensuel (DH)')
      return
    }
    updatePolicy((prev) => ({
      ...prev,
      clientOverrides: {
        ...prev.clientOverrides,
        [code]: {
          maxRatioPct: ratioVal,
          monthlyCapDH: capVal,
          clientName: newClientName.trim() || undefined,
        },
      },
    }))
    setNewClientCode('')
    setNewClientName('')
    setNewClientRatio('')
    setNewClientMonthlyCap('')
  }

  const handleRemoveClientOverride = (code: string) => {
    updatePolicy((prev) => {
      const next = { ...prev.clientOverrides }
      delete next[code]
      return { ...prev, clientOverrides: next }
    })
  }

  const handleAddSellerCap = () => {
    const code = newSellerCode.trim()
    const cap = Number(newSellerDailyCap)
    if (!code || !Number.isFinite(cap) || cap < 0) {
      toast.error('Sélectionnez un vendeur et un plafond journalier valide (DH)')
      return
    }
    const found = sellerOptions.find((s) => s.code === code)
    updatePolicy((prev) => ({
      ...prev,
      sellerDailyCaps: {
        ...prev.sellerDailyCaps,
        [code]: {
          dailyCapDH: cap,
          sellerName: found?.label || code,
        },
      },
    }))
    setNewSellerCode('')
    setNewSellerDailyCap('')
  }

  const handleRemoveSellerCap = (code: string) => {
    updatePolicy((prev) => {
      const next = { ...prev.sellerDailyCaps }
      delete next[code]
      return { ...prev, sellerDailyCaps: next }
    })
  }

  const handleAddKeyword = () => {
    const kw = newKeyword.trim()
    if (!kw) return
    updatePolicy((prev) => ({
      ...prev,
      excludedKeywords: Array.from(new Set([...prev.excludedKeywords, kw])),
    }))
    setNewKeyword('')
  }

  const handleAddCategory = () => {
    const cat = newCategory.trim()
    if (!cat) return
    updatePolicy((prev) => ({
      ...prev,
      excludedCategories: Array.from(new Set([...prev.excludedCategories, cat])),
    }))
    setNewCategory('')
  }

  const handleToggleProductCode = (code: string) => {
    const trimmed = code.trim()
    if (!trimmed) return
    updatePolicy((prev) => {
      const exists = prev.excludedProductCodes.includes(trimmed)
      return {
        ...prev,
        excludedProductCodes: exists
          ? prev.excludedProductCodes.filter((c) => c !== trimmed)
          : [...prev.excludedProductCodes, trimmed],
      }
    })
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Chargement de la politique de gestion des retours...
      </div>
    )
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {isAr
                    ? 'سياسة وضوابط إدارة المرتجعات (Desktop & Mobile POS)'
                    : 'Politique & Contrôle des Retours (Desktop & Mobile POS)'}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  <Sparkles className="w-3 h-3" />
                  Sync Live POS
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {isAr
                  ? 'التحكم المركزي في نسبة مرتجعات الزبون، السقف الشهري للزبون، السقف اليومي للبائع، المنتجات المستثناة (الزبدة)، والاستثناء العام المؤقت.'
                  : 'Contrôle centralisé des 5 règles : ratio retour client, cumul mensuel client, plafond journalier vendeur, articles exclus (ex: beurre) et dérogation globale.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {isAr ? 'الإعدادات' : 'Paramètres'}
            </Link>
            <button
              type="button"
              onClick={() => void loadPolicy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {isAr ? 'تحديث' : 'Actualiser'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAll()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer ${
                hasChanges
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              } disabled:opacity-50`}
            >
              <Save className="w-4 h-4" />
              {saving
                ? 'Enregistrement...'
                : hasChanges
                ? isAr
                  ? 'حفظ ومزامنة التعديلات *'
                  : 'Enregistrer & Synchroniser *'
                : isAr
                ? 'حفظ ومزامنة'
                : 'Enregistrer & Synchroniser'}
            </button>
          </div>
        </div>
      </div>

      {/* RULE 5: GLOBAL DEROGATION CARD */}
      <div
        className={`rounded-2xl border-2 p-5 shadow-xs transition ${
          overrideActive
            ? 'border-amber-400 bg-amber-50/80'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl ${
                overrideActive
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {overrideActive ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-900 text-white">
                  Règle 5
                </span>
                <h2 className="text-base font-extrabold text-slate-900">
                  {isAr
                    ? 'الاستثناء العام المؤقت للمنتجات المحظورة (لجميع البائعين)'
                    : 'Dérogation Globale Temporaire (Tous les vendeurs)'}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    overrideActive
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {overrideActive ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Autorise temporairement le retour des articles exclus par défaut (ex : beurre) pour{' '}
                <b>tous les vendeurs</b> sur Desktop et Mobile POS.
              </p>
              {overrideActive && policy.globalOverride.expiresAt && (
                <p className="text-xs font-bold text-amber-800 mt-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Expire le : {new Date(policy.globalOverride.expiresAt).toLocaleString('fr-FR')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {overrideActive ? (
              <button
                type="button"
                disabled={savingOverride}
                onClick={() => void handleToggleGlobalOverride(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                Désactiver la dérogation globale
              </button>
            ) : (
              <button
                type="button"
                disabled={savingOverride}
                onClick={() => void handleToggleGlobalOverride(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Unlock className="w-4 h-4" />
                Activer la dérogation globale
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Durée rapide / Expiration
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {[
                { label: '2h', val: 2 as const },
                { label: 'Fin journée', val: 'eod' as const },
                { label: '24h', val: 24 as const },
                { label: '48h', val: 48 as const },
                { label: 'Illimité', val: null },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => applyQuickDuration(opt.val)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="datetime-local"
              value={overrideExpiryLocal}
              onChange={(e) => setOverrideExpiryLocal(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Motif de la dérogation (traçabilité)
            </label>
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Ex : Reprise exceptionnelle lot Beurre Centrale DLC courte..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            {overrideActive && (
              <button
                type="button"
                disabled={savingOverride}
                onClick={() => void handleToggleGlobalOverride(true)}
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-3 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
              >
                <Save className="w-3 h-3" />
                Mettre à jour expiration / motif
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RULES 1, 2, 3 SUMMARY CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* RULE 1 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <Percent className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase text-indigo-600">Règle 1</span>
                <h3 className="text-sm font-extrabold text-slate-900">Ratio Retour Client</h3>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.enforceClientRatio}
                onChange={(e) =>
                  updatePolicy((p) => ({ ...p, enforceClientRatio: e.target.checked }))
                }
                className="h-4 w-4 accent-indigo-600"
              />
              Actif
            </label>
          </div>
          <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2 text-[11px] font-mono text-indigo-900">
            Ratio = Σ Retours / (Σ Ventes + Σ Retours)
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Seuil client par défaut (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={policy.defaultClientMaxRatioPct}
              onChange={(e) =>
                updatePolicy((p) => ({
                  ...p,
                  defaultClientMaxRatioPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
        </div>

        {/* RULE 2 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                <CalendarRange className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase text-sky-600">Règle 2</span>
                <h3 className="text-sm font-extrabold text-slate-900">Cumul Mensuel Client</h3>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.enforceClientMonthlyCap}
                onChange={(e) =>
                  updatePolicy((p) => ({ ...p, enforceClientMonthlyCap: e.target.checked }))
                }
                className="h-4 w-4 accent-sky-600"
              />
              Actif
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            Bloque tout retour faisant dépasser le plafond mensuel cumulé autorisé pour le client.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Plafond mensuel par défaut (DH)
            </label>
            <input
              type="number"
              min="0"
              step="50"
              value={policy.defaultClientMonthlyCapDH}
              onChange={(e) =>
                updatePolicy((p) => ({
                  ...p,
                  defaultClientMonthlyCapDH: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
        </div>

        {/* RULE 3 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase text-emerald-600">Règle 3</span>
                <h3 className="text-sm font-extrabold text-slate-900">Plafond Journalier Vendeur</h3>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.enforceSellerDailyCap}
                onChange={(e) =>
                  updatePolicy((p) => ({ ...p, enforceSellerDailyCap: e.target.checked }))
                }
                className="h-4 w-4 accent-emerald-600"
              />
              Actif
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            Valeur maximale totale des retours autorisés par journée et par vendeur (POS & Desktop).
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Plafond journalier vendeur par défaut (DH)
            </label>
            <input
              type="number"
              min="0"
              step="50"
              value={policy.defaultSellerDailyCapDH}
              onChange={(e) =>
                updatePolicy((p) => ({
                  ...p,
                  defaultSellerDailyCapDH: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
        </div>
      </div>

      {/* PER-CLIENT & PER-SELLER OVERRIDES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Per-Client Thresholds (Rules 1 & 2) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Seuils & Plafonds personnalisés par Client (Règles 1 & 2)
            </h3>
            <p className="text-[11px] text-slate-500">
              Définissez un seuil de ratio (%) ou un plafond mensuel (DH) spécifique à un client.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="sm:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Rechercher un client par nom ou code..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            <select
              value={newClientCode}
              onChange={(e) => {
                const code = e.target.value
                setNewClientCode(code)
                const found = clientsList.find((c) => c.code === code)
                setNewClientName(found?.name || '')
              }}
              className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">-- Choisir un client (ou saisir le code) --</option>
              {filteredClients.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newClientCode}
              onChange={(e) => setNewClientCode(e.target.value)}
              placeholder="Code client"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={newClientRatio}
              onChange={(e) => setNewClientRatio(e.target.value)}
              placeholder={`Seuil ratio % (défaut ${policy.defaultClientMaxRatioPct}%)`}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <input
              type="number"
              min="0"
              step="50"
              value={newClientMonthlyCap}
              onChange={(e) => setNewClientMonthlyCap(e.target.value)}
              placeholder={`Plafond mois DH (défaut ${policy.defaultClientMonthlyCapDH})`}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleAddClientOverride}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter / Modifier
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-56 overflow-auto">
            {Object.keys(policy.clientOverrides).length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-400">
                Aucun seuil client personnalisé — tous les clients utilisent les valeurs par défaut.
              </p>
            ) : (
              Object.entries(policy.clientOverrides).map(([code, lim]) => (
                <div key={code} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900">{code}</span>
                    {lim.clientName && (
                      <span className="text-slate-500 ml-1.5">{lim.clientName}</span>
                    )}
                    <div className="text-[11px] text-slate-600 mt-0.5 flex gap-3 font-mono">
                      <span>
                        Ratio:{' '}
                        <b>
                          {lim.maxRatioPct !== null && lim.maxRatioPct !== undefined
                            ? `${lim.maxRatioPct}%`
                            : `Défaut (${policy.defaultClientMaxRatioPct}%)`}
                        </b>
                      </span>
                      <span>
                        Mois:{' '}
                        <b>
                          {lim.monthlyCapDH !== null && lim.monthlyCapDH !== undefined
                            ? `${lim.monthlyCapDH} DH`
                            : `Défaut (${policy.defaultClientMonthlyCapDH} DH)`}
                        </b>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveClientOverride(code)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Per-Seller Daily Caps (Rule 3) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Plafonds journaliers par Vendeur (Règle 3)
            </h3>
            <p className="text-[11px] text-slate-500">
              Configurez un plafond journalier spécifique (en DH) pour chaque vendeur/tournée.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={newSellerCode}
              onChange={(e) => setNewSellerCode(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">-- Choisir un vendeur --</option>
              {sellerOptions.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newSellerCode}
              onChange={(e) => setNewSellerCode(e.target.value)}
              placeholder="Code vendeur"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <input
              type="number"
              min="0"
              step="50"
              value={newSellerDailyCap}
              onChange={(e) => setNewSellerDailyCap(e.target.value)}
              placeholder={`Plafond/jour DH (défaut ${policy.defaultSellerDailyCapDH})`}
              className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleAddSellerCap}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Appliquer
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-56 overflow-auto">
            {Object.keys(policy.sellerDailyCaps).length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-400">
                Aucun plafond vendeur personnalisé — tous les vendeurs utilisent{' '}
                <b>{policy.defaultSellerDailyCapDH} DH / jour</b>.
              </p>
            ) : (
              Object.entries(policy.sellerDailyCaps).map(([code, lim]) => (
                <div key={code} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900">
                      {lim.sellerName || code}
                    </span>
                    <span className="ml-2 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-mono font-extrabold text-emerald-700">
                      {lim.dailyCapDH} DH / jour
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSellerCap(code)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RULE 4: EXCLUDED ARTICLES */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <Ban className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase text-rose-600">Règle 4</span>
              <h3 className="text-base font-extrabold text-slate-900">
                Articles Exclus par Défaut du Droit de Retour (ex : Beurre)
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updatePolicy((p) => ({
                ...p,
                excludedKeywords: [...DEFAULT_EXCLUDED_KEYWORDS],
                excludedCategories: [...DEFAULT_EXCLUDED_CATEGORIES],
              }))
            }
            className="text-xs font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            Rétablir exclusions par défaut (beurre)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Keywords */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Mots-clés exclus (désignation / famille)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddKeyword())}
                placeholder="Ex : beurre, margarine..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddKeyword}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {policy.excludedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-800"
                >
                  {kw}
                  <button
                    type="button"
                    onClick={() =>
                      updatePolicy((p) => ({
                        ...p,
                        excludedKeywords: p.excludedKeywords.filter((k) => k !== kw),
                      }))
                    }
                    className="hover:text-rose-950 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Familles / Catégories exclues
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCategory())}
                placeholder="Ex : Beurre, UHT..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCategory}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {policy.excludedCategories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-bold text-amber-900"
                >
                  {cat}
                  <button
                    type="button"
                    onClick={() =>
                      updatePolicy((p) => ({
                        ...p,
                        excludedCategories: p.excludedCategories.filter((c) => c !== cat),
                      }))
                    }
                    className="hover:text-amber-950 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Explicit product codes */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Codes articles exclus ({policy.excludedProductCodes.length})
            </label>
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Filtrer catalogue par code ou nom..."
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <div className="border border-slate-200 rounded-xl max-h-40 overflow-auto divide-y divide-slate-100">
              {filteredProducts.map((art) => {
                const isExplicit = policy.excludedProductCodes.includes(art.ref)
                const autoCheck = checkArticleExclusion(
                  { code: art.ref, designation: art.designation, category: art.category },
                  policy
                )
                return (
                  <label
                    key={art.ref}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isExplicit}
                        onChange={() => handleToggleProductCode(art.ref)}
                        className="accent-rose-600"
                      />
                      <span className="font-mono font-bold text-slate-700">{art.ref}</span>
                      <span className="truncate text-slate-600">{art.designation}</span>
                    </div>
                    {autoCheck.excluded && (
                      <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                        Exclu
                      </span>
                    )}
                  </label>
                )
              })}
            </div>
          </div>
        </div>

        {/* Live catalog impact summary */}
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between flex-wrap gap-2 ${
            overrideActive
              ? 'bg-amber-50 border border-amber-200 text-amber-900'
              : 'bg-slate-50 border border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {overrideActive ? (
              <ShieldAlert className="w-4 h-4 text-amber-600" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-rose-600" />
            )}
            <span>
              <b>{matchedExcludedArticles.length}</b> article(s) du catalogue actuellement reconnus comme exclus du retour
              {overrideActive
                ? ' — mais temporairement AUTORISÉS par la dérogation globale active.'
                : '.'}
            </span>
          </div>
          {policy.updatedAt && (
            <span className="text-[11px] text-slate-500 font-mono">
              Dernière sync : {new Date(policy.updatedAt).toLocaleString('fr-FR')}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
