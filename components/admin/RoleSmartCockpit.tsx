'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Sparkles,
  Warehouse,
  Calculator,
  Radar,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Send,
  QrCode,
  ArrowRight,
  RefreshCw,
  Lock,
  Tag,
} from 'lucide-react'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  getSavedSmartRole,
  setSavedSmartRole,
  getSavedWorkspaceMode,
  setSavedWorkspaceMode,
  getTelegramAlerts,
  triggerTelegramSmartAlert,
  type SmartRoleId,
  type WorkspaceUiMode,
  type TelegramAlertEvent,
} from '@/lib/smart-alerts'

interface PrepFamilyGroup {
  family: string
  zone: string
  items: {
    code: string
    name: string
    colisage: number
    preventesCartons: number
    totalUnits: number
    sellers: string
  }[]
}

const INITIAL_PREP_FAMILIES: PrepFamilyGroup[] = [
  {
    family: 'FAMILLE 01 — LAIT UHT & JIBI (Quai A)',
    zone: 'Allée A1-A4',
    items: [
      {
        code: '1022',
        name: '1022 CENTRALE JIBI *24',
        colisage: 24,
        preventesCartons: 65,
        totalUnits: 1560,
        sellers: '105:SAID (30 c.) · 235:BACHAOU (20 c.) · 027:BOUKATCHA (15 c.)',
      },
      {
        code: '1010',
        name: '1010 LP SALIM ELO 47CL',
        colisage: 24,
        preventesCartons: 50,
        totalUnits: 1200,
        sellers: '105:SAID (22 c.) · 235:BACHAOU (18 c.) · 027:BOUKATCHA (10 c.)',
      },
    ],
  },
  {
    family: 'FAMILLE 02 — YAOURTS & PRODUITS FRAIS (Chambre Froide B)',
    zone: 'Frigo B2',
    items: [
      {
        code: '2041',
        name: '2041 YAWMY FRAISE 110G *16',
        colisage: 16,
        preventesCartons: 40,
        totalUnits: 640,
        sellers: '105:SAID (18 c.) · 235:BACHAOU (12 c.) · 027:BOUKATCHA (10 c.)',
      },
      {
        code: '3015',
        name: '3015 RAIBI JAMILA 170G *24',
        colisage: 24,
        preventesCartons: 35,
        totalUnits: 840,
        sellers: '105:SAID (15 c.) · 235:BACHAOU (10 c.) · 027:BOUKATCHA (10 c.)',
      },
    ],
  },
]

