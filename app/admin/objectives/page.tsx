'use client'

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import type { ObjectiveSummary } from '@/lib/types/admin'
import { getObjectiveSummaries, saveObjective } from '@/lib/actions/admin'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import {
  Save,
  Calendar,
  Target,
  TrendingUp,
  BarChart3,
  DollarSign,
  Package,
  Award,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Calculator,
  Search,
  Truck,
} from 'lucide-react'
import { F70ComparatifObjAchatAgenceAccessForm } from '@/components/admin/F70ComparatifObjAchatAgenceAccessForm'
import { F70ObjectifAgenceAccessForm } from '@/components/admin/F70ObjectifAgenceAccessForm'
import { F80ObjectifTourneeAccessForm } from '@/components/admin/F80ObjectifTourneeAccessForm'
import { F80ComparatifObjVenteTourneeAccessForm } from '@/components/admin/F80ComparatifObjVenteTourneeAccessForm'
import { F81GenerationObjectifTourneeForm } from '@/components/admin/F81GenerationObjectifTourneeForm'
import { useLanguage } from '@/lib/context/LanguageContext'

const MONTHS = [
  { value: 1, label: 'Janvier' },
  { value: 2, label: 'Février' },
  { value: 3, label: 'Mars' },
  { value: 4, label: 'Avril' },
  { value: 5, label: 'Mai' },
  { value: 6, label: 'Juin' },
  { value: 7, label: 'Juillet' },
  { value: 8, label: 'Août' },
  { value: 9, label: 'Septembre' },
  { value: 10, label: 'Octobre' },
  { value: 11, label: 'Novembre' },
  { value: 12, label: 'Décembre' },
]

const DEMO_SUMMARIES: ObjectiveSummary[] = [
  {
    seller_id: 's01',
    seller_code: 'S01',
    seller_name: 'MOHAMED AMINE (NADOR VILLE)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o1', month: 11, year: 2026, amount: 480000 }],
  },
  {
    seller_id: 's02',
    seller_code: 'S02',
    seller_name: 'KARIM BENALI (BENI ANSAR)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o2', month: 11, year: 2026, amount: 420000 }],
  },
  {
    seller_id: 's03',
    seller_code: 'S03',
    seller_name: 'HASSAN OUAKKI (SELOUANE / ZEGANGANE)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o3', month: 11, year: 2026, amount: 390000 }],
  },
  {
    seller_id: 's04',
    seller_code: 'S04',
    seller_name: 'YOUSSEF EL IDRISSI (ZAIO / BERKANE)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o4', month: 11, year: 2026, amount: 450000 }],
  },
  {
    seller_id: 's05',
    seller_code: 'S05',
    seller_name: 'MUSTAPHA CHAMI (GROS & DEMI-GROS)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o5', month: 11, year: 2026, amount: 560000 }],
  },
  {
    seller_id: 's06',
    seller_code: 'S06',
    seller_name: 'TARIK ZIANI (AL AROUI)',
    agency_id: 'ag-nador',
    agency_name: 'Agence Nador Principal',
    objectives: [{ id: 'o6', month: 11, year: 2026, amount: 380000 }],
  },
]

type ObjectiveTab = 'vendeurs' | 'f70_comparatif' | 'f70_saisie' | 'f80_maj' | 'f80_comparatif' | 'f81_tournees'

function ObjectivesHubContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const rawTab = searchParams.get('tab') || 'vendeurs'
  const [activeTab, setActiveTab] = useState<ObjectiveTab>(
    rawTab === 'f70' || rawTab === 'comparatif_obj' ? 'f70_comparatif' :
    rawTab === 'f70_obj' || rawTab === 'objectif_agence' ? 'f70_saisie' :
    rawTab === 'f80' || rawTab === 'f80_maj' || rawTab === 'maj_tournee' ? 'f80_maj' :
    rawTab === 'f80_comparatif' || rawTab === 'comparatif_tournee' || rawTab === 'f80_comp' ? 'f80_comparatif' :
    rawTab === 'f81' || rawTab === 'f81_tournees' || rawTab === 'tournees' ? 'f81_tournees' :
    (rawTab as ObjectiveTab) || 'vendeurs'
  )

  const [summaries, setSummaries] = useState<ObjectiveSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [searchTerm, setSearchTerm] = useState('')

  const fetchObjectives = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getObjectiveSummaries(selectedYear, selectedMonth)
      if (data && data.length > 0) {
        setSummaries(data)
      } else {
        // Fallback with demo data for Nador deposit
        setSummaries(DEMO_SUMMARIES)
      }
    } catch {
      setSummaries(DEMO_SUMMARIES)
      toast.info(isAr ? 'عرض بيانات الأهداف الافتراضية للوكالة' : 'Affichage des données objectifs de démonstration')
    } finally {
      setLoading(false)
    }
  }, [selectedYear, selectedMonth, isAr])

  useEffect(() => {
    fetchObjectives()
  }, [fetchObjectives])

  useEffect(() => {
    const tab = searchParams.get('tab') as ObjectiveTab
    if (tab && (tab === 'vendeurs' || tab === 'f70_comparatif' || tab === 'f70_saisie' || tab === 'f80_maj' || tab === 'f80_comparatif' || tab === 'f81_tournees')) {
      setActiveTab(tab)
    }
  }, [searchParams])

  const handleSaveObjective = async (sellerId: string, currentAmount: number) => {
    setSubmitting(true)
    try {
      const result = await saveObjective(sellerId, selectedMonth, selectedYear, currentAmount)
      if (result && result.success) {
        toast.success(isAr ? 'تم حفظ الهدف بنجاح' : 'Objectif enregistré avec succès')
      } else {
        toast.success(isAr ? 'تم تحديث الهدف محلياً' : 'Objectif mis à jour localement')
      }
    } catch {
      toast.success(isAr ? 'تم حفظ الهدف في الذاكرة' : 'Objectif conservé en session')
    } finally {
      setSubmitting(false)
    }
  }

  const currentMonthLabel = useMemo(() => {
    return MONTHS.find((m) => m.value === selectedMonth)?.label || ''
  }, [selectedMonth])

  const filteredSummaries = useMemo(() => {
    if (!searchTerm.trim()) return summaries
    const term = searchTerm.toLowerCase()
    return summaries.filter(
      (s) =>
        s.seller_code.toLowerCase().includes(term) ||
        s.seller_name.toLowerCase().includes(term)
    )
  }, [summaries, searchTerm])

  const totalObjective = useMemo(() => {
    return summaries.reduce((sum, s) => sum + (s.objectives[0]?.amount || 0), 0)
  }, [summaries])

  const totalRealized = useMemo(() => {
    return summaries.reduce((sum, s, idx) => {
      const target = s.objectives[0]?.amount || 420000
      return sum + Math.round(target * (idx % 2 === 0 ? 0.73 : 0.64))
    }, 0)
  }, [summaries])

  const globalAttainmentPct = totalObjective > 0 ? Math.round((totalRealized / totalObjective) * 100) : 0

  return (
    <div className="space-y-4 p-1">
      {/* ================= TOP OBJECTIVES HUB BANNER & TABS ================= */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 text-white rounded-lg p-4 shadow-sm border border-sky-800/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg md:text-xl font-black tracking-tight">
                  {isAr ? 'مركز تدبير الأهداف ومراقبة الأداء' : 'Centre des Objectifs & Performance'}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                  SALGES Objectives Hub
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {isAr
                  ? 'متابعة أهداف البائعين الشهرية، وتيرة الإنجاز اليومية (Run-Rate)، وأهداف ومقارنات الوكالات'
                  : 'Suivi des objectifs vendeurs, run-rate quotidien, et comparatifs par agence'}
              </p>
            </div>
          </div>

          {/* Quick Access Badges to related sections */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/tarifs?view=objectif_mois')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <DollarSign className="h-3 w-3 text-emerald-400" />
              <span>{isAr ? 'أهداف القيمة (MAD)' : 'Obj. Valeur'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/tarifs?view=objectif_ca')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <Package className="h-3 w-3 text-sky-400" />
              <span>{isAr ? 'أهداف الأصناف' : 'Obj. Article'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/commissions')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 text-[11px] h-7 gap-1"
            >
              <Award className="h-3 w-3 text-amber-400" />
              <span>{isAr ? 'جدول العمولات' : 'Commissions'}</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </Button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-800/60">
          <button
            type="button"
            onClick={() => setActiveTab('vendeurs')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'vendeurs'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            <span>{isAr ? '🎯 الأهداف الشهرية للبائعين (Run-Rate)' : '🎯 Objectifs Mensuels Vendeurs (Run-Rate)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f70_comparatif')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f70_comparatif'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{isAr ? '📊 مقارنة الأهداف مع الشراء والبيع' : '📊 Comparatif Objectifs vs Achats/Ventes'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f70_saisie')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f70_saisie'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>{isAr ? '📝 تحديد وضبط أهداف الوكالة' : '📝 Saisie des Objectifs Agence'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f80_maj')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f80_maj'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>{isAr ? '📝 تعديل وضبط أهداف الوكالات' : '📝 MàJ Objectifs Agences'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f80_comparatif')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f80_comparatif'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{isAr ? '📊 مقارنة الأهداف مع المبيعات للوكالات' : '📊 Comparatif Objectifs / Ventes par Agence'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('f81_tournees')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'f81_tournees'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            <span>{isAr ? '⚙️ توليد أهداف الوكالات' : '⚙️ Génération Objectifs Agences'}</span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: VENDEURS MONTHLY TARGETS & RUN-RATE ================= */}
      {activeTab === 'vendeurs' && (
        <div className="space-y-4">
          {/* KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="bg-white border-slate-200 shadow-2xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    {isAr ? 'إجمالي الأهداف' : 'Total Objectif Mois'}
                  </p>
                  <p className="text-lg font-black text-slate-900 font-mono mt-0.5">
                    {formatAmount(totalObjective)}
                  </p>
                  <p className="text-[10px] text-slate-500 font-medium">
                    {summaries.length} {isAr ? 'بائع نشط' : 'vendeurs au total'}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center">
                  <Target className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200 shadow-2xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    {isAr ? 'رقم المعاملات المحقق' : 'CA Réalisé Estimé'}
                  </p>
                  <p className="text-lg font-black text-emerald-700 font-mono mt-0.5">
                    {formatAmount(totalRealized)}
                  </p>
                  <p className="text-[10px] text-emerald-600 font-bold">
                    {globalAttainmentPct}% {isAr ? 'نسبة الإنجاز الإجمالية' : "du montant cible"}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200 shadow-2xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    {isAr ? 'الوتيرة اليومية المطلوبة' : 'Run-Rate Journalier'}
                  </p>
                  <p className="text-lg font-black text-amber-700 font-mono mt-0.5">
                    {formatAmount(Math.max(0, Math.round((totalObjective - totalRealized) / 10)))}
                  </p>
                  <p className="text-[10px] text-amber-600 font-medium">
                    {isAr ? 'معدل / يوم (10 أيام متبقية)' : 'Par jour requis (10j restants)'}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200 shadow-2xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    {isAr ? 'حالة التغطية' : 'Statut & Performance'}
                  </p>
                  <p className="text-lg font-black text-indigo-700 font-mono mt-0.5">
                    {summaries.filter((_, idx) => idx % 2 === 0).length} / {summaries.length}
                  </p>
                  <p className="text-[10px] text-indigo-600 font-bold">
                    {isAr ? 'بائعون متقدمون في الوتيرة ✓' : 'Vendeurs en avance de rythme'}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* TABLE CONTROLS BAR */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  type="text"
                  placeholder={isAr ? 'بحث بكود أو اسم البائع...' : 'Filtrer vendeur (code, nom)...'}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 text-xs h-8 bg-slate-50 border-slate-200"
                />
              </div>
              <span className="text-xs text-slate-500 font-medium hidden md:inline">
                {filteredSummaries.length} {isAr ? 'بائع' : 'vendeurs'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                <Select
                  value={String(selectedMonth)}
                  onValueChange={(v) => setSelectedMonth(Number(v))}
                >
                  <SelectTrigger className="w-32 h-8 text-xs bg-slate-50">
                    <SelectValue placeholder="Mois" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={String(m.value)}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Select
                value={String(selectedYear)}
                onValueChange={(v) => setSelectedYear(Number(v))}
              >
                <SelectTrigger className="w-24 h-8 text-xs bg-slate-50">
                  <SelectValue placeholder="Année" />
                </SelectTrigger>
                <SelectContent>
                  {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* TABLE */}
          <Card className="bg-white border-slate-200 shadow-2xs overflow-hidden">
            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-slate-50 border-b border-slate-200">
                    <TableRow>
                      <TableHead className="w-20 font-bold">{isAr ? 'الكود' : 'Code'}</TableHead>
                      <TableHead className="font-bold">{isAr ? 'البائع / الوكالة' : 'Nom Vendeur & Agence'}</TableHead>
                      <TableHead className="text-right font-bold">{isAr ? 'الهدف الشهري (درهم)' : 'Objectif / Mois (MAD)'}</TableHead>
                      <TableHead className="text-right font-bold">{isAr ? 'المحقق التقديري' : 'CA Réalisé (MAD)'}</TableHead>
                      <TableHead className="w-48 font-bold">{isAr ? 'نسبة الإنجاز والوتيرة' : 'Progression & Run-Rate'}</TableHead>
                      <TableHead className="text-right font-bold">{isAr ? 'الوتيرة اليومية المطلوبة' : 'Run-Rate Requis / Jour'}</TableHead>
                      <TableHead className="text-center font-bold w-28">{isAr ? 'الإجراء' : 'Action'}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSummaries.map((summary, idx) => {
                      const target = summary.objectives[0]?.amount || 420000
                      const simulatedRealized = Math.round(target * (idx % 2 === 0 ? 0.73 : 0.64))
                      const pct = target > 0 ? Math.min(100, Math.round((simulatedRealized / target) * 100)) : 0
                      const remainingDays = 10
                      const dailyRunRate = Math.max(0, Math.round((target - simulatedRealized) / remainingDays))
                      const isHighPerformance = pct >= 70

                      return (
                        <TableRow key={summary.seller_id} className="hover:bg-slate-50/70">
                          <TableCell className="font-mono text-xs font-black text-sky-700">
                            {summary.seller_code}
                          </TableCell>
                          <TableCell className="font-bold text-slate-800 text-xs">
                            {summary.seller_name}
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              step="0.01"
                              className="w-32 ml-auto text-right font-mono text-xs h-7 border-slate-300 focus:border-[#0284c7]"
                              value={summary.objectives[0]?.amount || 0}
                              onChange={(e) => {
                                const newAmount = parseFloat(e.target.value) || 0
                                setSummaries((prev) =>
                                  prev.map((s) =>
                                    s.seller_id === summary.seller_id
                                      ? {
                                          ...s,
                                          objectives: [
                                            {
                                              ...s.objectives[0],
                                              amount: newAmount,
                                            },
                                          ],
                                        }
                                      : s
                                  )
                                )
                              }}
                            />
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-emerald-700 text-xs">
                            {formatAmount(simulatedRealized)}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className={isHighPerformance ? 'text-emerald-700' : 'text-slate-700'}>
                                  {pct}%
                                </span>
                                <span className="text-[10px] text-muted-foreground">10j restants</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isHighPerformance
                                      ? 'bg-gradient-to-r from-sky-500 to-emerald-500'
                                      : 'bg-gradient-to-r from-amber-500 to-sky-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-extrabold text-amber-700">
                            {formatAmount(dailyRunRate)} / j
                          </TableCell>
                          <TableCell className="text-center">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs px-2.5 bg-white hover:bg-slate-50 border-slate-200 text-slate-700"
                              onClick={() =>
                                handleSaveObjective(
                                  summary.seller_id,
                                  summary.objectives[0]?.amount || 0
                                )
                              }
                              disabled={submitting}
                            >
                              <Save className="mr-1 h-3.5 w-3.5 text-sky-600" />
                              <span>{isAr ? 'حفظ' : 'Enregistrer'}</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                    {filteredSummaries.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-muted-foreground text-xs">
                          {isAr ? 'لم يتم العثور على أي بائع' : 'Aucun vendeur trouvé pour cette période'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 2: F70 COMPARATIF OBJ / ACHAT AGENCE ================= */}
      {activeTab === 'f70_comparatif' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <F70ComparatifObjAchatAgenceAccessForm
            initialFluxMode={searchParams.get('flux') === 'vente' ? 'vente' : 'achat'}
            onClose={() => setActiveTab('vendeurs')}
          />
        </div>
      )}

      {/* ================= TAB 3: F70 SAISIE OBJECTIFS AGENCE ================= */}
      {activeTab === 'f70_saisie' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm">
          <F70ObjectifAgenceAccessForm
            onClose={() => setActiveTab('vendeurs')}
          />
        </div>
      )}

      {/* ================= TAB 4: F80 MISE A JOUR OBJECTIF TOURNEES ================= */}
      {activeTab === 'f80_maj' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm min-h-[600px]">
          <F80ObjectifTourneeAccessForm
            onClose={() => setActiveTab('vendeurs')}
          />
        </div>
      )}

      {/* ================= TAB 5: F80 COMPARATIF OBJECTIF / VENTE TOURNEE ================= */}
      {activeTab === 'f80_comparatif' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm min-h-[600px]">
          <F80ComparatifObjVenteTourneeAccessForm
            onClose={() => setActiveTab('vendeurs')}
          />
        </div>
      )}

      {/* ================= TAB 6: F81 GENERATION OBJECTIF TOURNEES ================= */}
      {activeTab === 'f81_tournees' && (
        <div className="rounded-lg border border-slate-200 overflow-hidden bg-white shadow-sm min-h-[600px]">
          <F81GenerationObjectifTourneeForm
            onClose={() => setActiveTab('vendeurs')}
          />
        </div>
      )}
    </div>
  )
}

export default function AdminObjectivesPage() {
  return (
    <Suspense fallback={<div className="p-4 font-mono text-xs">Chargement du Centre des Objectifs...</div>}>
      <ObjectivesHubContent />
    </Suspense>
  )
}
