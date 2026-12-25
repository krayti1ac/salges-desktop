'use client'
import { getTourneesFromAgencies, resolveDisplayTournee, type TourneeItemFromAgency } from '@/lib/user-agencies'
import { getVendeursList, resolveEmballageDisplayAbbreviation, type VendeurRecord } from '@/lib/master-dropdowns'
import { useLiveEmballages, useLiveConsigneSlots } from '@/lib/use-live-master-data'

import React, { useState, useMemo, useEffect } from 'react'
import {
  T15CommandeEntete,
  T15CommandeDetail,
  T05_TOURNEES_CATALOG,
  T04_CHAUFFEURS_CATALOG,
  calculerRendusSynthese,
} from '@/lib/msAccessCommandesTourneesEngine'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import { toast } from 'sonner'
import {
  Printer,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  RotateCcw,
  CheckCircle2,
  FileCheck2,
  ExternalLink,
  Search,
  Calendar,
  Layers,
  ArrowLeft,
  X,
} from 'lucide-react'
import { F16SyntheseVentesPeriodeDialog } from '@/components/admin/F16SyntheseVentesPeriodeDialog'
import { saveRRecupCarryover } from '@/components/admin/F16ClotureVendeurAccessForm'
import { useLanguage } from '@/lib/context/LanguageContext'

interface F16RendusAccessFormProps {
  bonsList: T15CommandeEntete[]
  currentBonIndex: number
  onSelectBonIndex: (index: number) => void
  onUpdateBon: (updatedBon: T15CommandeEntete) => void
  onOpenF15Commandes?: () => void
  onPrintFacture?: () => void
  initialDisplayMode?: 'standard' | 'comptoir_express'
}

