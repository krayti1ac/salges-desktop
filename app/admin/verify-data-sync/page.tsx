'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  TrendingDown,
  TrendingUp,
  WifiOff,
  XCircle,
} from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'

interface VerifyApiResponse {
  success: boolean
  verifiedAt: string
  result: {
    files: Array<{
      filename: string
      readable: boolean
      recordCount: number
      error?: string
    }>
    clientBalances: Array<{
      clientId: string
      clientName: string
      desktopBalance: number
      posBalance: number
      diff: number
      status: 'ok' | 'mismatch'
    }>
    stockLevels: Array<{
      productId: string
      productCode: string
      productName: string
      desktopStock: number
      posTruckStock: number
      diff: number
      status: 'ok' | 'mismatch'
    }>
    syncStatus: Array<{
      sellerCode: string
      sellerName: string
      pendingSales: number
      failedSales: number
      lastSyncAt: string | null
      lastHeartbeatAt: string | null
      isOnline: boolean
      status: 'healthy' | 'warning' | 'critical' | 'stale'
    }>
    summary: {
      totalFiles: number
      readableFiles: number
      unreadableFiles: number
      totalClientMismatches: number
      totalStockMismatches: number
      totalPendingSales: number
      totalFailedSales: number
      staleDevices: number
      overallStatus: 'healthy' | 'warning' | 'critical'
    }
  }
  error?: string
}

type Lang = 'fr' | 'ar'

