'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  Boxes,
  RotateCcw,
  Package,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Search,
  Calendar,
  Layers,
  ArrowRightLeft,
  Truck,
  TrendingDown,
  Info,
  ExternalLink,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useLanguage } from '@/lib/context/LanguageContext'

// Formulaires Officiels MS Access pour Emballages & Rendus
import { FGeneralEmballageSaisieForm } from '@/components/admin/FGeneralEmballageSaisieForm'
import { F33EtatControleEmballagesVidesAccessForm } from '@/components/admin/F33EtatControleEmballagesVidesAccessForm'
import { F16RendusAccessForm } from '@/components/admin/F16RendusAccessForm'
import { F181JournalDesRendusAccessForm } from '@/components/admin/F181JournalDesRendusAccessForm'
import { F182AnalyseRendusAccessForm } from '@/components/admin/F182AnalyseRendusAccessForm'
import {
  SEED_T15_COMMANDES_ENTETES,
  type T15CommandeEntete,
} from '@/lib/msAccessCommandesTourneesEngine'
import { getEmballageAbbreviation } from '@/lib/user-emballages'
import { useLiveEmballages } from '@/lib/use-live-master-data'

export type EmballagesRendusTab =
  | 'f_general_saisie'
  | 'f33_controle'
  | 'f16_rendus'
  | 'f181_journal'
  | 'f182_analyse'
  | 't02_emballages'

function EmballagesRendusHubContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const liveEmballages = useLiveEmballages(false)

  const rawTab = searchParams.get('tab') || 'f_general_saisie'
  const [activeTab, setActiveTab] = useState<EmballagesRendusTab>(
    rawTab === 'najah' || rawTab === 'saisie' || rawTab === 'general' || rawTab === 'f_general_saisie' ? 'f_general_saisie' :
    rawTab === 'f33' || rawTab === 'f33_controle' ? 'f33_controle' :
    rawTab === 'f16' || rawTab === 'f16_rendus' ? 'f16_rendus' :
    rawTab === 'f181' || rawTab === 'journal_rendus' ? 'f181_journal' :
    rawTab === 'f182' || rawTab === 'analyse_rendus' ? 'f182_analyse' :
    rawTab === 't02' || rawTab === 'emballages' ? 't02_emballages' :
    (rawTab as EmballagesRendusTab) || 'f_general_saisie'
  )

  // État local pour le formulaire [F16 Rendus]
  const [bonsList, setBonsList] = useState<T15CommandeEntete[]>(SEED_T15_COMMANDES_ENTETES)
  const [currentBonIndex, setCurrentBonIndex] = useState<number>(0)

  // Live POS Casiers Field Movements synced from SALGES_pos
  const [posCasiersRows, setPosCasiersRows] = useState<
    Array<{ sellerCode: string; agency: string; ticketsCount: number; delivered: number; returned: number; net: number }>
  >([])
  const [loadingPosCasiers, setLoadingPosCasiers] = useState(false)

  const refreshPosCasiers = React.useCallback(async () => {
    setLoadingPosCasiers(true)
    try {
      const res = await fetch('/api/sync-pos-sales', { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as {
        tickets?: Array<{
          sellerCode?: string
          agency?: string
          casiersDelivered?: number
          casiersReturned?: number
        }>
      }
      const tickets = Array.isArray(data?.tickets) ? data.tickets : []
      const bySeller = new Map<
        string,
        { sellerCode: string; agency: string; ticketsCount: number; delivered: number; returned: number; net: number }
      >()
      for (const t of tickets) {
        const deliv = Number(t?.casiersDelivered || 0)
        const ret = Number(t?.casiersReturned || 0)
        if (deliv === 0 && ret === 0) continue
        const sCode = String(t?.sellerCode || '105')
        const cur = bySeller.get(sCode) || {
          sellerCode: sCode,
          agency: String(t?.agency || sCode),
          ticketsCount: 0,
          delivered: 0,
          returned: 0,
          net: 0,
        }
        cur.ticketsCount += 1
        cur.delivered += deliv
        cur.returned += ret
        cur.net = cur.delivered - cur.returned
        bySeller.set(sCode, cur)
      }
      setPosCasiersRows(Array.from(bySeller.values()))
    } catch {
      // ignore network error
    } finally {
      setLoadingPosCasiers(false)
    }
  }, [])

  useEffect(() => {
    void refreshPosCasiers()
  }, [refreshPosCasiers])

  useEffect(() => {
    const tab = searchParams.get('tab') as EmballagesRendusTab
    if (tab && ['f_general_saisie', 'f33_controle', 'f16_rendus', 'f181_journal', 'f182_analyse', 't02_emballages'].includes(tab)) {
      setActiveTab(tab)
    }
  }, [searchParams])

  const handleUpdateBon = (updatedBon: T15CommandeEntete) => {
    setBonsList((prev) =>
      prev.map((b) => (b.nCommande === updatedBon.nCommande ? updatedBon : b))
    )
    toast.success(isAr ? 'تم تحديث وصل المرتجعات' : 'Bon de rendus mis à jour')
  }

  return (
    <div className="space-y-4 p-1">
      {/* ================= TOP HEADER & OPERATIONAL NOTICE BANNER ================= */}
      <div className="bg-gradient-to-r from-amber-950 via-slate-900 to-sky-950 text-white rounded-lg p-4 shadow-sm border border-amber-700/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-md">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg md:text-xl font-black tracking-tight">
                  {isAr ? 'مركز تدبير التغليف والمرتجعات (RC & RT)' : 'Hub Emballages & Rendus (Casiers, Palettes, RC & RT)'}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  Consignation & Retours
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {isAr
                  ? 'مراقبة الصناديق الفارغة، المرتجعات التجارية (RC)، المرتجعات التقنية والتوالف (RT)، واليوميات المرتبطة بها'
                  : 'Contrôle des الصناديق و التغليف vides, rendus commerciaux (RC), rendus techniques (RT) et journaux détaillés'}
              </p>
            </div>
          </div>

          {/* Quick Access to related modules */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/inventory?mode=emballages')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <Package className="h-3 w-3 text-amber-400" />
              <span>{isAr ? 'مخزون الصناديق والتغليف' : 'Stock Emballages'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/achats/recap?type=jetes_agence_usine')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <TrendingDown className="h-3 w-3 text-rose-400" />
              <span>{isAr ? 'مقارنة تالف المصنع' : 'Jetés Agence / Usine'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/transfers?mode=damaged_hub')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <AlertTriangle className="h-3 w-3 text-amber-400" />
              <span>{isAr ? 'بوابة المتلاشيات Danone' : 'Avariés Usine'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
          </div>
        </div>

        {/* IMPORTANT OPERATIONAL NOTICE (SEPARATION WITH SAINES NON VENDUES) */}
        <div className="mt-3 p-2.5 rounded-md bg-amber-900/40 border border-amber-600/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>{isAr ? 'تنبيه تنظيمي ملزم :' : "Règle d'exploitation stricte :"}</strong>{' '}
              {isAr
                ? 'هذا القسم مخصص حصراً لعهدة الصناديق والتغليف (Casiers/Palettes) والمرتجعات التجارية والتقنية (RC + RT). السلعة الصالحة غير المباعة المتبقية في الشاحنة عند عودتها مساءً تتبع حصراً لـ «مطابقة رصيف المساء / الشحن» ولا تدخل ضمن هذا القسم.'
                : 'Ce hub est strictement réservé au suivi de la consignation/déconsignation des الصناديق و التغليف (الصناديق/palettes) et aux retours avariés ou commerciaux (RC + RT). La marchandise saine non vendue restante dans le camion au retour du soir relève exclusivement du Rapprochement Quai Soir (Chargement/Stock).'}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => router.push('/admin/transfers?mode=reconciliation_soir')}
            className="shrink-0 h-6 text-[10px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 gap-1"
          >
            <Truck className="h-3 w-3" />
            <span>{isAr ? 'السلع الصالحة (رصيف المساء) →' : 'Marchandise Saine Quai Soir →'}</span>
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-800/60">
          <button
            type="button"
            onClick={() => setActiveTab('f_general_saisie')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f_general_saisie'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>{isAr ? '📦 جرد عودة الصناديق (الشاحنات)' : '📦 Saisie Retour Camions'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f33_controle')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f33_controle'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>{isAr ? '📊 مراقبة الصناديق الفارغة' : '📊 Contrôle Emballages Vides'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f16_rendus')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f16_rendus'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isAr ? '🔄 المرتجعات والفوترة (RC & RT)' : '🔄 Rendus & Facturation (RC & RT)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f181_journal')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f181_journal'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{isAr ? '📋 دفتر يومية المرتجعات' : '📋 Journal des Rendus (RC/RT)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f182_analyse')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f182_analyse'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>{isAr ? '🔍 تحليل مرتجعات الوكالات' : '🔍 Analyse Rendus Agences'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('t02_emballages')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 't02_emballages'
                ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>{isAr ? '⚙️ دليل وتعريفات التغليف' : '⚙️ Répertoire & Tarifs Emballages'}</span>
          </button>
        </div>
      </div>

      {/* ================= LIVE POS CASIERS FIELD RECONCILIATION ================= */}
      <div className="border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-2">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-sky-700" />
            <span className="text-xs font-bold text-slate-900">
              {isAr
                ? 'حركة الصناديق الميدانية المتزامنة من الموبايل (POS Casiers)'
                : 'Mouvements Casiers Terrain Synchronisés (POS Mobile)'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refreshPosCasiers()}
            disabled={loadingPosCasiers}
            className="h-7 text-[11px]"
          >
            {loadingPosCasiers ? '...' : isAr ? 'تحديث' : 'Actualiser'}
          </Button>
        </div>

        {posCasiersRows.length === 0 ? (
          <p className="text-xs text-slate-500">
            {isAr
              ? 'لا توجد حركات صناديق مسجلة من الموبايل بعد.'
              : 'Aucun mouvement de casiers enregistré depuis le POS mobile pour le moment.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="bg-slate-100 border-b border-slate-300 font-sans text-slate-700">
                <tr>
                  <th className="px-2 py-1">{isAr ? 'البائع / الوكالة' : 'Vendeur / Tournée'}</th>
                  <th className="px-2 py-1 text-center">{isAr ? 'فواتير' : 'Factures'}</th>
                  <th className="px-2 py-1 text-center">{isAr ? 'مسلّمة للزبناء' : 'Livrés Clients'}</th>
                  <th className="px-2 py-1 text-center">{isAr ? 'مسترجعة فارغة' : 'Rendus Vides'}</th>
                  <th className="px-2 py-1 text-center">{isAr ? 'الصافي بذمة الزبناء' : 'Solde Net Clients'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {posCasiersRows.map((row) => (
                  <tr key={row.sellerCode}>
                    <td className="px-2 py-1 font-sans font-bold text-slate-800">{row.agency}</td>
                    <td className="px-2 py-1 text-center">{row.ticketsCount}</td>
                    <td className="px-2 py-1 text-center text-sky-700 font-bold">{row.delivered}</td>
                    <td className="px-2 py-1 text-center text-emerald-700 font-bold">{row.returned}</td>
                    <td
                      className={`px-2 py-1 text-center font-bold ${
                        row.net > 0 ? 'text-amber-700' : row.net < 0 ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {row.net > 0 ? `+${row.net}` : row.net}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= TAB 0: [F-EMB] SAISIE RETOUR CAMIONS NAJAH ================= */}
      {activeTab === 'f_general_saisie' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm p-3">
          <FGeneralEmballageSaisieForm />
        </div>
      )}

      {/* ================= TAB 1: [F33] CONTRÔLE EMBALLAGES VIDES ================= */}
      {activeTab === 'f33_controle' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <F33EtatControleEmballagesVidesAccessForm
            initialDateDebut="01/11/2026"
            initialDateFin="08/11/2026"
            onClose={() => setActiveTab('f16_rendus')}
          />
        </div>
      )}

      {/* ================= TAB 2: [F16] RENDUS ET FACTURATION (RC & RT) ================= */}
      {activeTab === 'f16_rendus' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <div className="bg-amber-50/80 border-b border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-amber-600" />
              <span>
                {isAr
                  ? 'تسجيل المرتجعات التجارية (RComer) والتقنية (RTeche) ومطابقة الصناديق. السلعة الصالحة (RRecup) تسوى تلقائياً في رصيف المساء.'
                  : 'Saisie des Rendus Commerciaux (RComer), Techniques (RTeche) et contrôle des casiers. La marchandise saine (RRecup) est rapprochée au Quai Soir.'}
              </span>
            </div>
            <span className="font-mono font-bold text-amber-800">
              Bon #{bonsList[currentBonIndex]?.nCommande || '---'}
            </span>
          </div>
          <F16RendusAccessForm
            bonsList={bonsList}
            currentBonIndex={currentBonIndex}
            onSelectBonIndex={setCurrentBonIndex}
            onUpdateBon={handleUpdateBon}
            onOpenF15Commandes={() => router.push('/admin/loading?tab=f15')}
          />
        </div>
      )}

      {/* ================= TAB 3: [F181] JOURNAL DES RENDUS PAR ARTICLE ================= */}
      {activeTab === 'f181_journal' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <F181JournalDesRendusAccessForm
            onClose={() => setActiveTab('f33_controle')}
          />
        </div>
      )}

      {/* ================= TAB 4: [F182] ANALYSE RENDUS TOURNÉES ================= */}
      {activeTab === 'f182_analyse' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <F182AnalyseRendusAccessForm
            onClose={() => setActiveTab('f33_controle')}
          />
        </div>
      )}

      {/* ================= TAB 5: [T02] RÉPERTOIRE & TARIFS DES EMBALLAGES ================= */}
      {activeTab === 't02_emballages' && (
        <Card className="bg-white border-slate-200 shadow-sm">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-800">
                  {isAr ? 'دليل وتعريفات عهدة التغليف والصناديق' : 'Répertoire des 6 Catégories d’Emballages'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isAr
                    ? 'أسعار الضمان والعهدة (Consignation / Déconsignation) الخاصة بدانون'
                    : 'Tarifs de consignation et déconsignation Danone (Casier 24, D40, C.PLF, Tetra, Palette)'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push('/admin/finance/emballages')}
                className="gap-1.5 text-xs text-sky-700 hover:text-sky-800"
              >
                <span>{isAr ? 'فتح شاشة الإدارة الكاملة للتغليف' : 'Gérer les Emballages'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {liveEmballages.map((emb) => (
                <div
                  key={emb.id || emb.code}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-white transition shadow-2xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-black text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded border border-indigo-200">
                        {getEmballageAbbreviation(emb)}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded">
                        {emb.code}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded">
                      {emb.typeEmballage === 'CONSIGNE' && emb.inclusCalcul !== false ? 'CONSIGNE' : 'NON CONSIGNÉ'}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">{emb.nom}</h3>
                    <p className="text-xs text-slate-500">{emb.description || 'Emballage Standard'}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-500">{isAr ? 'سعر الضمان :' : 'Prix Consignation :'}</span>
                    <span className="font-mono font-bold text-slate-900">{formatAmount(emb.prix)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function AdminEmballagesRendusPage() {
  return (
    <Suspense fallback={<div className="p-4 font-mono text-xs">Chargement du Hub Emballages & Rendus...</div>}>
      <EmballagesRendusHubContent />
    </Suspense>
  )
}