export function F16RendusAccessForm({
  bonsList,
  currentBonIndex,
  onSelectBonIndex,
  onUpdateBon,
  onOpenF15Commandes,
  onPrintFacture,
  initialDisplayMode = 'comptoir_express',
}: F16RendusAccessFormProps) {
  const { isAr } = useLanguage()
  const currentBon = bonsList[currentBonIndex] || bonsList[0]
  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() => getTourneesFromAgencies())
  const [vendeursList, setVendeursList] = useState<VendeurRecord[]>(() => getVendeursList())
  const liveEmballages = useLiveEmballages(false)
  const consigneSlots = useLiveConsigneSlots()

  // Mode d'affichage unifié : 'standard' (F16 classique) ou 'comptoir_express' (Comptoir 2030 : صندوق + حبة + شونج + لوحة الإبراء)
  const [displayMode, setDisplayMode] = useState<'standard' | 'comptoir_express'>(initialDisplayMode)
  const [showPrintDechargeA4, setShowPrintDechargeA4] = useState<boolean>(false)
  const [showSynthesePeriodeModal, setShowSynthesePeriodeModal] = useState<boolean>(false)

  React.useEffect(() => {
    const sync = () => {
      const list = getTourneesFromAgencies()
      if (list && list.length > 0) setTourneesList(list)
      setVendeursList(getVendeursList())
    }
    sync()
    window.addEventListener('salges_agences_updated', sync)
    window.addEventListener('salges_vendeurs_updated', sync)
    window.addEventListener('salges_users_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_agences_updated', sync)
      window.removeEventListener('salges_vendeurs_updated', sync)
      window.removeEventListener('salges_users_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  // Filtre d'affichage (VBA Commande17_Click / Commande67_Click : nz(QteTotal)+nz(RRecup)... <> 0)
  const [filterOnlyActive, setFilterOnlyActive] = useState<boolean>(true)
  const [selectedLineId, setSelectedLineId] = useState<string>('')
  const [modeMaj, setModeMaj] = useState<'Consultation' | 'Modification' | 'Création'>('Consultation')
  const [showFacturerConfirm, setShowFacturerConfirm] = useState<boolean>(false)
  const [isFacturingProgress, setIsFacturingProgress] = useState<boolean>(false)

  // Synthèse financière et emballages calculée en temps réel
  const synthese = useMemo(() => {
    return calculerRendusSynthese(currentBon)
  }, [currentBon])

  // Lignes affichées dans le sous-formulaire
  const displayedLines = useMemo(() => {
    const lines = currentBon?.lignes || []
    if (!filterOnlyActive) return lines
    return lines.filter(
      (l) =>
        (Number(l.qteTotal) || 0) !== 0 ||
        (Number(l.rRecup) || 0) !== 0 ||
        (Number(l.rComer) || 0) !== 0 ||
        (Number(l.rTech) || 0) !== 0 ||
        (Number(l.change) || 0) !== 0 ||
        (Number(l.qteCaisse) || 0) !== 0 ||
        (Number(l.qteUnite) || 0) !== 0
    )
  }, [currentBon?.lignes, filterOnlyActive])

  // Totaux calculés pour la décharge Comptoir 2030
  const comptoirTotals = (() => {
    const lines = currentBon?.lignes || []
    const totalRecupVal = lines.reduce((acc, l) => {
      const qte = (l.qteCaisse ? l.qteCaisse * (l.uniteEmballage || 1) : 0) + (l.qteUnite || 0) || (l.rRecup || 0)
      return acc + qte * (l.prixUnitaireC || 0)
    }, 0)

    const totalChangeVal = lines.reduce((acc, l) => {
      const chg = l.change || l.rTech || 0
      return acc + chg * (l.prixUnitaireC || 0)
    }, 0)

    const factureNador = currentBon?.factureNador ?? currentBon?.mntArt ?? synthese.totalChargement
    const factureMeknes = currentBon?.factureMeknes ?? 0

    const flouss = currentBon?.flouss ?? Math.max(0, factureNador - totalRecupVal - totalChangeVal)
    const sortie = currentBon?.sortie ?? 0
    const gawoil = currentBon?.gawoil ?? 0
    const farran = currentBon?.farran ?? 0
    const avance = currentBon?.avance ?? 0

    const totalDecharge = totalRecupVal + totalChangeVal + flouss + sortie + gawoil + farran + avance
    const reste = totalDecharge - factureNador - factureMeknes
    const tauxChangePct = factureNador > 0 ? Number(((totalChangeVal / factureNador) * 100).toFixed(2)) : 0

    return {
      totalRecupVal,
      totalChangeVal,
      factureNador,
      factureMeknes,
      flouss,
      sortie,
      gawoil,
      farran,
      avance,
      totalDecharge,
      reste,
      tauxChangePct,
      pchangeAutorise: currentBon?.pchangeAutorise ?? 2.0,
    }
  })()

  // Mise à jour d'un champ d'une ligne (Mode standard F16)
  const handleUpdateLine = (lineId: string, field: 'rRecup' | 'rComer' | 'prixUnitaireR', rawVal: string) => {
    const val = Math.max(0, parseFloat(rawVal) || 0)
    const updatedLignes = currentBon.lignes.map((line) => {
      if (line.id !== lineId) return line

      const nextLine: T15CommandeDetail = { ...line }
      if (field === 'rRecup') nextLine.rRecup = val
      if (field === 'rComer') nextLine.rComer = val
      if (field === 'prixUnitaireR') nextLine.prixUnitaireR = val

      const totRend = (nextLine.rRecup || 0) + (nextLine.rComer || 0) + (nextLine.rTech || 0)
      const puR = nextLine.prixUnitaireR ?? nextLine.prixUnitaireC
      const vTotRend = Number((totRend * puR).toFixed(2))
      const recupVal = Number(((nextLine.rRecup || 0) * nextLine.prixUnitaireC).toFixed(2))

      return {
        ...nextLine,
        totRend,
        vTotRend,
        recupVal,
        modifie: true,
      }
    })

    onUpdateBon({
      ...currentBon,
      lignes: updatedLignes,
    })
  }

  // Mise à jour d'une cellule Comptoir 2030 (صندوق, حبة, شونج)
  const handleUpdateCellComptoir = (
    lineId: string,
    field: 'qteCaisse' | 'qteUnite' | 'change',
    rawVal: string
  ) => {
    const val = Math.max(0, parseInt(rawVal, 10) || 0)

    const updatedLignes = currentBon.lignes.map((line) => {
      if (line.id !== lineId) return line

      const nextLine: T15CommandeDetail = { ...line }
      if (field === 'qteCaisse') nextLine.qteCaisse = val
      if (field === 'qteUnite') nextLine.qteUnite = val
      if (field === 'change') {
        nextLine.change = val
        nextLine.rTech = val // Synchronisation automatique avec rTech existant dans SALGES !
      }

      // Synchronisation automatique de rRecup avec la formule officielle : (Caisses * unité) + Unités
      const unite = Math.max(1, nextLine.uniteEmballage || 1)
      const qteC = nextLine.qteCaisse || 0
      const qteU = nextLine.qteUnite || 0
      nextLine.rRecup = qteC * unite + qteU

      const totRend = (nextLine.rRecup || 0) + (nextLine.rComer || 0) + (nextLine.rTech || 0)
      const puR = nextLine.prixUnitaireR ?? nextLine.prixUnitaireC
      const vTotRend = Number((totRend * puR).toFixed(2))
      const recupVal = Number(((nextLine.rRecup || 0) * nextLine.prixUnitaireC).toFixed(2))

      return {
        ...nextLine,
        totRend,
        vTotRend,
        recupVal,
        modifie: true,
      }
    })

    onUpdateBon({
      ...currentBon,
      lignes: updatedLignes,
    })
  }

  // Mise à jour d'un champ de la décharge financière (flouss, sortie, gawoil, farran, avance)
  const handleUpdateDechargeField = (
    field: 'flouss' | 'sortie' | 'gawoil' | 'farran' | 'avance' | 'factureMeknes',
    rawVal: string
  ) => {
    const val = parseFloat(rawVal) || 0
    onUpdateBon({
      ...currentBon,
      [field]: val,
    })
  }

  // Gestion des emballages retour
  const handleUpdateEmballageRetour = (slot: number, valStr: string) => {
    const val = Math.max(0, parseInt(valStr, 10) || 0)
    const updated = { ...currentBon }

    if (slot === 1) updated.vEmballageR1 = val
    else if (slot === 2) updated.vEmballageR2 = val
    else if (slot === 3) updated.vEmballageR3 = val
    else if (slot === 4) updated.vEmballageR4 = val
    else if (slot === 5) updated.vEmballageR5 = val
    else if (slot === 6) updated.vEmballageR6 = val
    else if (slot === 7) updated.vEmballageR7 = val

    onUpdateBon(updated)
  }

  // Exécution de l'action Facturer
  const handleFacturerConfirm = () => {
    setIsFacturingProgress(true)
    setTimeout(() => {
      setIsFacturingProgress(false)
      setShowFacturerConfirm(false)
      onUpdateBon({
        ...currentBon,
        afacturer: true,
        valider: true,
      })

      const healthyArticles = (currentBon.lignes || [])
        .map((l) => {
          const unit = Math.max(1, Number(l.uniteEmballage) || 1)
          const qteRecup =
            (l.qteCaisse ? l.qteCaisse * unit : 0) + (l.qteUnite || 0) || (l.rRecup || 0)
          if (qteRecup <= 0) return null
          return {
            codeProduit: l.codeArticle,
            nomProduit: l.article,
            qteCaisse: Math.floor(qteRecup / unit),
            qteUnite: qteRecup % unit,
            qteTotal: qteRecup,
            prixUnitaireDH: Number(l.prixUnitaireC || 0),
            prixTotalDH: Number((qteRecup * Number(l.prixUnitaireC || 0)).toFixed(2)),
          }
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)

      if (healthyArticles.length > 0) {
        saveRRecupCarryover({
          vendeurCode: currentBon.codeChauffeur || currentBon.codeTournee,
          vendeurNom: currentBon.vendeurLabel || currentBon.tourneeLabel || currentBon.codeChauffeur,
          dateCloture: currentBon.dateCommande,
          numeroCommande: currentBon.nCommande,
          totalValeurDH: Number(
            healthyArticles.reduce((acc, a) => acc + a.prixTotalDH, 0).toFixed(2)
          ),
          articles: healthyArticles,
          timestamp: Date.now(),
        })
      }

      toast.success(
        `Facturation Terminée avec succès pour le Bon N° ${currentBon.nCommande} !\nRequêtes R16 / R98 exécutées.`,
        { duration: 4000 }
      )
    }, 900)
  }

  // Formatage monétaire
  const fmt = (num: number | undefined) => {
    const n = num ?? 0
    return (
      n
        .toFixed(2)
        .replace('.', ',')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' DH'
    )
  }

  const fmtDec = (num: number | undefined) => {
    const n = num ?? 0
    return n.toFixed(2).replace('.', ',')
  }

  // =========================================================================
  // VUE IMPRESSION A4 : ÉTAT DÉCHARGE VENDEUR (CAPTURE 2)
  // =========================================================================
  if (showPrintDechargeA4) {
    return (
      <div className="min-h-screen bg-neutral-100 p-4 print:p-0 print:bg-white text-black font-sans">
        <div className="max-w-4xl mx-auto mb-3 bg-white p-2.5 rounded-lg shadow-sm border border-neutral-300 flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setShowPrintDechargeA4(false)}
            className="flex items-center gap-1.5 px-3 py-1 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-medium rounded text-xs cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour à la saisie</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPrintDechargeA4(false)}
              className="p-1 text-neutral-500 hover:text-neutral-800 rounded hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Feuille A4 reproduction exacte Capture 2 */}
        <div className="max-w-4xl mx-auto bg-white p-6 border border-neutral-300 shadow-md print:shadow-none print:border-none print:p-1 text-black font-sans">
          <div className="flex justify-between items-start mb-3 border-b border-black pb-2">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold">{currentBon.dateCommande}</div>
              <div className="text-[11px] text-gray-700">FACHROU AYOUB</div>
              <div className="text-[10px] text-gray-500">10:45:51 / Dépositaire Nador</div>
            </div>

            <div className="text-center">
              <div className="text-xs text-red-600 font-bold">{isAr ? 'التاريخ' : 'Date'}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'من طرف' : 'Traité par'}</div>
              <div className="text-lg font-black tracking-wide">
                {currentBon.vendeurLabel || currentBon.codeChauffeur}
              </div>
              <div className="text-[10px] text-gray-600 font-mono">
                {isAr ? 'HICHAM SALTAN طبع' : 'Imprimé par HICHAM SALTAN'}
              </div>
            </div>

            <div className="text-right space-y-1">
              <div className="text-xs font-mono font-bold">{currentBon.nCommande}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'رقم' : 'N°'}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'البائع' : 'Vendeur'}</div>
            </div>
          </div>

          <table className="w-full text-[11px] border-collapse border border-black font-mono">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-center font-bold">
                <th className="py-1 px-1 border-r border-black w-20">{isAr ? 'الواجب' : 'Montant'}</th>
                <th className="py-1 px-1 border-r border-black w-14">{isAr ? 'الثمن' : 'P.U'}</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'العدد' : 'Qté Tot'}</th>
                <th className="py-1 px-1 border-r border-black w-12 bg-amber-50">{isAr ? 'الشونج' : 'Change'}</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'الحبة' : 'Unité'}</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'الصندوق' : 'Caisse'}</th>
                <th className={`py-1 px-2 ${isAr ? 'text-right' : 'text-left'}`}>{isAr ? 'بيان' : 'Désignation'}</th>
              </tr>
            </thead>
            <tbody>
              {currentBon.lignes.map((l) => {
                const qteTotalLigne = (l.qteCaisse ? l.qteCaisse * (l.uniteEmballage || 1) : 0) + (l.qteUnite || 0) || (l.rRecup || 0)
                const chg = l.change || l.rTech || 0
                const prixLigne = Math.round(qteTotalLigne * (l.prixUnitaireC || 0))
                return (
                  <tr key={l.id} className="border-b border-gray-300">
                    <td className="py-0.5 px-1 border-r border-black text-right font-bold">
                      {prixLigne > 0 ? prixLigne.toLocaleString('fr-FR') : ''}
                    </td>
                    <td className="py-0.5 px-1 border-r border-black text-right">{l.prixUnitaireC}</td>
                    <td className="py-0.5 px-1 border-r border-black text-center">
                      {qteTotalLigne > 0 ? qteTotalLigne : ''}
                    </td>
                    <td className="py-0.5 px-1 border-r border-black text-center bg-amber-50/70 font-bold">
                      {chg > 0 ? chg : ''}
                    </td>
                    <td className="py-0.5 px-1 border-r border-black text-center">
                      {(l.qteUnite || 0) > 0 ? l.qteUnite : ''}
                    </td>
                    <td className="py-0.5 px-1 border-r border-black text-center">
                      {(l.qteCaisse || 0) > 0 ? l.qteCaisse : ''}
                    </td>
                    <td className={`py-0.5 px-2 ${isAr ? 'text-right' : 'text-left'} font-sans font-medium text-[11px]`}>
                      <span className="font-bold text-gray-900">{l.article}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div className="mt-4 grid grid-cols-2 gap-4 text-xs font-mono">
            <div className="border border-black p-2 space-y-1">
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{comptoirTotals.totalRecupVal.toLocaleString('fr-FR')}</span>
                <span className="font-sans font-bold">{isAr ? 'المجموع' : 'Total'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{comptoirTotals.flouss.toLocaleString('fr-FR')}</span>
                <span className="font-sans font-bold">{isAr ? 'فلوس' : 'Espèces'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{comptoirTotals.totalRecupVal.toLocaleString('fr-FR')}</span>
                <span className="font-sans font-bold">{isAr ? 'السلعة' : 'Marchandise'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-bold">{comptoirTotals.totalChangeVal.toLocaleString('fr-FR')}</span>
                <span className="text-[10px] text-gray-600">{comptoirTotals.tauxChangePct.toFixed(2)}%</span>
                <span className="font-sans font-bold">{isAr ? 'شونج' : 'Change'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="border border-black p-2 space-y-1 text-xs">
                <div className="flex justify-between border-b border-gray-300 pb-0.5">
                  <span className="font-bold">{comptoirTotals.totalDecharge.toLocaleString('fr-FR')}</span>
                  <span className="font-sans font-bold">{isAr ? 'المجموع' : 'Total'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">{comptoirTotals.factureNador.toLocaleString('fr-FR')}</span>
                  <span className="font-sans font-bold">{isAr ? 'فاتورة الناظور' : 'Facture Nador'}</span>
                </div>
              </div>

              <div
                className={`border-2 p-2 text-center text-lg font-black ${
                  comptoirTotals.reste < 0
                    ? 'border-black text-black bg-neutral-200'
                    : 'border-emerald-700 text-emerald-800'
                }`}
              >
                {comptoirTotals.reste < 0
                  ? `- ${Math.abs(comptoirTotals.reste).toLocaleString('fr-FR')}`
                  : `+ ${comptoirTotals.reste.toLocaleString('fr-FR')}`}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VUE PRINCIPALE UNIFIÉE (F16 + COMPTOIR 2030)
  // =========================================================================
  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans text-xs select-none border-2 border-white shadow-xl w-full lg:min-w-[980px]">
      {/* 1. BARRE DE TITRE & SÉLECTEUR DE MODE UNIFIÉ */}
      <div className="bg-[#2e4be2] text-white px-3 py-1 flex items-center justify-between border-b border-[#1b34a6] shadow-sm">
        <div className="flex items-center gap-3">
          <span className="font-extrabold text-sm sm:text-base tracking-wide font-sans drop-shadow-xs">
            Rendus Et Décharge Agence
          </span>

          {/* Sélecteur de mode pour éviter toute duplication */}
          <div className="flex items-center bg-[#1b34a6] p-0.5 rounded border border-blue-300">
            <button
              type="button"
              onClick={() => setDisplayMode('comptoir_express')}
              className={`px-2 py-0.5 font-bold rounded-xs transition-colors cursor-pointer text-xs ${
                displayMode === 'comptoir_express'
                  ? 'bg-amber-400 text-black shadow-xs'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              {isAr
                ? '💼 وضع إبراء البائع (صندوق + حبة + شونج)'
                : '💼 Mode Décharge Vendeur (Caisse + Unité + Change)'}
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('standard')}
              className={`px-2 py-0.5 font-bold rounded-xs transition-colors cursor-pointer text-xs ${
                displayMode === 'standard'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              📋 Mode Rendus Standard
            </button>
          </div>
        </div>

        {/* Actions Période & Filtre */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrintDechargeA4(true)}
            className="px-2.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-none shadow-sm cursor-pointer flex items-center gap-1 border border-emerald-400"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Décharge A4</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSynthesePeriodeModal(true)}
            className="px-2.5 py-0.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-none shadow-sm cursor-pointer flex items-center gap-1 border border-indigo-400"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Synthèse Manques Période</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterOnlyActive(!filterOnlyActive)}
            className="px-2.5 py-0.5 bg-[#2e4be2] hover:bg-[#243cb8] border border-white text-white font-bold rounded-none shadow-sm cursor-pointer"
          >
            {filterOnlyActive ? 'Afficher Tous' : 'Filtrer Actifs'}
          </button>
        </div>
      </div>

      {/* 1.5 BARRE DE RECHERCHE RAPIDE INDÉPENDANTE (N° Bon) */}
      <div className="bg-[#eef2f6] border-b border-gray-400 px-3 py-1.5 flex items-center justify-between gap-2 text-slate-900">
        <div className="flex items-center gap-2">
          <span className="font-bold text-xs text-slate-800">Recherche N° Bon :</span>
          <select
            value={currentBonIndex}
            onChange={(e) => onSelectBonIndex(Number(e.target.value))}
            aria-label="Sélectionner un bon de commande"
            className="bg-white text-black font-bold px-2 py-0.5 border border-gray-600 rounded-none text-xs focus:outline-none shadow-inner min-w-[280px]"
          >
            {bonsList.map((b, idx) => (
              <option key={`${b.nCommande}-${idx}`} value={idx}>
                {b.nCommande} - {b.tourneeLabel} ({b.dateCommande})
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] font-mono text-slate-600">
          {bonsList.length} bon(s) disponible(s)
        </span>
      </div>

      {/* 2. EN-TÊTE : N° Bon, Tournée, Vendeur, Véhicule, Date */}
      <div className="bg-[#c0c0c0] p-2.5 border-b border-gray-400 space-y-1.5 text-slate-900">
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-3 flex items-center gap-1.5">
            <label className="w-16 text-right font-bold text-slate-800">N° Bon :</label>
            <input
              type="text"
              readOnly
              value={currentBon.nCommande}
              className="flex-1 bg-white border border-gray-600 px-2 py-0.5 font-bold font-mono text-slate-900 shadow-inner"
            />
          </div>

          <div className="col-span-5 flex items-center gap-1.5">
            <label className="w-16 text-right font-bold text-slate-800">Agence :</label>
            <select
              value={currentBon.codeTournee}
              onChange={(e) => {
                const resolved = resolveDisplayTournee(e.target.value)
                onUpdateBon({
                  ...currentBon,
                  codeTournee: resolved.codeTournee,
                  tourneeLabel: resolved.tourneeLabel,
                  typtrn: resolved.typtrn,
                  codeChauffeur: resolved.chauffeurCode,
                  vendeurLabel: resolved.tourneeLabel,
                })
              }}
              className="flex-1 bg-white border border-gray-600 px-1.5 py-0.5 font-bold text-slate-900 shadow-inner"
            >
              {tourneesList.map((t) => (
                <option key={t.codeTournee} value={t.codeTournee}>
                  {t.tournee}
                </option>
              ))}
              {currentBon.codeTournee && !tourneesList.some((t) => t.codeTournee === currentBon.codeTournee) && (
                <option value={currentBon.codeTournee}>{currentBon.codeTournee} (Archivé)</option>
              )}
            </select>
          </div>

          <div className="col-span-4 flex items-center gap-1.5">
            <label className="w-16 text-right font-bold text-slate-800">Véhicule :</label>
            <input
              type="text"
              value={currentBon.codeVehicule}
              onChange={(e) => onUpdateBon({ ...currentBon, codeVehicule: e.target.value })}
              className="w-28 bg-white border border-gray-600 px-2 py-0.5 font-bold text-slate-900 shadow-inner"
            />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-3 flex items-center gap-1.5">
            <label className="w-20 text-right font-bold text-slate-800">Date Commande :</label>
            <input
              type="text"
              value={currentBon.dateCommande}
              onChange={(e) => onUpdateBon({ ...currentBon, dateCommande: e.target.value })}
              className="flex-1 bg-white border border-gray-600 px-2 py-0.5 font-bold text-slate-900 shadow-inner"
            />
          </div>

          <div className="col-span-5 flex items-center gap-1.5">
            <label className="w-16 text-right font-bold text-slate-800">Vendeur :</label>
            <select
              value={currentBon.codeChauffeur}
              onChange={(e) => {
                const found = vendeursList.find(
                  (c) => c.code === e.target.value || c.displayLabel === e.target.value
                )
                if (found) {
                  onUpdateBon({
                    ...currentBon,
                    codeChauffeur: found.code || '',
                    vendeurLabel: found.displayLabel,
                  })
                }
              }}
              className="flex-1 bg-white border border-gray-600 px-1.5 py-0.5 font-bold text-[#b70000] shadow-inner"
            >
              {vendeursList.map((c) => (
                <option key={c.id} value={c.code || c.displayLabel} className="text-[#b70000] font-bold">
                  {c.displayLabel}
                </option>
              ))}
              {currentBon.codeChauffeur && !vendeursList.some((c) => (c.code || c.displayLabel) === currentBon.codeChauffeur) && (
                <option value={currentBon.codeChauffeur} className="text-[#b70000] font-bold">
                  {currentBon.vendeurLabel || `${currentBon.codeChauffeur} (Archivé)`}
                </option>
              )}
            </select>
          </div>

          <div className="col-span-4 flex items-center gap-2 pl-2">
            <span className="font-bold text-slate-800">Facturé :</span>
            <input
              type="checkbox"
              checked={Boolean(currentBon.afacturer)}
              onChange={(e) => onUpdateBon({ ...currentBon, afacturer: e.target.checked })}
              className="w-4 h-4 cursor-pointer accent-blue-600"
            />
            {currentBon.afacturer && (
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-400">
                Facturée
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. CORPS DU FORMULAIRE : GAUCHE (GRILLE) + DROITE (DÉCHARGE FINANCIÈRE SI MODE COMPTOIR) */}
      <div className="flex-1 flex flex-col lg:flex-row gap-2 p-2 bg-[#d4d0c8]">
        {/* GRILLE DES RETOURS */}
        <div className="flex-1 bg-white border-2 border-gray-700 shadow-inner overflow-auto max-h-[460px]">
          {displayMode === 'comptoir_express' ? (
            /* ========================================================================= */
            /* MODE COMPTOIR 2030 : صندوق + حبة + شونج (FOND JAUNE) + واجب (CAPTURE 1)    */
            /* ========================================================================= */
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#3a54e6] text-white border-b border-gray-700 font-bold text-center">
                <tr>
                  <th className="w-20 p-1 border-r border-blue-400">{isAr ? 'واجب' : 'Montant'}</th>
                  <th className="w-14 p-1 border-r border-blue-400">{isAr ? 'ثمن' : 'P.U'}</th>
                  <th className="w-12 p-1 border-r border-blue-400">{isAr ? 'عدد' : 'Qté Tot'}</th>
                  <th className="w-14 p-1 border-r border-blue-400 bg-amber-300 text-black font-black">
                    {isAr ? 'شونج' : 'Change'}
                  </th>
                  <th className="w-12 p-1 border-r border-blue-400">{isAr ? 'حبة' : 'Unité'}</th>
                  <th className="w-12 p-1 border-r border-blue-400">{isAr ? 'صندوق' : 'Caisse'}</th>
                  <th className={`p-1 ${isAr ? 'text-right pr-2' : 'text-left pl-2'} border-r border-blue-400`}>
                    {isAr ? 'بيان' : 'Désignation'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300 font-mono text-[11px]">
                {displayedLines.map((line) => {
                  const qteTotalLigne =
                    (line.qteCaisse ? line.qteCaisse * (line.uniteEmballage || 1) : 0) + (line.qteUnite || 0) ||
                    (line.rRecup || 0)
                  const chg = line.change ?? line.rTech ?? 0
                  const prixLigne = Math.round(qteTotalLigne * (line.prixUnitaireC || 0))

                  return (
                    <tr key={line.id} className="hover:bg-amber-50/40">
                      {/* واجب (Prix calculé) */}
                      <td className="p-0.5 border-r border-gray-300 text-right font-bold text-slate-900 bg-slate-50">
                        {prixLigne > 0 ? prixLigne.toLocaleString('fr-FR') : ''}
                      </td>

                      {/* ثمن (Prix unitaire) */}
                      <td className="p-0.5 border-r border-gray-300 text-right text-gray-700">
                        {line.prixUnitaireC}
                      </td>

                      {/* عدد (Total unités) */}
                      <td className="p-0.5 border-r border-gray-300 text-center font-bold text-blue-900 bg-blue-50/40">
                        {qteTotalLigne > 0 ? qteTotalLigne : ''}
                      </td>

                      {/* شونج (Périmés / fond jaune) */}
                      <td className="p-0.5 border-r border-gray-300 text-center bg-[#ffff80] font-bold">
                        <input
                          type="number"
                          min={0}
                          value={chg || ''}
                          placeholder=""
                          onChange={(e) => handleUpdateCellComptoir(line.id, 'change', e.target.value)}
                          className="w-full bg-transparent text-center font-bold text-black focus:outline-none"
                        />
                      </td>

                      {/* حبة (Unités individuelles) */}
                      <td className="p-0.5 border-r border-gray-300 text-center">
                        <input
                          type="number"
                          min={0}
                          value={line.qteUnite || ''}
                          placeholder=""
                          onChange={(e) => handleUpdateCellComptoir(line.id, 'qteUnite', e.target.value)}
                          className="w-full bg-transparent text-center font-medium text-black focus:outline-none"
                        />
                      </td>

                      {/* صندوق (Caisses / cartons) */}
                      <td className="p-0.5 border-r border-gray-300 text-center">
                        <input
                          type="number"
                          min={0}
                          value={line.qteCaisse || ''}
                          placeholder=""
                          onChange={(e) => handleUpdateCellComptoir(line.id, 'qteCaisse', e.target.value)}
                          className="w-full bg-transparent text-center font-bold text-black focus:outline-none"
                        />
                      </td>

                      {/* بيان (Article) */}
                      <td className="p-1 border-r border-gray-300 text-right font-sans font-semibold text-slate-900 truncate">
                        {line.article}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            /* ========================================================================= */
            /* MODE STANDARD F16 : 10 COLONNES CLASSIQUES ACCESS                         */
            /* ========================================================================= */
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#3a54e6] text-white border-b border-gray-700">
                <tr>
                  <th className="w-7 p-1 text-center border-r border-blue-400 font-bold">⬆</th>
                  <th className="p-1.5 text-left border-r border-blue-400 font-bold min-w-[200px]">Article</th>
                  <th className="w-16 p-1 text-center border-r border-blue-400 font-bold">Emballage</th>
                  <th className="w-20 p-1 text-right border-r border-blue-400 font-bold pr-2">ommande</th>
                  <th className="w-18 p-1 text-right border-r border-blue-400 font-bold pr-2">Prix Cde</th>
                  <th className="w-20 p-1 text-right border-r border-blue-400 font-bold pr-1">R.Recup</th>
                  <th className="w-20 p-1 text-right border-r border-blue-400 font-bold pr-1">R.Comer</th>
                  <th className="w-18 p-1 text-right border-r border-blue-400 font-bold pr-2">R.Total</th>
                  <th className="w-18 p-1 text-right border-r border-blue-400 font-bold pr-2">Prix rendu</th>
                  <th className="w-22 p-1 text-right font-bold pr-2">V.Rendus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300">
                {displayedLines.map((line) => {
                  const isSelected = selectedLineId === line.id
                  const puR = line.prixUnitaireR ?? line.prixUnitaireC

                  return (
                    <tr
                      key={line.id}
                      onClick={() => setSelectedLineId(line.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#d8e2ff]' : 'hover:bg-slate-100 bg-white'
                      }`}
                    >
                      <td className="w-7 text-center font-bold text-black border-r border-gray-300 bg-[#e0e0e0] select-none">
                        {isSelected ? '▶' : ''}
                      </td>
                      <td className="p-1 border-r border-gray-300 font-semibold text-slate-900 truncate">
                        {line.article}
                      </td>
                      <td
                        title={line.codeEmballage || 'CASI'}
                        className="p-1 text-center border-r border-gray-300 text-slate-700 font-medium"
                      >
                        {resolveEmballageDisplayAbbreviation(line.codeEmballage || 'CASI', liveEmballages)}
                      </td>
                      <td className="p-1 text-right border-r border-gray-300 font-bold font-mono text-slate-900 pr-2">
                        {line.qteTotal}
                      </td>
                      <td className="p-1 text-right border-r border-gray-300 font-mono text-slate-800 pr-2">
                        {fmtDec(line.prixUnitaireC)}
                      </td>
                      <td className="p-0.5 border-r border-gray-300 text-right">
                        <input
                          type="number"
                          min={0}
                          value={line.rRecup || ''}
                          placeholder="0"
                          onChange={(e) => handleUpdateLine(line.id, 'rRecup', e.target.value)}
                          className="w-full bg-white border border-gray-400 font-bold font-mono text-right px-1.5 py-0.5 text-slate-900 focus:bg-amber-50 focus:outline-none"
                        />
                      </td>
                      <td className="p-0.5 border-r border-gray-300 text-right">
                        <input
                          type="number"
                          min={0}
                          value={line.rComer || ''}
                          placeholder="0"
                          onChange={(e) => handleUpdateLine(line.id, 'rComer', e.target.value)}
                          className="w-full bg-white border border-gray-400 font-bold font-mono text-right px-1.5 py-0.5 text-slate-900 focus:bg-amber-50 focus:outline-none"
                        />
                      </td>
                      <td className="p-1 text-right border-r border-gray-300 font-bold font-mono text-slate-900 pr-2">
                        {line.totRend || 0}
                      </td>
                      <td className="p-1 text-right border-r border-gray-300 font-mono text-slate-800 pr-2">
                        {fmtDec(puR)}
                      </td>
                      <td className="p-1 text-right font-bold font-mono text-slate-900 pr-2 bg-slate-50">
                        {fmtDec(line.vTotRend)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* PANNEAU DROIT : DÉCHARGE FINANCIÈRE VENDEUR (COMPTOIR 2030 - CAPTURE 1) */}
        {displayMode === 'comptoir_express' && (
          <div className="w-full lg:w-80 bg-[#ece9d8] border border-[#808080] p-2.5 space-y-2 text-xs shrink-0">
            {/* A PAYé */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="number"
                value={comptoirTotals.flouss || ''}
                onChange={(e) => handleUpdateDechargeField('flouss', e.target.value)}
                className="flex-1 px-2 py-0.5 bg-black text-white font-mono font-black text-sm text-right focus:outline-none"
              />
              <label className="w-24 text-left font-bold text-black">A PAYé</label>
            </div>

            {/* RECUPERé */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                readOnly
                value={comptoirTotals.totalRecupVal.toLocaleString('fr-FR')}
                className="flex-1 px-2 py-0.5 bg-[#d4d0c8] text-black font-mono font-bold text-right"
              />
              <label className="w-24 text-left font-bold text-gray-800">RECUPERé</label>
            </div>

            {/* Change */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 flex items-center bg-[#ffff80] px-1 border border-gray-400">
                <input
                  type="text"
                  readOnly
                  value={comptoirTotals.totalChangeVal.toLocaleString('fr-FR')}
                  className="flex-1 bg-transparent text-black font-mono font-bold text-right"
                />
                <span className="text-[10px] text-amber-900 font-bold ml-1">
                  ({comptoirTotals.tauxChangePct.toFixed(2)}%)
                </span>
              </div>
              <label className="w-24 text-left font-bold text-gray-800">Change</label>
            </div>

            <div className="border-t border-gray-400 my-1"></div>

            {/* SORTIE */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="number"
                value={comptoirTotals.sortie || ''}
                placeholder="0"
                onChange={(e) => handleUpdateDechargeField('sortie', e.target.value)}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-bold text-right focus:outline-none"
              />
              <label className="w-24 text-left font-bold text-black">SORTIE</label>
            </div>

            {/* GASOIL */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="number"
                value={comptoirTotals.gawoil || ''}
                placeholder="0"
                onChange={(e) => handleUpdateDechargeField('gawoil', e.target.value)}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-bold text-right focus:outline-none"
              />
              <label className="w-24 text-left font-bold text-black">GASOIL</label>
            </div>

            {/* Remise Clients */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="number"
                value={comptoirTotals.farran || ''}
                placeholder="0"
                onChange={(e) => handleUpdateDechargeField('farran', e.target.value)}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-bold text-right focus:outline-none"
              />
              <label className="w-24 text-left font-bold text-black">Remise Clients</label>
            </div>

            {/* AVANCE */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="number"
                value={comptoirTotals.avance || ''}
                placeholder="0"
                onChange={(e) => handleUpdateDechargeField('avance', e.target.value)}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-bold text-right focus:outline-none"
              />
              <label className="w-24 text-left font-bold text-black">AVANCE:</label>
            </div>

            <div className="border-t-2 border-black my-1"></div>

            {/* TOTAL */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                readOnly
                value={comptoirTotals.totalDecharge.toLocaleString('fr-FR')}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-black text-right"
              />
              <label className="w-24 text-left font-black text-black">TOTAL</label>
            </div>

            {/* FACTURE NADOR */}
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                readOnly
                value={comptoirTotals.factureNador.toLocaleString('fr-FR')}
                className="flex-1 px-2 py-0.5 bg-white text-black font-mono font-black text-right"
              />
              <label className="w-24 text-left font-bold text-black">FACTURE NADOR</label>
            </div>

            {/* RESTE / الباقي */}
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 bg-[#d4d0c8] p-1 border border-black">
                <div
                  className={`flex-1 px-2 py-0.5 font-mono font-black text-sm text-right ${
                    comptoirTotals.reste < 0
                      ? 'bg-neutral-200 text-black border border-black'
                      : 'bg-emerald-100 text-emerald-900 border border-emerald-600'
                  }`}
                >
                  {comptoirTotals.reste < 0
                    ? `- ${Math.abs(comptoirTotals.reste).toLocaleString('fr-FR')}`
                    : `+ ${comptoirTotals.reste.toLocaleString('fr-FR')}`}
                </div>
                <label className="w-24 text-left font-black tracking-wide uppercase">RESTE</label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. ZONE INFÉRIEURE : EMBALLAGES & SYNTHÈSE F16 (AFFICHÉE EN MODE STANDARD) */}
      {displayMode === 'standard' && (
        <div className="bg-[#2e4be2] p-2 border-t-2 border-b-2 border-white text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-10 text-right font-bold text-[10px] text-blue-100">Emb.</span>
                <div className="grid grid-cols-6 gap-2">
                  {consigneSlots.map((slot) => (
                    <div
                      key={`f16-head-${slot.key}`}
                      title={`${slot.nom} (${slot.code})`}
                      className="w-16 text-center text-[10px] font-extrabold text-yellow-100 truncate"
                    >
                      {slot.abreviation}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-10 text-right font-bold text-xs text-white">Départ</span>
                <div className="grid grid-cols-6 gap-2">
                  {consigneSlots.map((slot) => {
                    const field = `qteEmballage${slot.accessSlot}` as
                      | 'qteEmballage1'
                      | 'qteEmballage2'
                      | 'qteEmballage3'
                      | 'qteEmballage4'
                      | 'qteEmballage5'
                      | 'qteEmballage6'
                    return (
                      <input
                        key={`f16-dep-${slot.key}`}
                        type="text"
                        readOnly
                        title={`${slot.nom} — Départ`}
                        value={currentBon[field] || 0}
                        className="w-16 h-7 bg-[#ffff00] text-black font-extrabold text-center text-sm border border-gray-400"
                      />
                    )
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-10 text-right font-bold text-xs text-white">Retour</span>
                <div className="grid grid-cols-6 gap-2">
                  {consigneSlots.map((slot) => {
                    const slotIdx = slot.accessSlot as 1 | 2 | 3 | 4 | 5 | 6
                    const field = `qteEmballageR${slotIdx}` as
                      | 'qteEmballageR1'
                      | 'qteEmballageR2'
                      | 'qteEmballageR3'
                      | 'qteEmballageR4'
                      | 'qteEmballageR5'
                      | 'qteEmballageR6'
                    return (
                      <input
                        key={`f16-ret-${slot.key}`}
                        type="number"
                        min={0}
                        title={`${slot.nom} — Retour`}
                        value={currentBon[field] || ''}
                        placeholder="0"
                        onChange={(e) => handleUpdateEmballageRetour(slotIdx, e.target.value)}
                        className="w-16 h-7 bg-[#ffff00] text-black font-extrabold text-center text-sm border border-gray-400 focus:outline-none"
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 min-w-[260px]">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-xs text-white">Montant article</span>
                <div className="w-36 h-7 bg-[#243bb8] border border-white px-2 flex items-center justify-end font-extrabold text-sm text-white">
                  {fmt(synthese.montantArticle)}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-xs text-white">Net A Payer</span>
                <div className="w-36 h-7 bg-[#243bb8] border border-white px-2 flex items-center justify-end font-extrabold text-sm text-white">
                  {fmt(synthese.netAPayer)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. NAVIGATION EN BAS : Premier, Précédent, Suivant, Dernier */}
      <div className="bg-[#ece9d8] p-2 border-t border-gray-400 flex flex-wrap items-center justify-between gap-2 shadow-inner">
        <AccessRecordNavigator
          currentIndex={currentBonIndex}
          totalRecords={bonsList.length}
          onNavigate={(newIdx) => onSelectBonIndex(newIdx)}
          labelPrefix="Enregistrement :"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setModeMaj('Modification')
              toast.info('Mode Modification activé.')
            }}
            className="px-3 py-1 bg-[#e0e0e0] hover:bg-[#eaeaea] border-2 border-t-white border-l-white border-b-gray-800 border-r-gray-800 font-bold text-slate-900 cursor-pointer"
          >
            <u>M</u>odifier
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateBon({
                ...currentBon,
                valider: true,
              })
              setModeMaj('Consultation')
              toast.success(`Bon N° ${currentBon.nCommande} validé.`)
            }}
            className="px-3 py-1 bg-[#e0e0e0] hover:bg-[#eaeaea] border-2 border-t-white border-l-white border-b-gray-800 border-r-gray-800 font-bold text-slate-900 cursor-pointer"
          >
            <u>V</u>alider
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentBon.afacturer) {
                toast.warning('Cette commande a déjà été facturée !')
                return
              }
              setShowFacturerConfirm(true)
            }}
            className="px-4 py-1 bg-[#2e4be2] hover:bg-[#253fbe] border-2 border-t-blue-300 border-l-blue-300 border-b-blue-950 border-r-blue-950 font-extrabold text-white cursor-pointer"
          >
            <u>F</u>acturer
          </button>

          {onOpenF15Commandes && (
            <button
              type="button"
              onClick={onOpenF15Commandes}
              className="px-3 py-1 bg-[#475569] hover:bg-[#334155] border-2 border-t-slate-400 border-l-slate-400 border-b-slate-900 border-r-slate-900 font-bold text-white flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ouvrir Bons de Chargement</span>
            </button>
          )}
        </div>
      </div>

      {/* 6. MODAL SYNTHÈSE MANQUES PÉRIODE (CAPTURE 3 & 4) */}
      {showSynthesePeriodeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto">
            <F16SyntheseVentesPeriodeDialog
              initialCodeVendeur={currentBon.codeChauffeur}
              onClose={() => setShowSynthesePeriodeModal(false)}
            />
          </div>
        </div>
      )}

      {/* 7. CONFIRMATION FACTURATION */}
      {showFacturerConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#c0c0c0] border-2 border-white shadow-2xl w-full max-w-md p-4 text-slate-900 space-y-4">
            <div className="bg-[#000080] text-white px-2 py-1 font-bold flex items-center justify-between">
              <span>Confirmation Facturation Retours</span>
              <button
                type="button"
                onClick={() => setShowFacturerConfirm(false)}
                className="text-white hover:bg-red-600 px-1 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-3 bg-white border border-gray-600 shadow-inner flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 border border-amber-400 flex items-center justify-center text-amber-700 font-black text-xl shrink-0">
                ?
              </div>
              <div className="space-y-1.5 text-xs text-slate-800">
                <p className="font-extrabold text-sm text-slate-900">
                  Etes-vous sûr de vouloir Facturer cette Commande ?
                </p>
                <p className="text-slate-600 italic">
                  Vous Avez Saisi les BL Client A Crédit ?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isFacturingProgress}
                onClick={handleFacturerConfirm}
                className="px-5 py-1.5 bg-[#e0e0e0] hover:bg-[#d4d4d4] border-2 border-t-white border-l-white border-b-gray-800 border-r-gray-800 font-bold text-black cursor-pointer shadow-xs min-w-[80px]"
              >
                {isFacturingProgress ? 'Traitement...' : 'Oui'}
              </button>
              <button
                type="button"
                disabled={isFacturingProgress}
                onClick={() => setShowFacturerConfirm(false)}
                className="px-5 py-1.5 bg-[#e0e0e0] hover:bg-[#d4d4d4] border-2 border-t-white border-l-white border-b-gray-800 border-r-gray-800 font-bold text-black cursor-pointer shadow-xs min-w-[80px]"
              >
                Non
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