function formatRelativeMinutes(minutes: number, lang: Lang): string {
  if (minutes < 1) return lang === 'ar' ? 'الآن' : 'À l’instant'
  if (minutes < 60) return lang === 'ar' ? `منذ ${minutes} د` : `Il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remMin = minutes % 60
  if (hours < 24) {
    return lang === 'ar'
      ? `منذ ${hours} س${remMin > 0 ? ` و${remMin} د` : ''}`
      : `Il y a ${hours}h${remMin > 0 ? ` ${remMin}m` : ''}`
  }
  const days = Math.floor(hours / 24)
  return lang === 'ar' ? `منذ ${days} يوم` : `Il y a ${days} j`
}

function formatNumber(n: number): string {
  return n.toLocaleString('fr-FR')
}

function minutesSinceHeartbeat(lastHeartbeatAt: string | null): number {
  if (!lastHeartbeatAt) return 999999
  const hbMs = Date.parse(lastHeartbeatAt)
  if (!Number.isFinite(hbMs)) return 999999
  return Math.floor((Date.now() - hbMs) / 60000)
}

export default function VerifyDataSyncPage() {
  const { language } = useLanguage()
  const lang: Lang = language === 'ar' ? 'ar' : 'fr'

  const [data, setData] = useState<VerifyApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const t = (key: { fr: string; ar: string }) => (lang === 'ar' ? key.ar : key.fr)

  const fetchVerify = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const res = await fetch('/api/verify-data-sync', { cache: 'no-store' })
      const json = (await res.json()) as VerifyApiResponse
      if (!res.ok || !json.success) {
        setError(json.error || (lang === 'ar' ? 'تعذّر التحقق من مزامنة البيانات' : 'Échec de la vérification de la synchronisation'))
      } else {
        setData(json)
        setError(null)
      }
    } catch {
      setError(lang === 'ar' ? 'خطأ في الاتصال بالخادم' : 'Erreur de connexion au serveur')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [lang])

  useEffect(() => {
    void fetchVerify(false)
  }, [fetchVerify])

  const summary = data?.result.summary || {
    totalFiles: 0,
    readableFiles: 0,
    unreadableFiles: 0,
    totalClientMismatches: 0,
    totalStockMismatches: 0,
    totalPendingSales: 0,
    totalFailedSales: 0,
    staleDevices: 0,
    overallStatus: 'healthy',
  }

  const statusColor = (status: string) => {
    switch (status) {
      case 'critical': return 'border-rose-500 bg-rose-50 text-rose-700'
      case 'warning': return 'border-amber-500 bg-amber-50 text-amber-800'
      case 'healthy': return 'border-emerald-500 bg-emerald-50 text-emerald-700'
      default: return 'border-slate-500 bg-slate-50 text-slate-700'
    }
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case 'critical': return <XCircle className="w-4 h-4" />
      case 'warning': return <AlertTriangle className="w-4 h-4" />
      case 'healthy': return <CheckCircle2 className="w-4 h-4" />
      default: return <Clock className="w-4 h-4" />
    }
  }

  const overallStatusLabel = (status: string) => {
    const labels: Record<string, { fr: string; ar: string }> = {
      healthy: { fr: 'Sain', ar: 'سليم' },
      warning: { fr: 'Attention', ar: 'تحذير' },
      critical: { fr: 'Critique', ar: 'حرج' },
    }
    return labels[status]?.[lang] || labels.healthy[lang]
  }

  return (
    <div className="space-y-4 p-2 sm:p-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">
            {t({ fr: 'Vérification de Cohérence Desktop ↔ POS', ar: 'تحقق من تزامن البيانات بين سطح المكتب والجوال' })}
          </h1>
          <p className="text-sm text-slate-500">
            {t({ fr: 'Contrôle des fichiers partagés, soldes clients, stocks et statut de synchronisation par vendeur', ar: 'مراقبة الملفات المشتركة، أرصدة العملاء، المخزونات وحالة المزامنة لكل بائع' })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchVerify(true)}
          disabled={refreshing}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition disabled:opacity-50 ${
            refreshing
              ? 'bg-sky-200 text-sky-900 animate-pulse'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{t({ fr: 'Actualiser', ar: 'تحديث' })}</span>
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 shadow-xs">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        </div>
      )}

      {/* Overall Status Card */}
      <div className={`rounded-xl border p-4 shadow-xs flex items-center gap-4 ${statusColor(summary.overallStatus)}`}>
        <div className="flex items-center gap-2">
          {statusIcon(summary.overallStatus)}
          <span className="font-black text-lg">{overallStatusLabel(summary.overallStatus)}</span>
        </div>
        <div className="flex flex-col gap-1 ml-auto text-right">
          <div className="text-sm font-bold text-slate-800">
            {summary.totalFiles} {t({ fr: 'fichiers partagés', ar: 'ملف مشترك' })}
          </div>
          <div className="text-xs text-slate-500">
            {summary.readableFiles} {t({ fr: 'lisibles', ar: 'قابلة للقراءة' })} •
            {summary.unreadableFiles} {t({ fr: 'illisibles', ar: 'غير قابلة للقراءة' })}
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Fichiers illisibles', ar: 'ملفات غير قابلة للقراءة' })}</span>
            <WifiOff className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-slate-800">{summary.unreadableFiles}</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Écarts soldes clients', ar: 'فرق أرصدة العملاء' })}</span>
            <TrendingDown className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-700">{summary.totalClientMismatches}</div>
        </div>

        <div className="rounded-xl border border-teal-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Écarts stock truck', ar: 'فرق مخزون الشاحنة' })}</span>
            <TrendingUp className="w-4 h-4 text-teal-500" />
          </div>
          <div className="text-2xl font-black text-teal-700">{summary.totalStockMismatches}</div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Ventes en attente', ar: 'المبيعات المعلّقة' })}</span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-700">{summary.totalPendingSales}</div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Ventes en échec', ar: 'المبيعات الفاشلة' })}</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-700">{summary.totalFailedSales}</div>
        </div>

        <div className="rounded-xl border border-orange-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t({ fr: 'Appareils inactifs >4h', ar: 'أجهزة غير نشطة أكثر من 4 ساعات' })}</span>
            <Smartphone className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-black text-orange-700">{summary.staleDevices}</div>
        </div>
      </div>

      {/* Sections: Files, Clients, Stock, Sync */}
      <div className="space-y-4">
        {/* File Status */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">{t({ fr: 'État des fichiers partagés', ar: 'حالة الملفات المشتركة' })}</h2>
            <span className="text-xs font-semibold text-slate-500">
              {summary.readableFiles} / {summary.totalFiles} {t({ fr: 'OK', ar: 'سليم' })}
            </span>
          </div>
          <div className="divide-y divide-slate-50">
            {data?.result.files.map((f) => (
              <div key={f.filename} className="px-4 py-3 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{f.filename}</p>
                  <p className="text-xs text-slate-500">{f.recordCount} {t({ fr: 'enregistrements', ar: 'سجل' })}</p>
                </div>
                <div className="flex items-center gap-2">
                  {f.readable ? (
                    <span className={`inline-flex items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700`}>
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      {t({ fr: 'Lisible', ar: 'قابلة للقراءة' })}
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1 rounded-full border border-rose-100 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700`}>
                      <XCircle className="w-2.5 h-2.5" />
                      {t({ fr: 'Illisible', ar: 'غير قابلة للقراءة' })}
                    </span>
                  )}
                  {f.error && (
                    <span className="text-[10px] text-rose-500 font-medium" title={f.error}>
                      ⚠️
                    </span>
                  )}
                </div>
              </div>
            ))}
            {data?.result.files.length === 0 && (
              <div className="px-4 py-3 text-center text-slate-400 text-sm">
                {t({ fr: 'Aucun fichier à afficher', ar: 'لا توجد ملفات للعرض' })}
              </div>
            )}
          </div>
        </section>

        {/* Client Balance Mismatches */}
        {data?.result.clientBalances && data.result.clientBalances.length > 0 && (
          <section className="rounded-xl border border-rose-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-rose-100 px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-rose-800">
                {t({ fr: 'Écarts de solde client', ar: 'فرق أرصدة العملاء' })}
              </h2>
              <span className="text-xs font-semibold text-rose-600">
                {data.result.clientBalances.length} {t({ fr: 'écart(s)', ar: 'فرق' })}
              </span>
            </div>
            <div className="divide-y divide-slate-50">
              {data.result.clientBalances.map((c) => (
                <div key={c.clientId} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800">{c.clientName}</p>
                    <p className="text-xs text-slate-500">ID: {c.clientId}</p>
                  </div>
                  <div className="text-right flex flex-col gap-1">
                    <div className="text-sm font-mono font-bold text-slate-800">
                      {formatNumber(c.desktopBalance)}
                    </div>
                    <div className="text-sm font-mono text-slate-500">
                      {formatNumber(c.posBalance)}
                    </div>
                    <div className="text-xs font-bold text-rose-600">
                      {c.diff > 0 ? '+' : ''}{formatNumber(c.diff)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Stock Mismatches */}
        {data?.result.stockLevels && data.result.stockLevels.length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-amber-100 px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-amber-800">
                {t({ fr: 'Écarts de stock truck', ar: 'فرق مخزون الشاحنة' })}
              </h2>
              <span className="text-xs font-semibold text-amber-600">
                {data.result.stockLevels.length} {t({ fr: 'écart(s)', ar: 'فرق' })}
              </span>
            </div>
            <div className="divide-y divide-slate-50">
              {data.result.stockLevels.map((s) => (
                <div key={s.productId} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800">{s.productName}</p>
                    <p className="text-xs text-slate-500">{s.productCode}</p>
                  </div>
                  <div className="text-right flex flex-col gap-1">
                    <div className="text-sm font-mono font-bold text-slate-800">
                      {formatNumber(s.desktopStock)}
                    </div>
                    <div className="text-sm font-mono text-slate-500">
                      {formatNumber(s.posTruckStock)}
                    </div>
                    <div className="text-xs font-bold text-amber-600">
                      {s.diff > 0 ? '+' : ''}{formatNumber(s.diff)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Sync Status by Seller */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">
              {t({ fr: 'État de synchronisation par vendeur', ar: 'حالة المزامنة لكل بائع' })}
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              {data?.result.syncStatus.length || 0} {t({ fr: 'vendeur(s)', ar: 'بائع(بن)e' })}
            </span>
          </div>
          <div className="divide-y divide-slate-50">
            {data?.result.syncStatus.map((s) => (
              <div key={s.sellerCode} className="px-4 py-3 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">{s.sellerName}</p>
                  <p className="text-xs text-slate-500">
                    Code: {s.sellerCode} •
                    {t({ fr: s.isOnline ? 'En ligne' : 'Hors ligne', ar: s.isOnline ? 'متصل' : 'غير متصل' })}
                  </p>
                </div>
                <div className="text-right flex flex-col gap-1">
                  <div className="text-sm font-mono font-bold text-slate-800">
                    {t({ fr: 'En attente', ar: 'معلّق' })}: {s.pendingSales}
                  </div>
                  <div className="text-sm font-mono text-slate-500">
                    {t({ fr: 'En échec', ar: 'فاشلة' })}: {s.failedSales}
                  </div>
                  <div className={`text-xs font-bold py-0.5 px-2 rounded ${statusColor(s.status)}`}>
                    {t({
                      fr: s.status === 'healthy' ? 'Sain' : s.status === 'warning' ? 'Attention' : s.status === 'critical' ? 'Critique' : 'Inactif',
                      ar: s.status === 'healthy' ? 'سليم' : s.status === 'warning' ? 'تحذير' : s.status === 'critical' ? 'حرج' : 'غير نشط',
                    })}
                    {s.lastHeartbeatAt && ` · ${new Date(s.lastHeartbeatAt).toLocaleDateString(lang === 'ar' ? 'ar-MA' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
                  </div>
                </div>
              </div>
            ))}
            {data?.result.syncStatus.length === 0 && (
              <div className="px-4 py-3 text-center text-slate-400 text-sm">
                {t({ fr: 'Aucune donnée de synchronisation disponible', ar: 'لا توجد بيانات مزامنة متاحة' })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Footer */}
      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-500">
        <p className="mb-1">
          {t({
            fr: 'Dernière vérification : ',
            ar: 'آخر عملية تحقق : ',
          })}{data ? new Date(data.verifiedAt).toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR') : '—'}
        </p>
        <p>
          {t({
            fr: 'Cette page vérifie la cohérence des fichiers JSON partagés entre SALGES Desktop et SALGES POS (Mobile).',
            ar: 'هذه الصفحة تتحقق من اتساق ملفات JSON المشتركة بين سطح مكتب SALGES وتطبيق الجوال SALGES POS.',
          })}
        </p>
      </div>
    </div>
  )
}
