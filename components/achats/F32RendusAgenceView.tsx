'use client'
// components/achats/F32RendusAgenceView.tsx

import React, { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { formatAmount, formatDate } from '@/lib/utils'
import { T02_EMBALLAGES_ACCESS, DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import {
  type T32ReceptionEntete,
  type T32ReceptionDetail,
  applyDefaultEmballageHeaders,
  computeR32DetailsArticle2,
  evaluateF32RendusAgence,
  facturerReceptionAccess,
  filterNonZeroReceptionLines,
  nz,
} from '@/lib/msAccessReceptionsEngine'
import {
  getReceptionChauffeurs,
  resolveDisplayChauffeur,
  resolveDisplaySupplier,
} from '@/lib/master-dropdowns'
import { useLiveSuppliers } from '@/lib/use-live-master-data'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  Printer,
  X,
  Check,
  Edit3,
  Trash2,
  Search,
  ArrowLeft,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  FileText,
} from 'lucide-react'

interface F32RendusAgenceViewProps {
  entete: T32ReceptionEntete
  details: T32ReceptionDetail[]
  allReceptions?: T32ReceptionEntete[]
  onChangeEntete: (updated: T32ReceptionEntete) => void
  onChangeDetails: (updated: T32ReceptionDetail[]) => void
  onSelectReception?: (nCommande: string) => void
  onSaveToServer?: (entete: T32ReceptionEntete, details: T32ReceptionDetail[]) => Promise<void>
  onSwitchToCommandes?: () => void
}

export default function F32RendusAgenceView({
  entete,
  details,
  allReceptions = [],
  onChangeEntete,
  onChangeDetails,
  onSelectReception,
  onSaveToServer,
  onSwitchToCommandes,
}: F32RendusAgenceViewProps) {
  const { isAr } = useLanguage()
  const [isEditing, setIsEditing] = useState<boolean>(false)
  const [activeBottomTab, setActiveBottomTab] = useState<'PAGE238' | 'TAB_A' | 'TAB_C'>('PAGE238')
  const [activeRightTab, setActiveRightTab] = useState<'VALIDER' | 'NON_VALIDER'>('NON_VALIDER')
  const [filterNonZeroOnly, setFilterNonZeroOnly] = useState<boolean>(false)
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0)
  const [searchFacQuery, setSearchFacQuery] = useState<string>('')
  const [searchComQuery, setSearchComQuery] = useState<string>('')
  const [showReportPreview, setShowReportPreview] = useState<boolean>(false)
  const [banner, setBanner] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  )

  const normalizedEntete = useMemo(() => applyDefaultEmballageHeaders(entete), [entete])

  // حسابات استعلام R32 Liste details Commande Agence par article2 لكل سطر
  const computedRows = useMemo(() => {
    const base = details.map(computeR32DetailsArticle2)
    if (filterNonZeroOnly) {
      // Commande17: Me.Filter = " nz(MntHT) <>0"
      return base.filter((r) => nz(r.MntHT, 0) !== 0 || nz(r.TotRend, 0) !== 0)
    }
    return base
  }, [details, filterNonZeroOnly])

  // ملخص النموذج الرئيسي والفرعي (F32 Rendus Agence + SF)
  const summary = useMemo(
    () => evaluateF32RendusAgence(normalizedEntete, details),
    [normalizedEntete, details]
  )

  // حذف سطر من النموذج الفرعي مع تطبيق قاعدة الأمان الأصلية في MS Access
  const handleDeleteDetailRow = (codeArticle: string) => {
    if (!isEditing) return
    const row = details.find((d) => d.CodeArticle === codeArticle)
    if (!row) return

    // قاعدة VBA الأصلية:
    // If [QteCommandée] <> 0 Then
    //     MsgBox "Immpossible de supprimer cette ligne ......(cet article est commandé) !"
    //     Exit Sub
    // End If
    if (nz(row.QteCommandee, 0) !== 0 || nz(row.QteTotal, 0) !== 0) {
      const msg = 'Impossible de supprimer cette ligne : cet article est déjà commandé.'
      setBanner({ type: 'error', text: msg })
      toast.warning(msg)
      return
    }

    onChangeDetails(details.filter((d) => d.CodeArticle !== codeArticle))
  }

  // تحديث حقل في سطر تفاصيل (مثل RRecup, RTeche, RComer)
  const handleUpdateDetailRow = (
    codeArticle: string,
    field: keyof T32ReceptionDetail,
    val: number | string
  ) => {
    if (!isEditing) return
    const next = details.map((line) => {
      if (line.CodeArticle !== codeArticle) return line
      const updated = { ...line, [field]: val }
      const rRecup = nz(updated.RRecup, 0)
      const rTeche = nz(updated.RTeche, 0)
      const rComer = nz(updated.RComer, 0)
      updated.TotRend = rRecup + rTeche + rComer
      updated.VTotRend = Number((updated.TotRend * nz(updated.PrixUnitaireC, 0)).toFixed(4))
      return updated
    })
    onChangeDetails(next)
  }

  // تحديث كمية الأغلفة المرتجعة QteEmballageR1..R7
  const handleUpdateEmballageRendu = (slot: 1 | 2 | 3 | 4 | 5 | 6 | 7, value: number) => {
    if (!isEditing) return
    const key = `QteEmballageR${slot}` as keyof T32ReceptionEntete
    onChangeEntete({
      ...normalizedEntete,
      [key]: value,
    })
  }

  // زر Commande67: استدعاء استعلام add_produits_reception لإدراج جميع مواد الكتالوج
  const handleAddProduitsReception = () => {
    if (!isEditing) setIsEditing(true)
    setFilterNonZeroOnly(false)
    const existingCodes = new Set(details.map((d) => d.CodeArticle))
    const added: T32ReceptionDetail[] = [...details]

    for (const item of DANONE_SUPPLIER_CATALOG) {
      if (!existingCodes.has(item.codeInterne)) {
        added.push({
          NCommande: normalizedEntete.NCommande,
          CodeArticle: item.codeInterne,
          QteCommandee: 0,
          PrixUnitaireC: item.puBrut,
          TauxRemise: item.tauxRemiseUnitaire,
          Tva: item.tauxTva,
          CodeEmballage: item.codeEmballage || '100',
          UniteEmballage: item.uniteEmb,
          QteTotal: 0,
          qtesupp: 0,
          RRecup: 0,
          RComer: 0,
          RTeche: 0,
          TotRend: 0,
          VTotRend: 0,
          PrixUnitaireVente: item.puBrut,
        })
      }
    }
    onChangeDetails(added)
    setBanner({
      type: 'info',
      text: isAr
        ? 'تم تنفيذ استعلام add_produits_reception وإدراج مواد الكتالوج غير الموقوفة.'
        : 'Requête add_produits_reception exécutée : articles actifs du catalogue insérés.',
    })
  }

  // زر Mise à Jour (Modifier_Click - صفحة 224)
  const handleModifierClick = () => {
    if (normalizedEntete.Valider) {
      setBanner({
        type: 'info',
        text: isAr
          ? 'تنبيه: هذا الوصل مصادق عليه مسبقاً، تم فتح وضع التحديث.'
          : 'Attention : ce bon est déjà validé, mode mise à jour activé.',
      })
    }
    setIsEditing(true)
  }

  // زر Valider (Valider_Click - صفحة 225): ينفذ del_produits_reception ثم يحفظ
  const handleValiderClick = async () => {
    if (!normalizedEntete.NCommande || !normalizedEntete.NCommande.trim()) {
      setBanner({ type: 'error', text: 'N° de Mouvement invalide !' })
      return
    }
    const cleanedDetails = filterNonZeroReceptionLines(details)
    onChangeDetails(cleanedDetails)
    setIsEditing(false)
    if (onSaveToServer) {
      await onSaveToServer(normalizedEntete, cleanedDetails)
    }
    setBanner({
      type: 'success',
      text: isAr
        ? `تم تنظيف الأسطر الصفرية وحفظ الوصل ${normalizedEntete.NCommande} ✓`
        : `Lignes nulles nettoyées et bon ${normalizedEntete.NCommande} enregistré ✓`,
    })
  }

  // زر Facturer2 (Commande201_Click - صفحة 222-223): يحسب ويحفظ بدون قفل Valider
  const handleFacturer2Click = async () => {
    const updatedHeader = facturerReceptionAccess(normalizedEntete, details, false)
    onChangeEntete(updatedHeader)
    if (onSaveToServer) {
      await onSaveToServer(updatedHeader, details)
    }
    setBanner({
      type: 'info',
      text: isAr
        ? `تم تحديث مبالغ الفوترة للوصل ${updatedHeader.NCommande} دون إغلاق الاعتماد.`
        : `Montants de facturation du bon ${updatedHeader.NCommande} mis à jour sans verrouillage.`,
    })
  }

  // زر Facturer الرسمي (Facturer_Click - صفحة 223-224)
  const handleFacturerClick = async () => {
    if (normalizedEntete.Valider) {
      setBanner({
        type: 'error',
        text: isAr
          ? 'تنبيه: هذا الوصل مفوتر ومصادق عليه مسبقاً!'
          : 'Attention : ce bon est déjà facturé et validé !',
      })
      return
    }

    const confirmed = await salgesConfirm(
      'Êtes-vous sûr de vouloir facturer cette réception ? Contrôlez le montant avant de confirmer.'
    )
    if (!confirmed) return

    const billedHeader = facturerReceptionAccess(normalizedEntete, details, true)
    onChangeEntete(billedHeader)
    setIsEditing(false)
    if (onSaveToServer) {
      await onSaveToServer(billedHeader, details)
    }
    setBanner({
      type: 'success',
      text: 'Facturation Terminée avec succes ...',
    })
  }

  // قائمة البحث الجانبية (ListeParNuméro2B / Liste267)
  const filteredSideList = useMemo(() => {
    return allReceptions.filter((r) => {
      if (activeRightTab === 'NON_VALIDER' && r.Valider) return false
      if (activeRightTab === 'VALIDER' && !r.Valider) return false
      if (
        searchFacQuery &&
        !String(r.NFACTURE || '')
          .toLowerCase()
          .includes(searchFacQuery.toLowerCase())
      ) {
        return false
      }
      if (
        searchComQuery &&
        !String(r.NCommande || '')
          .toLowerCase()
          .includes(searchComQuery.toLowerCase())
      ) {
        return false
      }
      return true
    })
  }, [allReceptions, activeRightTab, searchFacQuery, searchComQuery])

  const getArticleName = (code: string) => {
    const found = DANONE_SUPPLIER_CATALOG.find((a) => a.codeInterne === code || a.refUsine === code)
    return found ? `${found.refUsine || code} — ${found.designation}` : code
  }

  const accessBtn =
    'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs'

  const chauffeursList = useMemo(() => {
    return getReceptionChauffeurs()
  }, [])
  const liveSuppliers = useLiveSuppliers(true)

  return (
    <div
      dir="ltr"
      className="bg-white dark:bg-slate-900 font-sans text-xs border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between text-slate-900 dark:text-slate-100"
    >
      {/* الشريط العلوي للنموذج F32 Rendus Agence */}
      <div>
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between border-b border-slate-800 gap-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center font-bold text-indigo-300 text-xs">
              ACH
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide text-white">
                Rendus Agence — Facturation & Retours Achat
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  isEditing
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  {isEditing ? 'Mode : Modification' : 'Mode : Consultation'}
                </span>
                <span className="text-[10px] text-slate-400">
                  N° Commande : <strong className="text-white">{normalizedEntete.NCommande}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSwitchToCommandes && (
              <button
                type="button"
                onClick={onSwitchToCommandes}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold px-3 py-1.5 rounded-lg text-xs border border-white/20 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Basculer vers Réception</span>
              </button>
            )}
          </div>
        </div>

        {banner && (
          <div
            dir="rtl"
            className={`px-4 py-2 font-bold text-xs flex justify-between items-center ${
              banner.type === 'error'
                ? 'bg-rose-600 text-white'
                : banner.type === 'success'
                ? 'bg-emerald-700 text-white'
                : 'bg-indigo-700 text-white'
            }`}
          >
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} className="px-2 font-bold hover:opacity-80">
              ✕
            </button>
          </div>
        )}

        {/* التقسيم الرئيسي: يسار (الرأس + جدول SF + التبويبات السفلية) ويمين (لوحة البحث CtlTab264) */}
        <div className="grid grid-cols-12 gap-3 p-3">
          {/* القسم الأيسر (9 أعمدة): الرأس + F32 Rendus Agence SF + CtlTab198 */}
          <div className="col-span-12 lg:col-span-9 flex flex-col gap-3">
            {/* 1. حقول رأس F32 Rendus Agence */}
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 grid grid-cols-12 gap-3 items-center">
              <div className="col-span-12 md:col-span-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">NFACTURE :</label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={normalizedEntete.NFACTURE || ''}
                    onChange={(e) =>
                      onChangeEntete({ ...normalizedEntete, NFACTURE: e.target.value })
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-36 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Commande :</label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={normalizedEntete.NCommande}
                    onChange={(e) =>
                      onChangeEntete({ ...normalizedEntete, NCommande: e.target.value })
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-36 font-bold text-indigo-600 dark:text-indigo-400 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="col-span-12 md:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Date Commande :</label>
                  <input
                    type="date"
                    disabled
                    value={normalizedEntete.Datecommande}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-40 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Fournisseur :</label>
                  <select
                    disabled={!isEditing}
                    value={resolveDisplaySupplier(normalizedEntete.Codefournisseur)}
                    onChange={(e) =>
                      onChangeEntete({ ...normalizedEntete, Codefournisseur: e.target.value })
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-40 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  >
                    {(() => {
                      const currentSup = resolveDisplaySupplier(normalizedEntete.Codefournisseur)
                      const exists = liveSuppliers.some(
                        (s) => (s.nom || s.name).toLowerCase() === currentSup.toLowerCase() || s.name.toLowerCase() === currentSup.toLowerCase()
                      )
                      return currentSup && !exists ? (
                        <option value={currentSup}>{currentSup} (Archivé)</option>
                      ) : null
                    })()}
                    {liveSuppliers.map((s) => {
                      const label = s.nom || s.name
                      return (
                        <option key={s.id} value={label}>
                          {label}
                        </option>
                      )
                    })}
                  </select>
                </div>
              </div>

              <div className="col-span-12 md:col-span-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Vendeur :</label>
                  <select
                    disabled={!isEditing}
                    value={resolveDisplayChauffeur(normalizedEntete.CodeChauffeur || '')}
                    onChange={(e) =>
                      onChangeEntete({ ...normalizedEntete, CodeChauffeur: e.target.value })
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-36 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  >
                    {chauffeursList.map((chf) => (
                      <option key={chf.id} value={chf.code}>
                        {chf.displayLabel || `${chf.nom} (${chf.code})`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Véhicule :</label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={normalizedEntete.CodeVehicule || 'CAM1'}
                    onChange={(e) =>
                      onChangeEntete({ ...normalizedEntete, CodeVehicule: e.target.value })
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 w-36 font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            {/* 2. النموذج الفرعي F32 Rendus Agence SF (صفحات 227 إلى 241) */}
            <div className="bg-[#e4e4e4] border-2 border-gray-700 flex flex-col justify-between">
              <div className="bg-[#6b7be8] text-white px-2 py-1 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold">Détails Rendus Agence</span>
                  {!filterNonZeroOnly ? (
                    <button
                      type="button"
                      onClick={() => setFilterNonZeroOnly(true)}
                      className="bg-gray-200 text-black px-2 py-0.5 border border-black text-[10px] font-bold"
                      title={
                        isAr
                          ? 'تصفية الأسطر ذات المبالغ غير الصفرية'
                          : 'Filtrer les lignes à montants non nuls'
                      }
                    >
                      🔍 Lignes Non Nulles
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFilterNonZeroOnly(false)}
                      className="bg-amber-300 text-black px-2 py-0.5 border border-black text-[10px] font-bold"
                      title={
                        isAr
                          ? 'إلغاء التصفية وإظهار جميع الأسطر'
                          : 'Annuler le filtre et afficher toutes les lignes'
                      }
                    >
                      📋 Tout (Cmd67)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddProduitsReception}
                    className="bg-amber-300 text-black px-2 py-0.5 border border-black text-[10px] font-bold"
                    title={
                      isAr
                        ? 'Commande67: تنفيذ استعلام add_produits_reception'
                        : 'Commande67 : Exécuter la requête add_produits_reception'
                    }
                  >
                    ➕ add_produits_reception
                  </button>
                </div>
                <span className="text-[11px]">
                  Source: R32 Liste details Commande Agence par article2
                </span>
              </div>

              <div className="overflow-x-auto max-h-[250px]">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#5a6be6] text-white">
                      <th className="border border-gray-400 w-6"></th>
                      <th className="border border-gray-400 px-1.5 py-1 text-left w-full min-w-[240px]">
                        Ref / Article
                      </th>
                      <th className="border border-gray-400 px-1 py-1 text-right">Prix</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">Qté Unit</th>
                      <th className="border border-gray-400 px-1 py-1 text-right bg-amber-700">
                        Tot Rend
                      </th>
                      <th className="border border-gray-400 px-1 py-1 text-right">R.Recup</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">R.Tech</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">R.Comer</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">PU:</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">PU NET:</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">
                        Remise HT 6,5%
                      </th>
                      <th className="border border-gray-400 px-1 py-1 text-right">Montant HT</th>
                      <th className="border border-gray-400 px-1 py-1 text-right">Remise HT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map((row, idx) => {
                      const isSel = idx === activeRowIdx
                      const isArticleLocked = nz(row.QteTotal, 0) !== 0 || nz(row.QteCommandee, 0) !== 0
                      return (
                        <tr
                          key={row.CodeArticle}
                          onClick={() => setActiveRowIdx(idx)}
                          className={isSel ? 'bg-yellow-50' : 'bg-white'}
                        >
                          <td className="border border-gray-400 bg-[#c0c0c0] text-center font-bold p-0">
                            <div className="flex items-center justify-center gap-0.5 px-0.5">
                              <span>{isSel ? '►' : ''}</span>
                              {isEditing && isSel && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleDeleteDetailRow(row.CodeArticle)
                                  }}
                                  title="Supprimer la ligne sélectionnée (Supprimer_Ligne_Click)"
                                  className="text-red-700 hover:text-red-900 font-black text-[10px] leading-none px-0.5"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </td>
                          <td
                            className={`border border-gray-400 px-1.5 py-0.5 font-bold w-full min-w-[240px] ${
                              isArticleLocked ? 'bg-[#ffffcc]' : 'bg-white'
                            }`}
                            title={
                              isArticleLocked
                                ? 'Article verrouillé (CodeArticle.Locked = True car commandé)'
                                : 'Article modifiable'
                            }
                          >
                            {getArticleName(row.CodeArticle)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right font-bold bg-[#e4e4e4]">
                            {formatAmount(row.PrixUnitaireC)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right font-bold bg-[#e4e4e4]">
                            {row.QteTotal}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right font-bold bg-amber-100 text-red-800">
                            {row.TotRend}
                          </td>
                          <td className="border border-gray-400 p-0">
                            <input
                              type="number"
                              disabled={!isEditing}
                              value={row.RRecup || ''}
                              onChange={(e) =>
                                handleUpdateDetailRow(
                                  row.CodeArticle,
                                  'RRecup',
                                  parseInt(e.target.value) || 0
                                )
                              }
                              className="w-16 text-right px-1 py-0.5 bg-white font-bold outline-none"
                            />
                          </td>
                          <td className="border border-gray-400 p-0">
                            <input
                              type="number"
                              disabled={!isEditing}
                              value={row.RTeche || ''}
                              onChange={(e) =>
                                handleUpdateDetailRow(
                                  row.CodeArticle,
                                  'RTeche',
                                  parseInt(e.target.value) || 0
                                )
                              }
                              className="w-16 text-right px-1 py-0.5 bg-white font-bold outline-none"
                            />
                          </td>
                          <td className="border border-gray-400 p-0">
                            <input
                              type="number"
                              disabled={!isEditing}
                              value={row.RComer || ''}
                              onChange={(e) =>
                                handleUpdateDetailRow(
                                  row.CodeArticle,
                                  'RComer',
                                  parseInt(e.target.value) || 0
                                )
                              }
                              className="w-16 text-right px-1 py-0.5 bg-white font-bold outline-none"
                            />
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right bg-[#e4e4e4]">
                            {row.PU.toFixed(4)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right bg-[#e4e4e4]">
                            {row.PUNET.toFixed(4)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right bg-[#e4e4e4]">
                            {formatAmount(row.RemiseHTnew)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right font-bold bg-[#e4e4e4]">
                            {formatAmount(row.MntHT)}
                          </td>
                          <td className="border border-gray-400 px-1 py-0.5 text-right bg-[#e4e4e4]">
                            {formatAmount(row.RemiseHT)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* تذييل النموذج الفرعي PiedFormulaire2 (CAchat, CVent, marge) */}
              <div className="bg-[#5a6be6] text-white px-2 py-1 flex flex-wrap items-center justify-between gap-3 text-[11px] border-t border-gray-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Rist (3%):{' '}
                    <strong>
                      {formatAmount(computedRows.reduce((s, r) => s + r.R3, 0))} DH
                    </strong>
                  </span>
                  <span>
                    Promos:{' '}
                    <strong>{formatAmount(summary.promosttct)} DH</strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    CAchat:{' '}
                    <strong className="bg-white text-black px-1.5 py-0.5">
                      {formatAmount(summary.CAchatt)}
                    </strong>
                  </span>
                  <span>
                    CVent:{' '}
                    <strong className="bg-white text-black px-1.5 py-0.5">
                      {formatAmount(summary.CVentt)}
                    </strong>
                  </span>
                  <span>
                    marge:{' '}
                    <strong className="bg-yellow-300 text-black px-1.5 py-0.5">
                      {formatAmount(summary.margeBrute)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* 3. عنصر التبويبات السفلي CtlTab198 (Page238 | A | C) */}
            <div className="bg-[#c0c0c0] border-2 border-white border-r-gray-700 border-b-gray-700 p-2">
              <div className="flex gap-1 border-b border-gray-600 pb-1 mb-2">
                <button
                  type="button"
                  onClick={() => setActiveBottomTab('PAGE238')}
                  className={`px-3 py-0.5 font-bold border border-gray-700 ${
                    activeBottomTab === 'PAGE238'
                      ? 'bg-white text-black'
                      : 'bg-[#d4d0c8] text-gray-700'
                  }`}
                >
                  Page238 (Emballages & Consignation)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBottomTab('TAB_A')}
                  className={`px-3 py-0.5 font-bold border border-gray-700 ${
                    activeBottomTab === 'TAB_A'
                      ? 'bg-white text-black'
                      : 'bg-[#d4d0c8] text-gray-700'
                  }`}
                >
                  A (Synthèse TVA & HT)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBottomTab('TAB_C')}
                  className={`px-3 py-0.5 font-bold border border-gray-700 ${
                    activeBottomTab === 'TAB_C'
                      ? 'bg-white text-black'
                      : 'bg-[#d4d0c8] text-gray-700'
                  }`}
                >
                  C (TVA + Écart Emballage 2)
                </button>
              </div>

              {activeBottomTab === 'PAGE238' && (
                <div className="grid grid-cols-12 gap-3 items-start">
                  {/* جدول الأغلفة: المستلم (QteEmballage) مقابل المرتجع (QteEmballageR) والسعر (PrixEmballage) */}
                  <div className="col-span-12 md:col-span-7">
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-gray-300 text-black">
                          <th className="border border-gray-500 px-2 py-0.5 text-right">
                            Emballage
                          </th>
                          <th className="border border-gray-500 px-2 py-0.5 text-right">
                            Reçus (Qte)
                          </th>
                          <th className="border border-gray-500 px-2 py-0.5 text-right bg-yellow-200">
                            Rendus (QteR)
                          </th>
                          <th className="border border-gray-500 px-2 py-0.5 text-right">
                            Prix Unit.
                          </th>
                          <th className="border border-gray-500 px-2 py-0.5 text-right">
                            Écart Valeur
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {T02_EMBALLAGES_ACCESS.filter((e) => e.visibleInForm).map((emb) => {
                          const s = emb.slotIndex
                          const qteRecu = nz(
                            normalizedEntete[`QteEmballage${s}` as keyof T32ReceptionEntete] as number
                          )
                          const qteRendu = nz(
                            normalizedEntete[`QteEmballageR${s}` as keyof T32ReceptionEntete] as number
                          )
                          const prix = nz(
                            normalizedEntete[`PrixEmballage${s}` as keyof T32ReceptionEntete] as number,
                            emb.prixEmballage
                          )
                          const diffVal = (qteRecu - qteRendu) * prix

                          return (
                            <tr key={emb.codeEmballage} className="bg-white">
                              <td className="border border-gray-500 px-2 py-0.5 font-bold text-[#800000] text-right">
                                {emb.codeEmballage} — {emb.designation}
                              </td>
                              <td className="border border-gray-500 px-2 py-0.5 text-right font-bold bg-[#e4e4e4]">
                                {qteRecu}
                              </td>
                              <td className="border border-gray-500 p-0">
                                <input
                                  type="number"
                                  disabled={!isEditing}
                                  value={qteRendu || ''}
                                  onChange={(e) =>
                                    handleUpdateEmballageRendu(
                                      s,
                                      parseInt(e.target.value) || 0
                                    )
                                  }
                                  className="w-full text-right px-1.5 py-0.5 bg-white font-bold text-black outline-none"
                                />
                              </td>
                              <td className="border border-gray-500 px-2 py-0.5 text-right font-bold bg-[#e4e4e4]">
                                {formatAmount(prix)} DH
                              </td>
                              <td className="border border-gray-500 px-2 py-0.5 text-right font-bold bg-[#e4e4e4]">
                                {formatAmount(diffVal)} DH
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>

                    {/* مجاميع consigne / deconsignation / NetEmbal القياسية والبديلة (40 DH) */}
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="grid grid-cols-4 gap-2 items-center">
                        <span className="font-bold text-right">Net Embal (48 DH):</span>
                        <div className="bg-[#e4e4e4] border border-gray-600 px-2 py-0.5 text-right font-bold">
                          Cons: {formatAmount(summary.consigne)}
                        </div>
                        <div className="bg-[#e4e4e4] border border-gray-600 px-2 py-0.5 text-right font-bold">
                          Décons: {formatAmount(summary.deconsignation)}
                        </div>
                        <div className="bg-[#ffffcc] border border-gray-700 px-2 py-0.5 text-right font-bold text-blue-900">
                          Net: {formatAmount(summary.NetEmbal)} DH
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-2 items-center">
                        <span className="font-bold text-right">Net Embal (40 DH):</span>
                        <div className="bg-[#e4e4e4] border border-gray-600 px-2 py-0.5 text-right font-bold">
                          {formatAmount(summary.consigneAlt40)}
                        </div>
                        <div className="bg-[#e4e4e4] border border-gray-600 px-2 py-0.5 text-right font-bold">
                          {formatAmount(summary.deconsignationAlt40)}
                        </div>
                        <div className="bg-[#e4e4e4] border border-gray-700 px-2 py-0.5 text-right font-bold">
                          {formatAmount(summary.NetEmbalAlt40)} DH
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* المجاميع اليمنى في التبويب الأول: Total Brut, Remise, Total TTC */}
                  <div className="col-span-12 md:col-span-5 space-y-1.5 bg-[#d4d0c8] p-2 border border-gray-600">
                    <div className="flex items-center justify-between">
                      <label className="font-bold">Total Brut (Mntfacture):</label>
                      <input
                        type="text"
                        readOnly
                        value={`${formatAmount(normalizedEntete.Mntfacture || summary.NetFacture)} Dh`}
                        className="bg-white border border-gray-700 px-2 py-0.5 w-36 text-right font-bold text-[#333300]"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="font-bold">Remise (Mntremise):</label>
                      <input
                        type="text"
                        readOnly
                        value={`${formatAmount(normalizedEntete.Mntremise || summary.totalRemiseHT)} Dh`}
                        className="bg-white border border-gray-700 px-2 py-0.5 w-36 text-right font-bold text-[#333300]"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="font-bold">Total TTC (Mntfacture - Mntremise):</label>
                      <input
                        type="text"
                        readOnly
                        value={`${formatAmount(
                          (normalizedEntete.Mntfacture || summary.NetFacture) -
                            (normalizedEntete.Mntremise || summary.totalRemiseHT)
                        )} Dh`}
                        className="bg-white border border-gray-700 px-2 py-0.5 w-36 text-right font-bold text-[#333300]"
                      />
                    </div>
                    <div className="flex items-center justify-between border-t border-gray-500 pt-1">
                      <label className="font-bold text-blue-950">Total TTC (Texte178):</label>
                      <input
                        type="text"
                        readOnly
                        value={`${formatAmount(summary.Texte178)} Dh`}
                        className="bg-[#ffffcc] border border-gray-700 px-2 py-0.5 w-36 text-right font-bold text-black"
                      />
                    </div>
                  </div>
                </div>
              )}

              {(activeBottomTab === 'TAB_A' || activeBottomTab === 'TAB_C') && (
                <div className="grid grid-cols-12 gap-4 text-[11px]">
                  <div className="col-span-12 md:col-span-6 space-y-1">
                    <div className="grid grid-cols-3 gap-2 items-center">
                      <span className="font-bold text-right">Tva14%:</span>
                      <div className="bg-white border border-gray-600 px-2 py-0.5 text-right">
                        {formatAmount(summary.TVA14t)}
                      </div>
                      <div className="bg-white border border-gray-600 px-2 py-0.5 text-right font-bold">
                        {formatAmount(summary.montantTVA14)}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 items-center">
                      <span className="font-bold text-right">Tva20%:</span>
                      <div className="bg-white border border-gray-600 px-2 py-0.5 text-right">
                        {formatAmount(
                          activeBottomTab === 'TAB_C'
                            ? summary.TVA20T + summary.ecartEmballage2Value
                            : summary.TVA20T
                        )}
                      </div>
                      <div className="bg-white border border-gray-600 px-2 py-0.5 text-right font-bold">
                        {formatAmount(summary.montantTVA20)}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 items-center">
                      <span className="font-bold text-right">EXONERE:</span>
                      <div className="bg-white border border-gray-600 px-2 py-0.5 text-right">
                        {formatAmount(summary.TVA0t)}
                      </div>
                      <div></div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 items-center">
                      <span className="font-bold text-right">Total TVA:</span>
                      <div></div>
                      <div className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 text-right font-bold">
                        {formatAmount(summary.totalTVA)}
                      </div>
                    </div>
                  </div>

                  <div className="col-span-12 md:col-span-6 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold">TOTAL REMISE:</span>
                      <span className="bg-white border border-gray-600 px-3 py-0.5 w-36 text-right font-bold">
                        {formatAmount(summary.totalRemiseHT)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold">RT:</span>
                      <span className="bg-white border border-gray-600 px-3 py-0.5 w-36 text-right font-bold">
                        {formatAmount(summary.RTT)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold">Total brut HT:</span>
                      <span className="bg-white border border-gray-600 px-3 py-0.5 w-36 text-right font-bold">
                        {formatAmount(summary.totalBrutHT)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold">Total Net HT:</span>
                      <span className="bg-white border border-gray-600 px-3 py-0.5 w-36 text-right font-bold">
                        {formatAmount(summary.totalNetHT)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-blue-900">Total TTC...:</span>
                      <span className="bg-[#ffffcc] border border-gray-600 px-3 py-0.5 w-36 text-right font-bold text-blue-900">
                        {formatAmount(summary.totalTTC)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* القسم الأيمن (3 أعمدة): لوحة البحث المستقلة + تبويبا CtlTab264 */}
          <div className="col-span-12 lg:col-span-3 bg-[#c0c0c0] border-2 border-white border-r-gray-700 border-b-gray-700 p-1.5 flex flex-col justify-between">
            <div>
              {/* شريط البحث السريع المستقل (rech fac / rech com) */}
              <div className="bg-[#d4d0c8] border border-gray-600 p-1.5 mb-2 space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-slate-800 border-b border-gray-400 pb-0.5">
                  Recherche Rapide (Facture / BL)
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <label className="font-bold text-slate-900 text-[11px] whitespace-nowrap">
                    rech fac
                  </label>
                  <select
                    disabled={isEditing}
                    value={normalizedEntete.NFACTURE || ''}
                    onChange={(e) => {
                      const val = e.target.value
                      if (!val) return
                      const rec = allReceptions.find((r: any) => (r.entete?.NFACTURE || r.NFACTURE) === val)
                      if (rec) {
                        const ent = ((rec as any).entete || rec) as T32ReceptionEntete
                        const dts = ((rec as any).details || []) as T32ReceptionDetail[]
                        onChangeEntete?.(ent)
                        if (dts.length > 0) onChangeDetails?.(dts)
                        onSelectReception?.(ent.NCommande)
                      }
                    }}
                    className="bg-white disabled:bg-gray-200 border border-gray-700 shadow-inner px-1.5 py-0.5 w-full text-black text-xs font-semibold outline-none cursor-pointer"
                  >
                    <option value="">Sélectionner N° Facture...</option>
                    {allReceptions
                      .map((r: any) => ((r.entete || r) as T32ReceptionEntete))
                      .filter((ent) => ent.NFACTURE)
                      .map((ent, i) => (
                        <option key={`rf-${i}`} value={ent.NFACTURE}>
                          {ent.NFACTURE} ({formatDate(ent.Datecommande)})
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <label className="font-bold text-slate-900 text-[11px] whitespace-nowrap">
                    rech com
                  </label>
                  <select
                    disabled={isEditing}
                    value={normalizedEntete.NCommande || ''}
                    onChange={(e) => {
                      const val = e.target.value
                      if (!val) return
                      const rec = allReceptions.find((r: any) => (r.entete?.NCommande || r.NCommande) === val)
                      if (rec) {
                        const ent = ((rec as any).entete || rec) as T32ReceptionEntete
                        const dts = ((rec as any).details || []) as T32ReceptionDetail[]
                        onChangeEntete?.(ent)
                        if (dts.length > 0) onChangeDetails?.(dts)
                        onSelectReception?.(ent.NCommande)
                      }
                    }}
                    className="bg-white disabled:bg-gray-200 border border-gray-700 shadow-inner px-1.5 py-0.5 w-full text-black text-xs font-semibold outline-none cursor-pointer"
                  >
                    <option value="">Sélectionner N° Commande / BL...</option>
                    {allReceptions
                      .map((r: any) => ((r.entete || r) as T32ReceptionEntete))
                      .filter((ent) => ent.NCommande)
                      .map((ent, i) => (
                        <option key={`rc-${i}`} value={ent.NCommande}>
                          {ent.NCommande} ({formatDate(ent.Datecommande)})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* تبويبا Valider_ و Non Valider */}
              <div className="flex gap-1 mb-1">
                <button
                  type="button"
                  onClick={() => setActiveRightTab('NON_VALIDER')}
                  className={`flex-1 py-0.5 font-bold border border-gray-700 text-[11px] ${
                    activeRightTab === 'NON_VALIDER'
                      ? 'bg-yellow-300 text-black'
                      : 'bg-[#d4d0c8] text-gray-700'
                  }`}
                >
                  Non Valider
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRightTab('VALIDER')}
                  className={`flex-1 py-0.5 font-bold border border-gray-700 text-[11px] ${
                    activeRightTab === 'VALIDER'
                      ? 'bg-emerald-300 text-black'
                      : 'bg-[#d4d0c8] text-gray-700'
                  }`}
                >
                  Valider_
                </button>
              </div>

              <div className="bg-white border-2 border-gray-600 h-[360px] overflow-y-auto">
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-[#6b7be8] text-white">
                      <th className="border border-gray-300 px-1 py-0.5">NCommande</th>
                      <th className="border border-gray-300 px-1 py-0.5">NFACTURE</th>
                      <th className="border border-gray-300 px-1 py-0.5">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSideList.map((item, idx) => (
                      <tr
                        key={`side-rec-${item.NCommande || 'cmd'}-${item.NFACTURE || ''}-${idx}`}
                        onClick={() => {
                          if (isEditing) return
                          onSelectReception && onSelectReception(item.NCommande)
                        }}
                        className={`cursor-pointer hover:bg-yellow-100 border-b border-gray-200 ${
                          item.NCommande === normalizedEntete.NCommande
                            ? 'bg-yellow-200 font-bold'
                            : ''
                        }`}
                      >
                        <td className="border border-gray-300 px-1 py-0.5">{item.NCommande}</td>
                        <td className="border border-gray-300 px-1 py-0.5">{item.NFACTURE}</td>
                        <td className="border border-gray-300 px-1 py-0.5">{formatDate(item.Datecommande)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. تذييل النموذج PiedFormulaire2 (الأزرار + حقول TotalNet, Remise, PromosT, TotalValeur, Valider) */}
      <div className="bg-[#6b7be8] px-3 py-2 border-t-2 border-white space-y-2">
        {/* السطر الأول من التذييل: أزرار الإجراءات */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleModifierClick}
              disabled={isEditing}
              className={accessBtn}
            >
              Mise à Jour
            </button>
            <button type="button" disabled={isEditing} className={accessBtn}>
              <u>S</u>upprimer
            </button>
            <button
              type="button"
              onClick={handleValiderClick}
              disabled={!isEditing}
              className={accessBtn}
            >
              <u>V</u>alider
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={!isEditing}
              className={accessBtn}
            >
              A<u>n</u>nuler
            </button>
            <button
              type="button"
              onClick={handleFacturerClick}
              className={`${accessBtn} !text-red-700`}
            >
              Facturer
            </button>
            <button
              type="button"
              onClick={handleFacturer2Click}
              className={`${accessBtn} !text-red-700`}
            >
              Facturer2
            </button>
            <button
              type="button"
              onClick={() => setShowReportPreview(true)}
              className={accessBtn}
            >
              Imprimer Facture
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-white font-bold">
              <input
                type="checkbox"
                checked={Boolean(normalizedEntete.Valider)}
                onChange={(e) =>
                  onChangeEntete({ ...normalizedEntete, Valider: e.target.checked })
                }
              />
              Valider (Cocher236)
            </label>
          </div>
        </div>

        {/* السطر الثاني من التذييل: مقارنة القيم المحفوظة (*100) مع القيم المحسوبة الحية (0) */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-[#c0c0c0] p-1.5 border border-gray-700 text-[11px]">
          <div className="flex items-center justify-between gap-1">
            <span className="font-bold">TotalNet:</span>
            <div className="flex gap-1">
              <input
                readOnly
                value={Math.round(normalizedEntete.TotalNet || summary.totalNetHT * 100)}
                className="bg-white border border-gray-600 px-1 w-20 text-right"
              />
              <input
                readOnly
                value={Math.round(summary.totalNetHT)}
                className="bg-[#e4e4e4] border border-gray-600 px-1 w-20 text-right font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-1">
            <span className="font-bold">Remise:</span>
            <div className="flex gap-1">
              <input
                readOnly
                value={Math.round(normalizedEntete.Remise || summary.totalRemiseHT * 100)}
                className="bg-white border border-gray-600 px-1 w-20 text-right"
              />
              <input
                readOnly
                value={Math.round(summary.totalRemiseHT)}
                className="bg-[#e4e4e4] border border-gray-600 px-1 w-20 text-right font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-1">
            <span className="font-bold">PromosT:</span>
            <div className="flex gap-1">
              <input
                readOnly
                value={Math.round(normalizedEntete.PromosT || summary.promosttct * 100)}
                className="bg-white border border-gray-600 px-1 w-20 text-right"
              />
              <input
                readOnly
                value={Math.round(summary.promosttct)}
                className="bg-[#e4e4e4] border border-gray-600 px-1 w-20 text-right font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-1">
            <span className="font-bold">TotalValeur:</span>
            <div className="flex gap-1">
              <input
                readOnly
                value={Math.round(normalizedEntete.TotalValeur || summary.totalTTC * 100)}
                className="bg-white border border-gray-600 px-1 w-20 text-right"
              />
              <input
                readOnly
                value={Math.round(summary.totalTTC)}
                className="bg-[#e4e4e4] border border-gray-600 px-1 w-20 text-right font-bold"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 5. نافذة معاينة تقرير E34 Facture Reception (Imprimer_Click - صفحة 225) */}
      {showReportPreview && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-gray-800 max-w-4xl w-full p-6 text-black shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-4">
              <div>
                <h3 className="text-lg font-bold">
                  FACTURE RÉCEPTION — CENTRALE DANONE
                </h3>
                <p className="text-xs">
                  Fournisseur : <strong>{normalizedEntete.Codefournisseur}</strong> | Vendeur :{' '}
                  <strong>{normalizedEntete.CodeChauffeur}</strong>
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold">N° Commande : {normalizedEntete.NCommande}</p>
                <p className="font-bold">N° Facture : {normalizedEntete.NFACTURE}</p>
                <p className="text-xs">Date : {formatDate(normalizedEntete.Datecommande)}</p>
              </div>
            </div>

            <table className="w-full border-collapse border border-black text-xs mb-4">
              <thead>
                <tr className="bg-gray-200">
                  <th className="border border-black px-2 py-1 text-left">Article</th>
                  <th className="border border-black px-2 py-1 text-right">Qté Total</th>
                  <th className="border border-black px-2 py-1 text-right">Tot Rend</th>
                  <th className="border border-black px-2 py-1 text-right font-bold">Qté Nette</th>
                  <th className="border border-black px-2 py-1 text-right">PU Brut</th>
                  <th className="border border-black px-2 py-1 text-right">Remise HT</th>
                  <th className="border border-black px-2 py-1 text-right font-bold">Montant HT</th>
                </tr>
              </thead>
              <tbody>
                {computedRows.map((r, i) => (
                  <tr key={`comp-row-${r.CodeArticle || 'art'}-${i}`}>
                    <td className="border border-black px-2 py-1">
                      {getArticleName(r.CodeArticle)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right">{r.QteTotal}</td>
                    <td className="border border-black px-2 py-1 text-right">{r.TotRend}</td>
                    <td className="border border-black px-2 py-1 text-right font-bold">
                      {r.QteTotal - r.TotRend}
                    </td>
                    <td className="border border-black px-2 py-1 text-right">
                      {formatAmount(r.PrixUnitaireC)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right">
                      {formatAmount(r.RemiseHT)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-bold">
                      {formatAmount(r.MntHT)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-4 text-xs border-t-2 border-black pt-3">
              <div>
                <p>
                  <strong>Consignation Emballages :</strong> {formatAmount(summary.consigne)} DH
                </p>
                <p>
                  <strong>Déconsignation (Rendus) :</strong> {formatAmount(summary.deconsignation)}{' '}
                  DH
                </p>
                <p>
                  <strong>Net Emballages :</strong> {formatAmount(summary.NetEmbal)} DH
                </p>
              </div>
              <div className="text-right space-y-1">
                <p>
                  Total Brut HT : <strong>{formatAmount(summary.totalBrutHT)} DH</strong>
                </p>
                <p>
                  Total Remise HT : <strong>-{formatAmount(summary.totalRemiseHT)} DH</strong>
                </p>
                <p>
                  Total TVA : <strong>{formatAmount(summary.totalTVA)} DH</strong>
                </p>
                <p className="text-sm font-bold bg-yellow-100 inline-block px-2 py-1 border border-black">
                  NET À PAYER (NetFacture) : {formatAmount(summary.NetFacture)} DH
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-blue-700 text-white font-bold px-4 py-1.5"
              >
                🖨️ Imprimer Facture
              </button>
              <button
                type="button"
                onClick={() => setShowReportPreview(false)}
                className="bg-gray-300 text-black font-bold px-4 py-1.5 border border-black"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