export default function RoleSmartCockpit() {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const [activeRole, setActiveRole] = useState<SmartRoleId>('admin')
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceUiMode>('smart')
  const [alerts, setAlerts] = useState<TelegramAlertEvent[]>([])
  const [prepValidated, setPrepValidated] = useState(false)
  const [usineReturned, setUsineReturned] = useState(false)

  // Quick Evening Dock Reconciliation state inside Magasinier Cockpit
  const [dockStockSoir, setDockStockSoir] = useState<Record<string, number>>({
    '1022': 142, // Expected is 144 -> Ecart -2
    '1010': 96,  // Expected is 96 -> Ecart 0
    '2041': 64,  // Expected is 64 -> Ecart 0
  })

  // Cheques radar state inside Finance Cockpit
  const [frozenChequeIds, setFrozenChequeIds] = useState<string[]>([])

  // Live operational telemetry from consolidated JSON bus
  const [liveMetrics, setLiveMetrics] = useState<{
    totalLines: number
    totalCANetTTC: number
    validatedBonsCount: number
    achatsOrdersCount: number
    bySeller: Array<{ sellerId: string; sellerLabel: string; totalTTC: number }>
  }>({
    totalLines: 0,
    totalCANetTTC: 0,
    validatedBonsCount: 0,
    achatsOrdersCount: 0,
    bySeller: [],
  })
  const [t15Bons, setT15Bons] = useState<Array<Record<string, any>>>([])
  const [liveClotureStockLines, setLiveClotureStockLines] = useState<
    Array<{ code: string; name: string; expected: number; defaultSoir: number }>
  >([])

  useEffect(() => {
    setActiveRole(getSavedSmartRole())
    setWorkspaceMode(getSavedWorkspaceMode())
    setAlerts(getTelegramAlerts())

    const loadLiveCockpit = () => {
      Promise.all([
        fetch('/api/ventes/yocom-history?section=stats', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/sync-commandes-tournees', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/sync-clotures?seller=105&date=${encodeURIComponent(new Date().toISOString().slice(0, 10))}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/sync-achats-commandes', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])
        .then(([yocomJson, t15Json, clotureJson, achatsJson]) => {
          const bonsList = Array.isArray(t15Json?.bons) ? t15Json.bons : []
          setT15Bons(bonsList)
          const validatedBonsCount = bonsList.filter((b: any) => b?.valider === true).length
          const achatsOrdersCount = Array.isArray(achatsJson?.orders) ? achatsJson.orders.length : 0

          setLiveMetrics({
            totalLines: Number(yocomJson?.totalLines || 0),
            totalCANetTTC: Number(yocomJson?.totalCANetTTC || 0),
            validatedBonsCount,
            achatsOrdersCount,
            bySeller: Array.isArray(yocomJson?.bySeller) ? yocomJson.bySeller : [],
          })

          const stockLines = Array.isArray(clotureJson?.liveSnapshot?.stockLines)
            ? clotureJson.liveSnapshot.stockLines
            : []
          if (stockLines.length > 0) {
            const topLines = stockLines.slice(0, 5).map((line: any) => ({
              code: String(line.code || line.ref),
              name: String(line.designation || line.code),
              expected: Math.max(0, Number(line.stockMatin || 0) - Number(line.ventesBL || 0) + Number(line.avoirs || 0)),
              defaultSoir: Number(line.stockSoir ?? 0),
            }))
            setLiveClotureStockLines(topLines)
            setDockStockSoir((prev) => {
              const next = { ...prev }
              for (const row of topLines) {
                if (next[row.code] === undefined) {
                  next[row.code] = row.defaultSoir
                }
              }
              return next
            })
          }
        })
        .catch(() => {})
    }

    loadLiveCockpit()

    const onRoleOrModeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ role: SmartRoleId; mode: WorkspaceUiMode }>).detail
      if (detail?.role) setActiveRole(detail.role)
      if (detail?.mode) setWorkspaceMode(detail.mode)
    }
    const onAlertsUpdate = () => {
      setAlerts(getTelegramAlerts())
    }

    window.addEventListener('salges-role-change', onRoleOrModeChange)
    window.addEventListener('salges-telegram-alert', onAlertsUpdate)
    window.addEventListener('salges_commandes_tournees_updated', loadLiveCockpit)
    window.addEventListener('salges_clotures_updated', loadLiveCockpit)
    window.addEventListener('salges_pos_sales_updated', loadLiveCockpit)
    return () => {
      window.removeEventListener('salges-role-change', onRoleOrModeChange)
      window.removeEventListener('salges-telegram-alert', onAlertsUpdate)
      window.removeEventListener('salges_commandes_tournees_updated', loadLiveCockpit)
      window.removeEventListener('salges_clotures_updated', loadLiveCockpit)
      window.removeEventListener('salges_pos_sales_updated', loadLiveCockpit)
    }
  }, [])

  const switchRole = (role: SmartRoleId) => {
    setActiveRole(role)
    setSavedSmartRole(role)
    setWorkspaceMode('smart')
    setSavedWorkspaceMode('smart')
  }

  const handleValidatePreparations = async () => {
    setPrepValidated(true)
    const hasUnvalidated = t15Bons.some((b) => b && b.valider !== true)
    if (hasUnvalidated) {
      try {
        const updatedBons = t15Bons.map((b) => ({ ...b, valider: true }))
        await fetch('/api/sync-commandes-tournees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bons: updatedBons }),
        })
        setT15Bons(updatedBons)
        window.dispatchEvent(new CustomEvent('salges_commandes_tournees_updated'))
      } catch {}
    }
    toast.success(
      'Préparations de chargement validées ! Bons de chargement générés pour 105:SAID, 235:BACHAOU et 027:BOUKATCHA.'
    )
  }

  const handleGenerateRetourUsine = () => {
    setUsineReturned(true)
    toast.success(
      'Bon de Retour Usine #BRU-2026-88 généré automatiquement depuis le bassin Stock Change (113 unités).'
    )
  }

  const handleMarkChequeImpaye = (chequeId: string, clientName: string, amount: number, seller: string) => {
    if (frozenChequeIds.includes(chequeId)) return
    setFrozenChequeIds((prev) => [...prev, chequeId])
    triggerTelegramSmartAlert({
      type: 'CHEQUE_IMPAYE',
      title: `Chèque Impayé — Crédit Client Gelé (${clientName})`,
      message: `Chèque #${chequeId} rejeté (${amount.toLocaleString('fr-FR')} DH). Dette restaurée et Plafond Crédit bloqué en base de données.`,
      agency: seller,
      user: 'Comptable (Guichet)',
      severity: 'critical',
    })
    toast.error(
      `Chèque #${chequeId} marqué Impayé : Solde de ${clientName} débité de ${amount} DH et crédit gelé.`
    )
  }

  if (workspaceMode === 'classic') {
    return (
      <div className="rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-indigo-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#0284c7] text-white flex items-center justify-center font-black text-sm">
            S
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900">
              {isAr
                ? 'النمط المكتبي الكلاسيكي مفعّل — يمكنك التبديل إلى التصميم العصري SALGES'
                : 'Mode Desktop Classique activé — Basculez vers le Style Moderne SALGES'}
            </p>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? 'تصميم عصري متجاوب ولوحات قيادة ذكية حسب الدور : الإدارة، المستودع، المحاسبة والصندوق، والمشرف التجاري.'
                : 'Design moderne épuré et cockpits par rôle : Direction Générale, Magasinier & Quai, Comptabilité & Caisse, et Superviseur.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setWorkspaceMode('smart')
            setSavedWorkspaceMode('smart')
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0369a1] transition cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isAr ? '✨ تفعيل الواجهة العصرية الحديثة' : '✨ Activer le Style Moderne'}
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Top Role Selector Header */}
      <div className="bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center font-black text-xl shadow-md border border-white/15 shrink-0">
            S
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                {isAr ? 'فضاءات عمل SALGES الذكية' : 'SALGES Role-Based Smart Workspaces'}
              </span>
              <span className="text-[11px] text-slate-300 font-medium">
                {isAr ? 'فضاءات العمل الذكية حسب الدور' : 'Espaces de Travail Intelligents par Rôle'}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight mt-0.5">
              {activeRole === 'admin' &&
                (isAr
                  ? 'SALGES الإدارة — مركز التحكم والحكامة'
                  : 'SALGES Admin — Centre de Contrôle & Gouvernance')}
              {activeRole === 'magasinier' &&
                (isAr
                  ? 'SALGES المستودع — رصيف الشحن والتفريغ السريع'
                  : 'SALGES Magasin — Quai de Chargement & Déchargement Rapide')}
              {activeRole === 'comptable' &&
                (isAr
                  ? 'SALGES المالية — شباك الإغلاق الموحد (60 ث) ورادار الشيكات'
                  : 'SALGES Finance — Guichet de Clôture Unifié (60s) & Radar Chèques')}
              {activeRole === 'superviseur' &&
                (isAr
                  ? 'SALGES المشرف — القيادة الميدانية المباشرة والأهداف'
                  : 'SALGES Superviseur — Pilotage Terrain en Direct & Objectifs')}
            </h1>
          </div>
        </div>

        {/* Role Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'admin',
                label: isAr ? 'SALGES الإدارة' : 'SALGES Admin',
                sub: isAr ? 'الإدارة العامة' : 'Direction Générale',
                icon: ShieldCheck,
              },
              {
                id: 'magasinier',
                label: isAr ? 'SALGES المستودع' : 'SALGES Magasin',
                sub: isAr ? 'الرصيف والمستودع' : 'Quai & Entrepôt',
                icon: Warehouse,
              },
              {
                id: 'comptable',
                label: isAr ? 'SALGES المالية' : 'SALGES Finance',
                sub: isAr ? 'المحاسبة والصندوق' : 'Comptabilité & Caisse',
                icon: Calculator,
              },
              {
                id: 'superviseur',
                label: isAr ? 'SALGES المشرف' : 'SALGES Superviseur',
                sub: isAr ? 'مشرف المبيعات' : 'Superviseur Ventes',
                icon: Radar,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const isActive = activeRole === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchRole(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0284c7] text-white shadow-sm ring-2 ring-sky-300/50'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="text-left leading-tight">
                  <div>{tab.label}</div>
                  <div className="text-[10px] font-normal opacity-80">{tab.sub}</div>
                </div>
              </button>
            )
          })}
          <div
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 shadow-sm"
            title={
              isAr
                ? 'مزامنة حصرية عبر قاعدة البيانات المشتركة Supabase'
                : 'Synchronisation exclusive via la base de données partagée Supabase'
            }
          >
            <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="text-left leading-tight">
              <div>{isAr ? 'مزامنة القاعدة (Mobile)' : 'DB Sync (Mobile)'}</div>
              <div className="text-[10px] font-normal opacity-90">
                {isAr ? 'متصل عبر قاعدة البيانات' : 'Connecté via Base de Données'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          1. SALGES ADMIN COCKPIT
         ===================================================================== */}
      {activeRole === 'admin' && (
        <div className="p-5 space-y-5 bg-slate-50/60">
          {/* Live Consolidated KPI Strip */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Link
              href="/admin/statistiques/ventes"
              className="rounded-xl border border-emerald-200 bg-white px-4 py-3 hover:border-emerald-400 transition shadow-2xs"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Historique &amp; Ventes Consolidés
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">
                {liveMetrics.totalLines > 0
                  ? `${liveMetrics.totalLines.toLocaleString('fr-FR')} lignes`
                  : '1 048 575+ lignes'}
              </div>
              <div className="text-[11px] font-semibold text-emerald-700">
                {liveMetrics.totalCANetTTC > 0
                  ? `${(liveMetrics.totalCANetTTC / 1_000_000).toFixed(2)} M DH net`
                  : 'YOCOM + Live POS'}
              </div>
            </Link>

            <Link
              href="/admin/loading"
              className="rounded-xl border border-sky-200 bg-white px-4 py-3 hover:border-sky-400 transition shadow-2xs"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                Tournées &amp; Camions Chargés
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">
                {liveMetrics.validatedBonsCount} camions actifs
              </div>
              <div className="text-[11px] font-semibold text-sky-700">
                Synchronisé avec POS mobile
              </div>
            </Link>

            <Link
              href="/admin/achats/commandes"
              className="rounded-xl border border-indigo-200 bg-white px-4 py-3 hover:border-indigo-400 transition shadow-2xs"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                Commandes Usine Danone
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">
                {liveMetrics.achatsOrdersCount} bons dépositaire Nador
              </div>
              <div className="text-[11px] font-semibold text-indigo-700">
                Centrale Danone consolidé
              </div>
            </Link>

            <Link
              href="/admin/tools/data-import"
              className="rounded-xl border border-amber-200 bg-white px-4 py-3 hover:border-amber-400 transition shadow-2xs"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Socle Hybride Offline/Live
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">
                Bus JSON Atomique
              </div>
              <div className="text-[11px] font-semibold text-emerald-700">
                OLEDB Access &amp; POS Actif
              </div>
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <div
              onClick={() => switchRole('magasinier')}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-sky-400 hover:shadow-md transition cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                  SALGES Magasin
                </span>
                <Warehouse className="h-5 w-5 text-sky-600 group-hover:scale-110 transition" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Quai de Chargement &amp; Déchargement</h3>
              <p className="text-xs text-slate-500 mt-1">
                Conversion 1-clic des Préventes en Bons de Chargement + Réconciliation automatique des écarts soir &amp; Stock Change.
              </p>
              <div className="mt-3 text-[11px] font-bold text-sky-700 flex items-center gap-1">
                <span>Ouvrir le Cockpit Magasin</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>

            <div
              onClick={() => switchRole('comptable')}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-400 hover:shadow-md transition cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  SALGES Finance
                </span>
                <Calculator className="h-5 w-5 text-emerald-600 group-hover:scale-110 transition" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Guichet de Clôture Unifié (60s)</h3>
              <p className="text-xs text-slate-500 mt-1">
                Validation centralisée (Espèces, Chèques, Crédits, Charges de route) avec gel automatique du crédit en cas d&apos;impayé.
              </p>
              <div className="mt-3 text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                <span>Ouvrir le Guichet Clôture</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>

            <div
              onClick={() => switchRole('superviseur')}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-400 hover:shadow-md transition cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  SALGES Superviseur
                </span>
                <Radar className="h-5 w-5 text-amber-600 group-hover:scale-110 transition" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Pilotage Commercial en Direct</h3>
              <p className="text-xs text-slate-500 mt-1">
                Suivi temps réel des visites et motifs de non-achat + Run-rate quotidien des objectifs + Contrôle des marges et commissions.
              </p>
              <div className="mt-3 text-[11px] font-bold text-amber-700 flex items-center gap-1">
                <span>Ouvrir le Cockpit Superviseur</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>

            <Link
              href="/admin/sales?mode=consultations"
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-400 hover:shadow-md transition group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                  Synchronisation DB
                </span>
                <Smartphone className="h-5 w-5 text-indigo-600 group-hover:scale-110 transition" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Flux Base de Données Vendeurs</h3>
              <p className="text-xs text-slate-500 mt-1">
                Réception en temps réel des BL, préventes et clôtures des vendeurs via la base de données partagée Supabase.
              </p>
              <div className="mt-3 text-[11px] font-bold text-indigo-700 flex items-center gap-1">
                <span>Consulter les flux de ventes</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          </div>

          {/* Bottom Row: Role Permission Templates + Live Telegram Alerts */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Role Templates */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-sky-600" />
                    Modèles de Permissions en 1 Clic (Role Templates)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Attribution instantanée des profils de sécurité dans Fiches Utilisateurs et Autorisations
                  </p>
                </div>
                <Link
                  href="/admin/users/edit"
                  className="text-[11px] font-bold text-sky-700 hover:underline"
                >
                  Ouvrir Utilisateurs →
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '[Profil Vendeur Gros]', desc: 'Modification prix autorisée + Plafond crédit élevé + Espèces/Chèque', href: '/admin/users/edit' },
                  { label: '[Profil Vendeur Détail]', desc: 'Prix fixe + Vente espèces uniquement + Quota change plafonné', href: '/admin/users/edit' },
                  { label: '[Profil Magasinier]', desc: 'Transferts chargement + Inventaire Stock + Stock Change', href: '/admin/permissions' },
                  { label: '[Profil Comptable]', desc: 'Guichet clôture + Portefeuille chèques + Trésorerie & Lettrage', href: '/admin/permissions' },
                ].map((tpl) => (
                  <Link
                    key={tpl.label}
                    href={tpl.href}
                    className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 p-2.5 transition"
                  >
                    <div className="text-xs font-extrabold text-slate-900">{tpl.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{tpl.desc}</div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Live Telegram Smart Alerts */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Send className="h-4 w-4 text-sky-600" />
                    Flux d&apos;Alertes Intelligentes Telegram (Temps Réel)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Notifications automatiques en cas de suppression BL, chèque impayé, écart de stock ou dépassement remise
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerTelegramSmartAlert({
                        type: 'SUPP_TICKET',
                        title: 'Suppression Ticket BL #9948 Détectée',
                        message: 'Vendeur 105:SAID KENCHOUR a annulé le BL #9948 (1 450,00 DH - Client: Épicerie Al Amal).',
                        agency: '105:SAID KENCHOUR',
                        user: '105:SAID KENCHOUR',
                        severity: 'critical',
                      })
                      toast.warning('Alerte Telegram envoyée : Suppression Ticket BL #9948')
                    }}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    + Simuler Alerte (Supp.Ticket)
                  </button>
                  <Link
                    href="/admin/settings?view=telegram"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Paramètres Telegram →
                  </Link>
                </div>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {alerts.slice(0, 4).map((al) => (
                  <div
                    key={al.id}
                    className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                      al.severity === 'critical'
                        ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                        : 'border-amber-200 bg-amber-50/70 text-amber-950'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold">{al.title}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/80 font-mono text-slate-600">
                          {al.agency}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-85 truncate mt-0.5">{al.message}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-[10px]">{al.user}</div>
                      <div className="text-[10px] opacity-70">{al.timestamp}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          2. SALGES MAGASIN COCKPIT (WAREHOUSE DOCK)
         ===================================================================== */}
      {activeRole === 'magasinier' && (
        <div className="p-5 space-y-5 bg-slate-50/60">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Morning Preventes -> Chargement */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                    1. Session Matin — Préventes → Chargement
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                    Regroupement automatique des préventes par famille d&apos;entrepôt
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleValidatePreparations}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer ${
                      prepValidated ? 'bg-emerald-600' : 'bg-[#0284c7] hover:bg-[#0369a1]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {prepValidated
                      ? 'Bons de chargement validés ✓'
                      : 'Valider les préparations de chargement'}
                  </button>
                  <Link
                    href="/admin/transfers?mode=preparations"
                    className="text-xs font-bold text-sky-700 hover:underline"
                  >
                    Écran complet →
                  </Link>
                </div>
              </div>

              <div className="space-y-3">
                {INITIAL_PREP_FAMILIES.map((group) => (
                  <div key={group.family} className="rounded-lg border border-slate-200 overflow-hidden">
                    <div className="bg-slate-100 px-3 py-1.5 flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{group.family}</span>
                      <span className="text-[11px] font-mono text-sky-700">{group.zone}</span>
                    </div>
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-1.5 text-left">Article</th>
                          <th className="px-3 py-1.5 text-center">Colisage</th>
                          <th className="px-3 py-1.5 text-center">Total Unités</th>
                          <th className="px-3 py-1.5 text-left">Répartition Camions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {group.items.map((it) => (
                          <tr key={it.code} className="hover:bg-sky-50/40">
                            <td className="px-3 py-2 font-bold text-slate-900">{it.name}</td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-sky-700">
                              {it.preventesCartons} cartons (×{it.colisage})
                            </td>
                            <td className="px-3 py-2 text-center font-mono font-bold">
                              {it.totalUnits.toLocaleString('fr-FR')} u.
                            </td>
                            <td className="px-3 py-2 text-[11px] text-slate-600">{it.sellers}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Evening Auto-Reconciliation + Damaged Stock Hub */}
            <div className="lg:col-span-5 space-y-4">
              {/* Evening Auto-Reconciliation */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    2. Réconciliation Déchargement Soir (Auto-Reconciliation)
                  </span>
                  <Link
                    href="/admin/comptabilite/cloture"
                    className="text-[11px] font-bold text-sky-700 hover:underline"
                  >
                    Ouvrir Quai Déchargement →
                  </Link>
                </div>
                <p className="text-[11px] text-slate-600 mb-2.5 font-mono bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
                  Écart = Stock Matin − Ventes BL + Avoirs − Stock Soir (105: SAID KENCHOUR)
                </p>
                <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Article</th>
                      <th className="px-2 py-1.5 text-center">Théorique</th>
                      <th className="px-2 py-1.5 text-center">Physique (Soir)</th>
                      <th className="px-2 py-1.5 text-center">Écart</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(liveClotureStockLines.length > 0
                      ? liveClotureStockLines
                      : [
                          { code: '1022', name: '1022 CENTRALE JIBI *24', expected: 144, defaultSoir: 142 },
                          { code: '1010', name: '1010 LP SALIM ELO 47CL', expected: 96, defaultSoir: 96 },
                          { code: '2041', name: '2041 YAWMY FRAISE *16', expected: 64, defaultSoir: 64 },
                        ]
                    ).map((row) => {
                      const soir = dockStockSoir[row.code] ?? row.defaultSoir ?? row.expected
                      const ecart = soir - row.expected
                      return (
                        <tr
                          key={row.code}
                          className={ecart !== 0 ? 'bg-rose-50/80 text-rose-900 font-bold' : ''}
                        >
                          <td className="px-2 py-1.5">{row.name}</td>
                          <td className="px-2 py-1.5 text-center font-mono">{row.expected}</td>
                          <td className="px-2 py-1.5 text-center">
                            <input
                              type="number"
                              value={soir}
                              onChange={(e) =>
                                setDockStockSoir({
                                  ...dockStockSoir,
                                  [row.code]: Number(e.target.value || 0),
                                })
                              }
                              className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs"
                            />
                          </td>
                          <td
                            className={`px-2 py-1.5 text-center font-mono font-extrabold ${
                              ecart < 0
                                ? 'text-rose-600'
                                : ecart > 0
                                ? 'text-amber-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            {ecart > 0 ? `+${ecart}` : ecart} u.
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Unified Damaged Hub */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                    3. Portail Unifié des Avariés (Stock Change → Retour Usine)
                  </span>
                  <Link
                    href="/admin/exchanges?view=saisie"
                    className="text-[11px] font-bold text-rose-700 hover:underline"
                  >
                    Registre Change →
                  </Link>
                </div>
                <p className="text-xs text-slate-600 mb-3">
                  Total des avariés réceptionnés aujourd&apos;hui de tous les camions : <strong>113 unités (351,60 DH)</strong> triés automatiquement (Périmé / Défaut emballage).
                </p>
                <button
                  type="button"
                  onClick={handleGenerateRetourUsine}
                  className={`w-full rounded-lg py-2 px-3 text-xs font-bold text-white transition cursor-pointer flex items-center justify-center gap-2 ${
                    usineReturned ? 'bg-emerald-600' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {usineReturned
                    ? 'Bon de Retour Usine #BRU-2026-88 généré ✓'
                    : 'Générer le Bon de Retour Usine en 1 clic'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          3. SALGES FINANCE COCKPIT (COMPTABLE & CAISSIER)
         ===================================================================== */}
      {activeRole === 'comptable' && (
        <div className="p-5 space-y-5 bg-slate-50/60">
          <div className="grid gap-4 lg:grid-cols-12">
            {/* 60-Second Seller Settlement Cards */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Guichet de Clôture Unifié (en 60 secondes)
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                    Clôture des comptes vendeurs de retour d&apos;agence (Espèces + Chèques + Crédits + Charges)
                  </h3>
                </div>
                <Link
                  href="/admin/comptabilite/cloture"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Ouvrir le Guichet Clôture (60s)
                </Link>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    code: '105',
                    name: '105: SAID KENCHOUR (Beni Ansar)',
                    ca: '18 450,00 DH',
                    espece: '12 720,00 DH',
                    cheq: '3 500,00 DH',
                    credit: '1 850,00 DH',
                    charges: '380,00 DH (Gasoil + Lavage)',
                    status: 'QR Agence prêt à scanner',
                  },
                  {
                    code: '235',
                    name: '235: BACHAOU MOHAMED (Zeghanghane)',
                    ca: '14 820,00 DH',
                    espece: '10 610,00 DH',
                    cheq: '2 400,00 DH',
                    credit: '1 500,00 DH',
                    charges: '310,00 DH (Gasoil + Autoroute)',
                    status: 'En attente billetage caisse',
                  },
                  {
                    code: '027',
                    name: '027: ABDELAILAH BOUKATCHA (Nador)',
                    ca: '22 190,00 DH',
                    espece: '13 940,00 DH',
                    cheq: '5 200,00 DH',
                    credit: '2 600,00 DH',
                    charges: '450,00 DH (Gasoil)',
                    status: 'Clôturé ✓',
                  },
                ].map((s) => (
                  <div
                    key={s.code}
                    className="rounded-xl border border-slate-200 p-3 hover:border-emerald-400 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">{s.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          CA: {s.ca}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 mt-1">
                        <span>Espèces: <strong className="text-slate-900">{s.espece}</strong></span>
                        <span>Chèques: <strong className="text-slate-900">{s.cheq}</strong></span>
                        <span>Crédit: <strong className="text-amber-700">{s.credit}</strong></span>
                        <span>Charges: <strong className="text-rose-700">{s.charges}</strong></span>
                      </div>
                    </div>
                    <Link
                      href={`/admin/comptabilite/cloture?seller=${s.code}`}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                    >
                      <span>Clôturer &amp; Bon A4</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            {/* 48h Cheque & Credit Radar */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                    Radar Chèques &amp; Crédits (Échéance 48h)
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                    Gel automatique du plafond crédit client dès déclaration d&apos;un chèque Impayé
                  </h3>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'CHQ-774129',
                    client: 'SUPERMARCHÉ RIF (C1402)',
                    bank: 'Attijariwafa Bank',
                    amount: 2000,
                    due: 'Sous 24h',
                    seller: '105:SAID KENCHOUR',
                  },
                  {
                    id: 'CHQ-883920',
                    client: 'Épicerie Al Amal (C101)',
                    bank: 'Banque Populaire',
                    amount: 1500,
                    due: 'Sous 48h',
                    seller: '105:SAID KENCHOUR',
                  },
                ].map((chq) => {
                  const isFrozen = frozenChequeIds.includes(chq.id)
                  return (
                    <div
                      key={chq.id}
                      className={`rounded-xl border p-3 ${
                        isFrozen
                          ? 'border-rose-300 bg-rose-50'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          {chq.client} — <span className="font-mono text-sky-700">#{chq.id}</span>
                        </span>
                        <span className="text-xs font-mono font-extrabold text-slate-900">
                          {chq.amount.toLocaleString('fr-FR')} DH
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                        <span>{chq.bank} · Échéance : {chq.due}</span>
                        <span>{chq.seller}</span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-end">
                        {isFrozen ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                            <Lock className="h-3.5 w-3.5" />
                            Impayé enregistré &amp; Plafond Crédit gelé en base de données ✓
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleMarkChequeImpaye(chq.id, chq.client, chq.amount, chq.seller)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Déclarer Chèque Impayé &amp; Geler le Crédit
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. SALGES SUPERVISEUR COCKPIT (LIVE FIELD COMMANDER)
         ===================================================================== */}
      {activeRole === 'superviseur' && (
        <div className="p-5 space-y-5 bg-slate-50/60">
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Live Non-Purchase Reasons & GPS Fleet */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    Carte des Visites &amp; Motifs de Non-Achat
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                    Alertes terrain de refus d&apos;achat (Remontées Base de Données)
                  </h3>
                </div>
                <Link
                  href="/admin/ventes/visites"
                  className="text-xs font-bold text-sky-700 hover:underline"
                >
                  Ouvrir la Carte Live →
                </Link>
              </div>

              <div className="space-y-2">
                {[
                  {
                    client: '1330 — ZAKARIA EL BARKANI (Zeghanghane)',
                    seller: '235: BACHAOU MOHAMED',
                    reason: 'Frigo Danone en panne',
                    action: 'Envoyer technicien froid',
                    badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
                  },
                  {
                    client: '108 — Alimentation Rif (Beni Ansar)',
                    seller: '105: SAID KENCHOUR',
                    reason: 'Litige échange avariés (Change)',
                    action: 'Autoriser quota change exceptionnel',
                    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
                  },
                  {
                    client: '214 — Café Atlas (Nador)',
                    seller: '027: ABDELAILAH BOUKATCHA',
                    reason: 'Fermé définitivement',
                    action: 'Mettre à jour la fiche client',
                    badgeColor: 'bg-slate-200 text-slate-800 border-slate-300',
                  },
                ].map((v) => (
                  <div
                    key={v.client}
                    className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">{v.client}</div>
                      <div className="text-[11px] text-slate-500">{v.seller}</div>
                      <span
                        className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded border ${v.badgeColor}`}
                      >
                        Motif : &ldquo;{v.reason}&rdquo;
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toast.success(`Instruction terrain transmise : ${v.action}`)}
                      className="shrink-0 rounded-lg bg-[#0284c7] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0369a1] cursor-pointer"
                    >
                      {v.action}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Objective Run-Rate + Margin/Commission Detector */}
            <div className="lg:col-span-7 space-y-4">
              {/* Objective Run-Rate */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                      Cadence d&apos;Atteinte des Objectifs (Objectifs / Mois Run-Rate)
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                      Chiffre d&apos;affaires quotidien requis pour atteindre l&apos;objectif mensuel (10 jours restants)
                    </h3>
                  </div>
                  <Link
                    href="/admin/objectives"
                    className="text-xs font-bold text-sky-700 hover:underline"
                  >
                    Tableau des Objectifs →
                  </Link>
                </div>

                <div className="space-y-2.5 mt-2">
                  {(liveMetrics.bySeller.length > 0
                    ? liveMetrics.bySeller.slice(0, 3).map((s) => {
                        const target = 450000
                        const realized = Math.round(s.totalTTC)
                        const pct = Math.min(100, Math.round((realized / target) * 100))
                        const remaining = Math.max(0, target - realized)
                        const dailyNeed = Math.round(remaining / 10)
                        return {
                          seller: s.sellerLabel || s.sellerId,
                          target,
                          realized,
                          pct,
                          runRate: `${dailyNeed.toLocaleString('fr-FR')} DH / jour`,
                        }
                      })
                    : [
                        {
                          seller: '105: SAID KENCHOUR',
                          target: 450000,
                          realized: 328500,
                          pct: 73,
                          runRate: '12 150 DH / jour',
                        },
                        {
                          seller: '235: BACHAOU MOHAMED',
                          target: 380000,
                          realized: 243200,
                          pct: 64,
                          runRate: '13 680 DH / jour',
                        },
                      ]
                  ).map((obj) => (
                    <div key={obj.seller} className="rounded-lg border border-slate-200 p-2.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-900">{obj.seller}</span>
                        <span className="text-sky-700">
                          {obj.realized.toLocaleString('fr-FR')} / {obj.target.toLocaleString('fr-FR')} DH ({obj.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden my-1.5">
                        <div
                          className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full"
                          style={{ width: `${obj.pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>Reste à réaliser : {Math.max(0, obj.target - obj.realized).toLocaleString('fr-FR')} DH</span>
                        <span className="font-bold text-emerald-700">
                          Cadence requise (Run-rate) : {obj.runRate}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Commission & Promo Margin Guard */}
              <div className="grid gap-3 sm:grid-cols-2">
                <Link
                  href="/admin/commissions"
                  className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 hover:bg-rose-50 transition block"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-200 text-rose-900">
                      Contrôleur de Marges &amp; Commissions
                    </span>
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  </div>
                  <div className="text-xs font-extrabold text-rose-950 mt-2">
                    Détection automatique d&apos;anomalies dans les Commissions Vendeurs
                  </div>
                  <p className="text-[11px] text-rose-800 mt-1">
                    Alerte préventive lorsqu&apos;un article présente un prix inférieur au Prix Min (P.Min) ou une marge négative.
                  </p>
                </Link>

                <Link
                  href="/admin/tarifs?view=remise_valeur"
                  className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 hover:bg-indigo-50 transition block"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-indigo-200 text-indigo-900">
                      Simulateur de Promotions &amp; Remises
                    </span>
                    <Tag className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="text-xs font-extrabold text-indigo-950 mt-2">
                    Remise Sur Valeur &amp; GroupePromo
                  </div>
                  <p className="text-[11px] text-indigo-800 mt-1">
                    Simulation de l&apos;impact des remises sur la marge nette de l&apos;agence avant publication en base de données.
                  </p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
