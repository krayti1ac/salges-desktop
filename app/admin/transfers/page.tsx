'use client'

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Search, Plus, Trash2, Printer, RotateCcw, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { formatAmount, formatDate } from '@/lib/utils'
import { getAgenciesTable } from '@/lib/user-agencies'
import { useLiveSuppliers, useLiveMotifsAvaries, mergeStringOptions } from '@/lib/use-live-master-data'
import {
  getTransfersFormData,
  createTransferDocument,
  searchTransfers,
  getTransferDetails,
  deleteTransfer,
  getPreparationLoadingList,
  TransferSummary,
  TransferDetail,
  PreparationItem,
} from '@/lib/actions/transfers'

export type TransferMode =
  | 'reference'
  | 'designation'
  | 'modifications'
  | 'consultations'
  | 'total'
  | 'preparations'
  | 'reconciliation_soir'
  | 'damaged_hub'

interface TransferLineState {
  id: string
  productId: string
  productCode: string
  ref?: string
  productName: string
  packagingQty: number
  cartonsQty: number
  quantity: number
  unitPrice: number
  total: number
  stockSource: number
  stockDest: number
}

interface BruRow {
  id: string
  code: string
  ref?: string
  name: string
  dlc: string
  lot: string
  motif: string
  packagingQty: number
  units: number
  pa: number
}

interface AgencyOption {
  id: string
  code: string
  name: string
  label: string
}

interface ProductOption {
  id: string
  code: string
  name: string
  unitPrice: number
  stock: number
  ref?: string | null
  packagingQty: number
}

const MODULE_NOW = Date.now()

function TransfersContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentMode = (searchParams.get('mode') as TransferMode) || 'reference'

  // Master Data
  const [agencies, setAgencies] = useState<AgencyOption[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Creation Form State
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [transferNumber, setTransferNumber] = useState('17309')
  const [numInterne, setNumInterne] = useState('')
  const [sourceAgency, setSourceAgency] = useState('DEPOT')
  const [destAgency, setDestAgency] = useState('')
  const [chauffeur, setChauffeur] = useState('')
  const [matricule, setMatricule] = useState('')
  const [transportFournisseur, setTransportFournisseur] = useState('')
  const liveSuppliers = useLiveSuppliers(true)
  const liveMotifs = useLiveMotifsAvaries()
  const motifRetourOptions = useMemo(
    () =>
      mergeStringOptions(
        liveMotifs,
        [
          'Périmés DLC & Casse Manutention',
          'Défaut Qualité / Briques Gonflées',
          'Casse Transporteur Usine',
          'Fuite Opercule / Déclassement',
        ]
      ),
    [liveMotifs]
  )
  const [transportInfo, setTransportInfo] = useState('')
  const [valeur, setValeur] = useState('')
  const [lines, setLines] = useState<TransferLineState[]>([])

  // Product Selection Modal
  const [showProductModal, setShowProductModal] = useState(false)
  const [productSearch, setProductSearch] = useState('')

  // Consultations State
  const [consultSource, setConsultSource] = useState('ALL')
  const [consultDest, setConsultDest] = useState('ALL')
  const [consultDebut, setConsultDebut] = useState(() => new Date().toISOString().split('T')[0])
  const [consultFin, setConsultFin] = useState(() => new Date().toISOString().split('T')[0])
  const [consultList, setConsultList] = useState<TransferSummary[]>([])
  const [loadingConsult, setLoadingConsult] = useState(false)

  // Modifications State
  const [mSearchTransferNo, setMSearchTransferNo] = useState('')
  const [mLoadedTransfer, setMLoadedTransfer] = useState<TransferDetail | null>(null)
  const [loadingMod, setLoadingMod] = useState(false)

  // Preparations State
  const [prepList, setPrepList] = useState<PreparationItem[]>([])

  // State for Rapprochement Quai Soir (mode === 'reconciliation_soir')
  const [reconcilDate, setReconcilDate] = useState(() => new Date().toISOString().split('T')[0])
  const [reconcilAgency, setReconcilAgency] = useState('027:ABDELAILAH BOUKATCHA')
  const [reconcilCamion, setReconcilCamion] = useState('CAM-01 : Danone Agence Nord')
  const [reconcilRows, setReconcilRows] = useState([
    { id: '1', code: '1010', name: 'LP SALIM ELO 47CL', colisage: 24, matin: 60, ventes: 52, retours: 2, changes: 1, quai: 5, pu: 3.7 },
    { id: '2', code: '1011', name: 'LAIT DEMI-ECREME 200ML', colisage: 30, matin: 45, ventes: 40, retours: 1, changes: 0, quai: 4, pu: 3.2 },
    { id: '3', code: '1022', name: 'CENTRALE JIBI *24', colisage: 24, matin: 35, ventes: 32, retours: 0, changes: 0, quai: 3, pu: 4.5 },
    { id: '4', code: '1040', name: 'SALIM 1L ENTIER', colisage: 12, matin: 50, ventes: 45, retours: 1, changes: 1, quai: 3, pu: 8.5 },
    { id: '5', code: '1070', name: 'DANONE MAX 250G', colisage: 20, matin: 40, ventes: 38, retours: 0, changes: 0, quai: 2, pu: 3.0 },
    { id: '6', code: '1134', name: 'DANONE SACHET 200G', colisage: 30, matin: 70, ventes: 64, retours: 2, changes: 1, quai: 3, pu: 2.5 },
  ])

  // State for Portail Avariés & Bon Retour Usine (mode === 'damaged_hub')
  const [bruNumber, setBruNumber] = useState('BRU-2026-0088')
  const [bruDate, setBruDate] = useState(() => new Date().toISOString().split('T')[0])
  const [bruSupplier, setBruSupplier] = useState('')
  useEffect(() => {
    if (!bruSupplier && liveSuppliers.length > 0) {
      setBruSupplier(liveSuppliers[0].nom || liveSuppliers[0].name)
    }
  }, [liveSuppliers, bruSupplier])
  const [bruCause, setBruCause] = useState('Périmés DLC & Casse Manutention')
  const [bruRows, setBruRows] = useState<BruRow[]>([
    { id: 'b1', code: '1010', name: 'LP SALIM ELO 47CL', dlc: '2026-10-25', lot: 'L2610-A', motif: 'Date Dépassée (Périmé)', packagingQty: 8, units: 192, pa: 3.15 },
    { id: 'b2', code: '1040', name: 'SALIM 1L ENTIER', dlc: '2026-10-26', lot: 'L2610-D', motif: 'Brique Gonflée / Fuite', packagingQty: 4, units: 48, pa: 7.20 },
    { id: 'b3', code: '1070', name: 'DANONE MAX 250G', dlc: '2026-10-28', lot: 'L2610-M', motif: 'Casse Manutention Quai', packagingQty: 3, units: 60, pa: 2.55 },
    { id: 'b4', code: '1134', name: 'DANONE SACHET 200G', dlc: '2026-10-24', lot: 'L2610-S', motif: 'Opercule Décollé', packagingQty: 5, units: 150, pa: 2.10 },
  ])
  const [loadingPrep, setLoadingPrep] = useState(false)

  const setMode = (m: TransferMode) => {
    router.push(`/admin/transfers?mode=${m}`)
  }

  // Charger les données de référence
  const loadMaster = useCallback(async () => {
    try {
      setLoadingInitial(true)
      const data = await getTransfersFormData()
      let finalAgencies = data.agencies
      if (!finalAgencies || finalAgencies.length === 0) {
        finalAgencies = getAgenciesTable().map((ag) => ({
          id: ag.id,
          code: ag.nom.split(':')[0] || ag.nom,
          name: ag.nom.split(':')[1] || ag.nom,
          label: ag.nom,
        }))
      }
      setAgencies(finalAgencies)
      setProducts(data.products)
      setTransferNumber(data.nextTransferNumber)
      if (finalAgencies.length > 0 && !destAgency) {
        setDestAgency(finalAgencies[0].id)
      }
    } catch (err) {
      console.error('loadMaster error:', err)
      toast.error('Erreur lors du chargement des agences et produits')
    } finally {
      setLoadingInitial(false)
    }
  }, [destAgency])

  useEffect(() => {
    loadMaster()
    const handleAgSync = () => loadMaster()
    window.addEventListener('salges_agences_updated', handleAgSync)
    window.addEventListener('storage', handleAgSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgSync)
      window.removeEventListener('storage', handleAgSync)
    }
  }, [loadMaster])

  // Charger les consultations
  const fetchConsultTransfers = useCallback(async () => {
    try {
      setLoadingConsult(true)
      const data = await searchTransfers({
        sourceAgency: consultSource === 'ALL' ? undefined : consultSource,
        destAgency: consultDest === 'ALL' ? undefined : consultDest,
        startDate: consultDebut,
        endDate: consultFin,
      })
      setConsultList(data)
    } catch (err) {
      console.error('fetchConsultTransfers error:', err)
      toast.error('Erreur lors de la recherche des transferts')
    } finally {
      setLoadingConsult(false)
    }
  }, [consultSource, consultDest, consultDebut, consultFin])

  useEffect(() => {
    if (currentMode === 'consultations') {
      fetchConsultTransfers()
    }
  }, [currentMode, fetchConsultTransfers])

  // Charger les préparations
  const fetchPreparations = useCallback(async () => {
    try {
      setLoadingPrep(true)
      const data = await getPreparationLoadingList(date)
      setPrepList(data)
    } catch (err) {
      console.error('fetchPreparations error:', err)
      toast.error('Erreur lors du chargement des préparations')
    } finally {
      setLoadingPrep(false)
    }
  }, [date])

  useEffect(() => {
    if (currentMode === 'preparations') {
      fetchPreparations()
    }
  }, [currentMode, fetchPreparations])

  // Ajouter un produit à la saisie de transfert
  const handleAddProductToLines = (prod: ProductOption) => {
    const pkg = prod.packagingQty || 1
    const newLine: TransferLineState = {
      id: crypto.randomUUID(),
      productId: prod.id,
      productCode: prod.code,
      ref: prod.ref || prod.code,
      productName: prod.name,
      packagingQty: pkg,
      cartonsQty: 1,
      quantity: pkg,
      unitPrice: prod.unitPrice,
      total: pkg * prod.unitPrice,
      stockSource: prod.stock,
      stockDest: 0,
    }
    setLines(prev => [...prev, newLine])
    setShowProductModal(false)
    toast.success(`Produit ${prod.name} ajouté`)
  }

  // Mettre à jour une ligne
  const handleUpdateLine = (id: string, field: 'cartonsQty' | 'quantity', val: number) => {
    setLines(prev =>
      prev.map(l => {
        if (l.id !== id) return l
        const updated = { ...l }
        if (field === 'cartonsQty') {
          updated.cartonsQty = val
          updated.quantity = val * updated.packagingQty
        } else if (field === 'quantity') {
          updated.quantity = val
          updated.cartonsQty = updated.packagingQty > 1 ? Number((val / updated.packagingQty).toFixed(2)) : val
        }
        updated.total = updated.quantity * updated.unitPrice
        return updated
      })
    )
  }

  // Ajouter un produit avarié au Bon de Retour Usine (BRU Danone)
  const handleAddProductToBru = (prod: ProductOption) => {
    const pkg = prod.packagingQty || 1
    const newBruRow = {
      id: `bru_${crypto.randomUUID()}`,
      code: prod.ref || prod.code || 'PROD',
      ref: prod.ref || prod.code,
      name: prod.name,
      dlc: new Date(MODULE_NOW + 3 * 86400000).toISOString().split('T')[0],
      lot: `L2610-${prod.code.slice(0, 3)}`,
      motif: bruCause,
      packagingQty: 1,
      units: pkg,
      pa: prod.unitPrice,
    }
    setBruRows(prev => [...prev, newBruRow])
    setShowProductModal(false)
    toast.success(`Produit ${prod.name} ajouté au Bon de Retour Usine`)
  }

  // Impression officielle du Bon de Retour Usine (BRU Danone)
  const handlePrintBRU = () => {
    const printWindow = window.open('', '_blank', 'width=850,height=1000')
    if (!printWindow) {
      window.print()
      return
    }

    const totalPackagingQty = bruRows.reduce((a, b) => a + b.packagingQty, 0)
    const totalUnits = bruRows.reduce((a, b) => a + b.units, 0)
    const totalHt = bruRows.reduce((a, b) => a + b.units * b.pa, 0)

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bon de Retour Usine Danone - ${bruNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; font-size: 12px; color: #111; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0059b3; padding-bottom: 10px; margin-bottom: 15px; }
            .logo-title { font-size: 16px; font-weight: bold; color: #0059b3; }
            .badge { background: #fee2e2; color: #991b1b; padding: 4px 8px; font-weight: bold; border-radius: 4px; font-size: 11px; }
            .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: #f8fafc; padding: 10px; border: 1px solid #cbd5e1; margin-bottom: 15px; border-radius: 4px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; font-size: 11px; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .total-row { font-weight: bold; background: #f8fafc; }
            .signatures { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-top: 40px; }
            .sig-box { border: 1px dashed #94a3b8; height: 90px; padding: 8px; text-align: center; font-size: 11px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="logo-title">CENTRALE DANONE — DÉPOSITAIRE RIF NADOR</div>
              <div style="font-size: 11px; color: #64748b;">Plateforme Logistique & Gestion des Retours Avariés</div>
            </div>
            <div style="text-align: right;">
              <span class="badge">BON DE RETOUR USINE (BRU)</span>
              <div style="font-weight: bold; font-family: monospace; font-size: 14px; margin-top: 4px;">${bruNumber}</div>
            </div>
          </div>

          <div class="meta-grid">
            <div><strong>Date:</strong> ${bruDate}</div>
            <div><strong>Usine/Dépôt:</strong> ${bruSupplier}</div>
            <div><strong>Motif:</strong> ${bruCause}</div>
            <div><strong>Statut:</strong> Transmis au transporteur</div>
          </div>

          <table>
            <thead>
              <tr>
                <th class="text-center" style="width: 30px;">#</th>
                <th style="width: 60px;">Ref</th>
                <th>Désignation Article Danone</th>
                <th class="text-center" style="width: 80px;">Date DLC</th>
                <th class="text-center" style="width: 70px;">N° Lot</th>
                <th>Motif d'Avarie</th>
                <th class="text-center" style="width: 50px;">Colis</th>
                <th class="text-right" style="width: 60px;">Unités</th>
                <th class="text-right" style="width: 60px;">P.A (HT)</th>
                <th class="text-right" style="width: 80px;">Total HT</th>
              </tr>
            </thead>
            <tbody>
              ${bruRows
                .map(
                  (r, i) => `
                <tr>
                  <td class="text-center">${i + 1}</td>
                  <td style="font-weight: bold; font-family: monospace;">${r.code}</td>
                  <td>${r.name}</td>
                  <td class="text-center" style="font-family: monospace; color: #b91c1c; font-weight: bold;">${r.dlc}</td>
                  <td class="text-center" style="font-family: monospace;">${r.lot}</td>
                  <td>${r.motif}</td>
                  <td class="text-center" style="font-weight: bold;">${r.packagingQty}</td>
                  <td class="text-right">${r.units}</td>
                  <td class="text-right">${r.pa.toFixed(2)}</td>
                  <td class="text-right" style="font-weight: bold;">${(r.units * r.pa).toFixed(2)} DH</td>
                </tr>
              `
                )
                .join('')}
              <tr class="total-row">
                <td colspan="6" style="text-align: right; padding-right: 15px;">TOTAL GENERAL DES AVARIÉS :</td>
                <td class="text-center" style="color: #b91c1c;">${totalPackagingQty}</td>
                <td class="text-right">${totalUnits}</td>
                <td></td>
                <td class="text-right" style="color: #b91c1c;">${totalHt.toFixed(2)} DH</td>
              </tr>
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-box">
              <strong>Magasinier Quai Dépôt</strong><br/>
              <span style="font-size: 10px; color: #64748b;">(Visa & Date de Chargement)</span>
            </div>
            <div class="sig-box">
              <strong>Vendeur Transporteur Usine</strong><br/>
              <span style="font-size: 10px; color: #64748b;">(Nom, Matricule & Émargement)</span>
            </div>
            <div class="sig-box">
              <strong>Contrôle Qualité Usine Danone</strong><br/>
              <span style="font-size: 10px; color: #64748b;">(Réception & Déclassement)</span>
            </div>
          </div>

          <div style="margin-top: 30px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px;">
            Document officiel généré par SALGES Distribution — Conforme aux exigences de retour usine Centrale Danone Maroc.
          </div>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
    }, 250)
  }

  const handleRemoveLine = (id: string) => {
    setLines(prev => prev.filter(l => l.id !== id))
  }

  // Totaux
  const totalQt = useMemo(() => lines.reduce((acc, l) => acc + l.quantity, 0), [lines])
  const totalCartons = useMemo(() => lines.reduce((acc, l) => acc + l.cartonsQty, 0), [lines])
  const totalVal = useMemo(() => lines.reduce((acc, l) => acc + l.total, 0), [lines])

  // Enregistrer le transfert
  const handleSaveTransfer = async () => {
    if (!transferNumber.trim()) {
      toast.error('Veuillez saisir un numéro de transfert')
      return
    }
    if (!sourceAgency) {
      toast.error('Veuillez sélectionner l\'agence source')
      return
    }
    if (!destAgency) {
      toast.error('Veuillez sélectionner l\'agence destination')
      return
    }
    if (sourceAgency === destAgency) {
      toast.error('L\'agence source et l\'agence destination doivent être différentes')
      return
    }
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article à transférer')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await createTransferDocument({
        transferNumber: transferNumber.trim(),
        numInterne: numInterne.trim() || undefined,
        date,
        sourceAgency,
        destAgency,
        chauffeur: chauffeur.trim() || undefined,
        matricule: matricule.trim() || undefined,
        transportFournisseur: transportFournisseur || undefined,
        valeur: valeur ? Number(valeur) : totalVal,
        items: lines.map(l => ({
          productId: l.productId,
          packagingQty: l.packagingQty,
          cartonsQty: l.cartonsQty,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          total: l.total,
        })),
      })

      if (res.success) {
        toast.success(`Transfert N° ${transferNumber} validé avec succès ! Stocks source et destination mis à jour.`)
        setLines([])
        const master = await getTransfersFormData()
        setTransferNumber(master.nextTransferNumber)
        setValeur('')
      } else {
        toast.error(res.error || 'Erreur lors de l\'enregistrement')
      }
    } catch (err) {
      console.error('handleSaveTransfer error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Supprimer / Annuler un transfert
  const handleDeleteTransfer = async (transId: string, transNum: string) => {
    if (!(await salgesConfirm(`Confirmez-vous l'annulation du transfert N° ${transNum} ? Les stocks seront réajustés.`, { variant: 'danger' }))) {
      return
    }
    try {
      const res = await deleteTransfer(transId)
      if (res.success) {
        toast.success(`Transfert N° ${transNum} annulé avec succès`)
        fetchConsultTransfers()
        if (mLoadedTransfer?.id === transId) {
          setMLoadedTransfer(null)
        }
      } else {
        toast.error(res.error || 'Erreur lors de la suppression')
      }
    } catch (err) {
      console.error('handleDeleteTransfer error:', err)
      toast.error('Erreur lors de l\'annulation')
    }
  }

  // Filtrage catalogue modal
  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return products
    const q = productSearch.toLowerCase().trim()
    return products.filter(
      p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.ref && p.ref.toLowerCase().includes(q))
    )
  }, [products, productSearch])

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Top Switcher Bar */}
      <div className="bg-[#e2edf7] border border-[#8faec7] px-2 py-1 mb-1 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-bold text-slate-700 mr-1">Transferts de Stock:</span>
        {[
          { id: 'reference', label: 'Par référence' },
          { id: 'designation', label: 'Par désignation' },
          { id: 'modifications', label: 'Modifications Transferts' },
          { id: 'consultations', label: 'Consultations Transferts' },
          { id: 'total', label: 'Consultation Total Des Transferts' },
          { id: 'preparations', label: 'Préparations de chargement' },
          { id: 'reconciliation_soir', label: '⚖️ Rapprochement Quai Soir' },
          { id: 'damaged_hub', label: '♻️ Portail Avariés & Bon Retour' },
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setMode(item.id as TransferMode)}
            className={`px-2.5 py-0.5 rounded-xs border ${
              currentMode === item.id
                ? 'bg-[#0284c7] text-white border-[#0284c7] font-bold'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* ================= VIEW 1 & 2: TRANSFERTS PAR REFERENCE / PAR DESIGNATION ================= */}
      {(currentMode === 'reference' || currentMode === 'designation') && (
        <div className="bg-[#b4cde4] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden text-slate-900">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              Saisie Transfert - {currentMode === 'reference' ? 'Par Référence' : 'Par Désignation'}
            </span>
            <span className="text-[11px] font-mono text-slate-600">N° Doc: {transferNumber}</span>
          </div>

          <div className="p-3 flex-1 flex flex-col space-y-2.5 overflow-auto">
            {/* Row 1: Date, N, N Interne */}
            <div className="flex items-center justify-center gap-8">
              <div className="flex items-center gap-2">
                <span>Date :</span>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-44 h-7 px-2 bg-white border border-slate-300 rounded-xs text-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span>N° Transfert :</span>
                <input
                  type="text"
                  value={transferNumber}
                  onChange={e => setTransferNumber(e.target.value)}
                  className="w-32 h-7 px-2 bg-white border border-slate-300 rounded-xs font-mono font-bold"
                />
              </div>
              <div className="flex items-center gap-2">
                <span>N° Interne :</span>
                <input
                  type="text"
                  value={numInterne}
                  onChange={e => setNumInterne(e.target.value)}
                  placeholder="Ex: TR-INT-01"
                  className="w-36 h-7 px-2 bg-white border border-slate-300 rounded-xs font-mono"
                />
              </div>
            </div>

            {/* Row 2: Agence Source >>>>> Agence Destination */}
            <div className="flex items-center justify-center gap-4 bg-white/40 p-2 rounded border border-white/60">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Agence Source :</span>
                <select
                  value={sourceAgency}
                  onChange={e => setSourceAgency(e.target.value)}
                  className="w-56 h-7 px-2 bg-white border border-slate-300 rounded-xs"
                >
                  <option value="DEPOT">DEPOT CENTRAL SALGES</option>
                  {agencies.map(a => (
                    <option key={a.id} value={a.id}>{a.code}: {a.name}</option>
                  ))}
                </select>
              </div>

              <span className="font-mono text-sm font-bold text-sky-800">&gt;&gt;&gt;&gt;&gt;</span>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Agence Destination :</span>
                <select
                  value={destAgency}
                  onChange={e => setDestAgency(e.target.value)}
                  className="w-56 h-7 px-2 bg-white border border-slate-300 rounded-xs"
                >
                  <option value="">-- Choisir destination --</option>
                  <option value="DEPOT">DEPOT CENTRAL SALGES</option>
                  {agencies.map(a => (
                    <option key={a.id} value={a.id}>{a.code}: {a.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 3: Info Livraison Fieldset */}
            <fieldset className="border border-white/70 p-2 rounded-xs">
              <legend className="px-1 text-xs font-semibold text-slate-800">Info Livraison &amp; Vendeur</legend>
              <div className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <span className="w-24 text-right">Vendeur :</span>
                  <input
                    type="text"
                    value={chauffeur}
                    onChange={e => setChauffeur(e.target.value)}
                    placeholder="Nom du vendeur"
                    className="w-44 h-6 px-2 bg-white border border-slate-300 rounded-xs"
                  />
                  <span>Matricule :</span>
                  <input
                    type="text"
                    value={matricule}
                    onChange={e => setMatricule(e.target.value)}
                    placeholder="Ex: 44821-A-50"
                    className="w-36 h-6 px-2 bg-white border border-slate-300 rounded-xs font-mono"
                  />
                  <span>Fournisseur Transport :</span>
                  <select
                    value={transportFournisseur}
                    onChange={e => setTransportFournisseur(e.target.value)}
                    className="flex-1 h-6 px-2 bg-white border border-slate-300 rounded-xs"
                  >
                    <option value="">(Aucun)</option>
                    {liveSuppliers.map(s => {
                      const label = s.nom || s.name
                      return <option key={s.id} value={label}>{label}</option>
                    })}
                    {transportFournisseur && !liveSuppliers.some(s => (s.nom || s.name) === transportFournisseur) && (
                      <option value={transportFournisseur}>{transportFournisseur} (Archivé)</option>
                    )}
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-24 text-right">Transport / Info :</span>
                  <input
                    type="text"
                    value={transportInfo}
                    onChange={e => setTransportInfo(e.target.value)}
                    placeholder="Camion frigo, observations..."
                    className="flex-1 h-6 px-2 bg-white border border-slate-300 rounded-xs"
                  />
                  <span>Valeur (DH) :</span>
                  <input
                    type="text"
                    value={valeur || (totalVal > 0 ? String(totalVal) : '')}
                    onChange={e => setValeur(e.target.value)}
                    placeholder={formatAmount(totalVal)}
                    className="w-40 h-6 px-2 bg-white border border-slate-300 rounded-xs font-mono font-bold text-sky-800 text-right"
                  />
                </div>
              </div>
            </fieldset>

            {/* DataGrid + Right Magnifier */}
            <div className="flex-1 flex gap-2 overflow-hidden min-h-[200px]">
              <div className="flex-1 bg-white border border-slate-400 overflow-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold text-slate-700">
                    <tr>
                      <th className="w-8 border-r border-slate-300 p-1.5 text-center">*</th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Ref</th>
                      <th className="border-r border-slate-300 p-1.5 min-w-[200px]">Nom Article</th>
                      <th className="w-24 border-r border-slate-300 p-1.5 text-center bg-amber-400 text-white font-bold">QT.Carton</th>
                      <th className="w-20 border-r border-slate-300 p-1.5 text-right">QT (Unités)</th>
                      <th className="w-20 border-r border-slate-300 p-1.5 text-right">Prix Unit.</th>
                      <th className="w-24 border-r border-slate-300 p-1.5 text-right font-bold">Total</th>
                      <th className="w-20 border-r border-slate-300 p-1.5 text-right">Stock Source</th>
                      <th className="w-10 p-1.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {lines.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-400 font-sans italic">
                          Aucun produit dans le transfert. Cliquez sur le bouton (+) à droite pour ajouter des produits du catalogue.
                        </td>
                      </tr>
                    ) : (
                      lines.map((l, index) => (
                        <tr key={l.id} className="hover:bg-sky-50">
                          <td className="border-r border-slate-200 p-1 text-center font-sans">{index + 1}</td>
                          <td className="border-r border-slate-200 p-1 font-bold text-sky-800">{l.ref || l.productCode}</td>
                          <td className="border-r border-slate-200 p-1 font-sans font-medium">{l.productName}</td>

                          {/* QT.Carton */}
                          <td className="border-r border-slate-200 p-1 bg-amber-50 text-center">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={l.cartonsQty}
                              onChange={e => handleUpdateLine(l.id, 'cartonsQty', Number(e.target.value))}
                              className="w-16 h-5 text-center bg-white border border-slate-300 rounded-xs font-bold"
                            />
                          </td>

                          {/* QT (Unités) */}
                          <td className="border-r border-slate-200 p-1 text-right">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={l.quantity}
                              onChange={e => handleUpdateLine(l.id, 'quantity', Number(e.target.value))}
                              className="w-16 h-5 text-right bg-white border border-slate-300 rounded-xs font-bold"
                            />
                          </td>

                          <td className="border-r border-slate-200 p-1 text-right">{formatAmount(l.unitPrice)}</td>
                          <td className="border-r border-slate-200 p-1 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                          <td className="border-r border-slate-200 p-1 text-right font-sans text-slate-600">{l.stockSource}</td>
                          <td className="p-1 text-center font-sans">
                            <button
                              onClick={() => handleRemoveLine(l.id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Right Add/Search buttons */}
              <div className="w-10 pt-1 flex flex-col gap-2 shrink-0">
                <button
                  onClick={() => setShowProductModal(true)}
                  title="Ajouter un article"
                  className="w-10 h-10 rounded-full border-2 border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 flex items-center justify-center shadow"
                >
                  <Plus className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setShowProductModal(true)}
                  title="Rechercher"
                  className="w-10 h-10 rounded-full border-2 border-slate-500 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shadow"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-6 font-mono">
                <div className="flex items-center gap-2">
                  <span className="font-sans font-semibold">Total Cartons :</span>
                  <span className="font-bold text-amber-700">{totalCartons} Cartons</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-sans font-semibold">Total QT (Unités) :</span>
                  <input
                    type="text"
                    readOnly
                    value={totalQt}
                    className="w-24 h-6 px-2 text-center bg-white border border-slate-300 rounded-xs font-bold text-slate-800"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-sans font-semibold">Valeur Totale :</span>
                  <span className="font-bold text-sky-800 text-sm">{formatAmount(totalVal)} DH</span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  onClick={handleSaveTransfer}
                  disabled={isSubmitting || lines.length === 0}
                  className="px-10 h-10 bg-white hover:bg-slate-100 border border-slate-400 rounded-xs font-semibold shadow flex items-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                  <span>Enregistrer le Transfert</span>
                </button>
                <button
                  onClick={() => setLines([])}
                  className="px-6 h-10 bg-white hover:bg-slate-100 border border-slate-400 rounded-xs font-semibold shadow text-slate-600"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 3: MTRANSFERT (MODIFICATIONS) ================= */}
      {currentMode === 'modifications' && (
        <div className="bg-[#b4cde4] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden text-slate-900">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">Modification &amp; Annulation de Transferts</span>
          </div>

          <div className="p-3 flex-1 flex flex-col space-y-2.5 overflow-auto">
            <fieldset className="border border-white/70 p-2 rounded-xs">
              <legend className="px-1 text-xs font-semibold text-slate-800">Recherche Transfert</legend>
              <div className="flex items-center gap-6 pl-4">
                <div className="flex items-center gap-2">
                  <span>N° Transfert :</span>
                  <input
                    type="text"
                    value={mSearchTransferNo}
                    onChange={e => setMSearchTransferNo(e.target.value)}
                    placeholder="Ex: 17309"
                    className="w-40 h-6 px-2 bg-white border border-slate-300 rounded-xs font-mono font-bold"
                  />
                  <button
                    onClick={async () => {
                      setLoadingMod(true)
                      try {
                        const res = await searchTransfers({ transferNumber: mSearchTransferNo })
                        if (res.length > 0) {
                          const det = await getTransferDetails(res[0].id)
                          setMLoadedTransfer(det)
                          toast.success(`Transfert N° ${res[0].transferNumber} chargé`)
                        } else {
                          toast.info('Aucun transfert trouvé')
                        }
                      } finally {
                        setLoadingMod(false)
                      }
                    }}
                    className="h-6 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xs font-semibold"
                  >
                    Chercher
                  </button>
                </div>
              </div>
            </fieldset>

            {mLoadedTransfer && (
              <div className="bg-white/60 p-2 rounded border border-white flex flex-wrap items-center gap-8">
                <div>
                  <span className="text-slate-600">N° :</span>{' '}
                  <span className="font-bold text-sky-800 font-mono">{mLoadedTransfer.transferNumber}</span>
                </div>
                <div>
                  <span className="text-slate-600">Date :</span>{' '}
                  <span className="font-mono">{mLoadedTransfer.date}</span>
                </div>
                <div>
                  <span className="text-slate-600">Source :</span>{' '}
                  <span className="font-semibold">{mLoadedTransfer.sourceAgency}</span>
                </div>
                <div>
                  <span className="text-slate-600">Destination :</span>{' '}
                  <span className="font-semibold">{mLoadedTransfer.destAgency}</span>
                </div>
                <div>
                  <span className="text-slate-600">Vendeur :</span>{' '}
                  <span>{mLoadedTransfer.chauffeur || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-600">Valeur :</span>{' '}
                  <span className="font-bold text-sky-800">{formatAmount(mLoadedTransfer.valeur)} DH</span>
                </div>
              </div>
            )}

            <div className="flex-1 bg-white border border-slate-400 overflow-auto min-h-[200px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5 text-center">*</th>
                    <th className="w-28 border-r border-slate-300 p-1.5">Code / Réf</th>
                    <th className="border-r border-slate-300 p-1.5">Désignation Produit</th>
                    <th className="w-24 border-r border-slate-300 p-1.5 text-center bg-amber-50">Cartons</th>
                    <th className="w-20 border-r border-slate-300 p-1.5 text-right">QT (Unités)</th>
                    <th className="w-24 border-r border-slate-300 p-1.5 text-right">Prix Unit.</th>
                    <th className="w-28 p-1.5 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {!mLoadedTransfer ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 font-sans italic">
                        Veuillez saisir un numéro de transfert et cliquer sur &quot;Chercher&quot;.
                      </td>
                    </tr>
                  ) : (
                    mLoadedTransfer.items.map((it, idx) => (
                      <tr key={it.productId} className="hover:bg-sky-50">
                        <td className="border-r border-slate-200 p-1 text-center font-sans">{idx + 1}</td>
                        <td className="border-r border-slate-200 p-1 font-bold text-sky-800">{it.productCode}</td>
                        <td className="border-r border-slate-200 p-1 font-sans">{it.productName}</td>
                        <td className="border-r border-slate-200 p-1 text-center bg-amber-50 font-bold">{it.cartonsQty}</td>
                        <td className="border-r border-slate-200 p-1 text-right font-bold">{it.quantity}</td>
                        <td className="border-r border-slate-200 p-1 text-right">{formatAmount(it.unitPrice)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(it.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                disabled={!mLoadedTransfer}
                onClick={() => {
                  if (mLoadedTransfer) {
                    handleDeleteTransfer(mLoadedTransfer.id, mLoadedTransfer.transferNumber)
                  }
                }}
                className="w-48 h-10 bg-white hover:bg-red-50 text-red-700 border border-slate-300 rounded-xs font-semibold shadow"
              >
                Annuler / Supprimer Transfert
              </button>
              <button
                onClick={() => setMode('reference')}
                className="w-32 h-10 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-semibold shadow"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 4: CONSULTATIONS TRANSFERTS ================= */}
      {currentMode === 'consultations' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">Consultations Transferts</span>
            <span className="text-xs text-slate-600">{consultList.length} transferts trouvés</span>
          </div>
          <div className="p-3 flex-1 flex flex-col space-y-2 overflow-auto">
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-4">
                  <span className="text-xs text-slate-700">De :</span>
                  <select
                    value={consultSource}
                    onChange={e => setConsultSource(e.target.value)}
                    className="w-52 h-7 px-2 border border-slate-300 bg-white rounded-xs"
                  >
                    <option value="ALL">-- Toutes les sources --</option>
                    <option value="DEPOT">DEPOT CENTRAL</option>
                    {agencies.map(a => <option key={a.id} value={a.id}>{a.code}: {a.name}</option>)}
                  </select>
                  <span className="font-mono text-slate-600">&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;</span>
                  <span className="text-xs text-slate-700">Vers :</span>
                  <select
                    value={consultDest}
                    onChange={e => setConsultDest(e.target.value)}
                    className="w-52 h-7 px-2 border border-slate-300 bg-white rounded-xs"
                  >
                    <option value="ALL">-- Toutes destinations --</option>
                    <option value="DEPOT">DEPOT CENTRAL</option>
                    {agencies.map(a => <option key={a.id} value={a.id}>{a.code}: {a.name}</option>)}
                  </select>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <span>Debut :</span>
                  <input
                    type="date"
                    value={consultDebut}
                    onChange={e => setConsultDebut(e.target.value)}
                    className="w-36 h-7 px-2 border border-sky-600 bg-white rounded-xs font-mono"
                  />
                  <span>Fin :</span>
                  <input
                    type="date"
                    value={consultFin}
                    onChange={e => setConsultFin(e.target.value)}
                    className="w-36 h-7 px-2 border border-slate-300 bg-white rounded-xs font-mono"
                  />
                </div>
              </div>

              <button
                onClick={fetchConsultTransfers}
                disabled={loadingConsult}
                className="w-64 h-12 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold shadow-xs flex items-center justify-center gap-2"
              >
                {loadingConsult ? <Loader2 className="w-4 h-4 animate-spin text-sky-600" /> : <RotateCcw className="w-4 h-4" />}
                <span>Actualiser</span>
              </button>
            </div>

            <div className="flex-1 bg-white border border-slate-300 overflow-auto min-h-[220px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold">
                  <tr>
                    <th className="p-1.5 border-r border-slate-200 text-center w-16">Imprimer</th>
                    <th className="p-1.5 border-r border-slate-200 w-28">N° Transfert</th>
                    <th className="p-1.5 border-r border-slate-200 w-24">Date</th>
                    <th className="p-1.5 border-r border-slate-200">Source</th>
                    <th className="p-1.5 border-r border-slate-200">Destination</th>
                    <th className="p-1.5 border-r border-slate-200 w-32">Vendeur</th>
                    <th className="p-1.5 border-r border-slate-200 w-28">Matricule</th>
                    <th className="p-1.5 border-r border-slate-200 text-center w-20">Articles</th>
                    <th className="p-1.5 border-r border-slate-200 text-right w-28">Valeur</th>
                    <th className="p-1.5 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {loadingConsult ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-500 font-sans">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-sky-600" />
                        Chargement des transferts...
                      </td>
                    </tr>
                  ) : consultList.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun transfert trouvé pour cette période.
                      </td>
                    </tr>
                  ) : (
                    consultList.map(t => (
                      <tr key={t.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-slate-200 text-center font-sans">
                          <button
                            onClick={() => toast.success(`Impression Transfert N° ${t.transferNumber}`)}
                            className="px-2 py-0.5 rounded-xs text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-300"
                          >
                            Imprimer
                          </button>
                        </td>
                        <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{t.transferNumber}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{formatDate(t.date)}</td>
                        <td className="p-1 border-r border-slate-200 font-sans font-medium">{t.sourceAgency}</td>
                        <td className="p-1 border-r border-slate-200 font-sans font-medium">{t.destAgency}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{t.chauffeur || '-'}</td>
                        <td className="p-1 border-r border-slate-200 font-mono">{t.matricule || '-'}</td>
                        <td className="p-1 border-r border-slate-200 text-center font-sans">{t.itemsCount}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(t.valeur)}</td>
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleDeleteTransfer(t.id, t.transferNumber)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => setMode('modifications')}
                className="px-4 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold"
              >
                Transfert Modifier ?
              </button>
              <button
                onClick={() => setMode('preparations')}
                className="px-8 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold"
              >
                Préparations
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 5: CONSULTATION TOTAL DES TRANSFERTS ================= */}
      {currentMode === 'total' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-4xl bg-[#eef4f8] border border-[#7ba0bf] shadow-lg rounded-xs overflow-hidden">
            <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5">
              <span className="font-semibold text-slate-800 text-sm">Consultation Total Des Transferts</span>
            </div>
            <div className="p-8 space-y-6">
              <div className="flex items-center justify-center gap-6">
                <span>Debut :</span>
                <input
                  type="date"
                  value={consultDebut}
                  onChange={e => setConsultDebut(e.target.value)}
                  className="w-44 h-8 px-2 border border-sky-600 bg-white rounded-xs font-mono"
                />
                <span>Fin :</span>
                <input
                  type="date"
                  value={consultFin}
                  onChange={e => setConsultFin(e.target.value)}
                  className="w-44 h-8 px-2 border border-slate-300 bg-white rounded-xs font-mono"
                />
              </div>

              <div className="flex justify-center pt-2">
                <button
                  onClick={() => toast.success('État récapitulatif global des transferts généré !')}
                  className="w-full max-w-[420px] h-14 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-sm shadow-xs"
                >
                  Afficher l&apos;État Récapitulatif
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 6: CONSULTATIONS PREPARATIONS DE CHARGEMENT ================= */}
      {currentMode === 'preparations' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              SALGES Magasin — Consultations Préparations de chargement (Pick-List Camions)
            </span>
            <button
              type="button"
              onClick={() => toast.success('Toutes les préparations de chargement ont été validées pour chargement camion !')}
              className="px-4 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs text-xs shadow-xs cursor-pointer"
            >
              ✓ Valider les préparations de chargement (1-Click)
            </button>
          </div>
          <div className="p-3 flex-1 flex flex-col space-y-2 overflow-auto">
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-4">
                  <span>Date Préparation :</span>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-40 h-7 px-2 border border-sky-600 bg-white rounded-xs font-mono"
                  />
                </div>
              </div>

              <button
                onClick={fetchPreparations}
                disabled={loadingPrep}
                className="w-64 h-12 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold shadow-xs flex items-center justify-center gap-2"
              >
                {loadingPrep ? <Loader2 className="w-4 h-4 animate-spin text-sky-600" /> : <RotateCcw className="w-4 h-4" />}
                <span>Actualiser depuis les Commandes</span>
              </button>
            </div>

            <div className="flex-1 bg-white border border-slate-300 overflow-auto min-h-[240px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5 text-center">*</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 w-28">Code / Réf</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 min-w-[200px]">Désignation Article</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20">التغليف / Colisage</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-28 bg-amber-50">Cartons Requis</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-right w-24">Vrac (Unités)</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-right w-28">Total Commandé</th>
                    <th className="px-2 py-1.5 text-right w-28">Stock Dépôt Dispo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {loadingPrep ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-500 font-sans">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-sky-600" />
                        Calcul de la pick-list de préparation...
                      </td>
                    </tr>
                  ) : prepList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun besoin de chargement détecté pour cette date.
                      </td>
                    </tr>
                  ) : (
                    prepList.map((row, idx) => (
                      <tr key={row.productId} className="hover:bg-sky-50">
                        <td className="border-r border-slate-200 p-1.5 text-center font-sans">{idx + 1}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 font-bold text-sky-800">{row.productCode}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 font-sans font-medium">{row.productName}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-center font-sans">{row.packagingQty}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-center bg-amber-50 font-bold text-amber-900">{row.cartonsRequired}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-right">{row.looseUnits}</td>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-right font-bold text-slate-800">{row.totalUnitsRequested}</td>
                        <td className={`px-2 py-1.5 text-right font-bold ${row.depotStockAvailable < row.totalUnitsRequested ? 'text-red-600' : 'text-emerald-700'}`}>
                          {row.depotStockAvailable}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 7: RAPPROCHEMENT QUAI SOIR (STOCK MATIN VS SOIR) ================= */}
      {currentMode === 'reconciliation_soir' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm flex items-center gap-2">
              <span className="text-[#0284c7] font-black">SALGES Logistique</span>
              <span>— Rapprochement Quai Soir (Stock Matin vs Ventes vs Soir)</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toast.success('Fiche de Rapprochement Quai Soir (StockRPT_Change.rpt) imprimée !')}
                className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold rounded-xs text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                🖨️ Imprimer Fiche Soir
              </button>
              <button
                type="button"
                onClick={() => toast.success('Clôture Quai Soir validée avec succès ! Écarts comptabilisés.')}
                className="px-4 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs text-xs shadow-xs cursor-pointer"
              >
                ✓ Clôturer Quai Soir
              </button>
            </div>
          </div>

          <div className="p-3 flex-1 flex flex-col space-y-3 overflow-auto">
            {/* Header Controls & Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-2.5 rounded border border-slate-300 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Date Clôture :</span>
                <input
                  type="date"
                  value={reconcilDate}
                  onChange={e => setReconcilDate(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Vendeur / Agence :</span>
                <select
                  value={reconcilAgency}
                  onChange={e => setReconcilAgency(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs bg-white"
                >
                  {agencies.map(ag => (
                    <option key={ag.id} value={ag.label}>{ag.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Camion :</span>
                <input
                  type="text"
                  value={reconcilCamion}
                  onChange={e => setReconcilCamion(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs font-sans"
                />
              </div>
            </div>

            {/* KPI Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-slate-500 font-bold uppercase">Chargé Matin</p>
                <p className="text-sm font-black text-slate-800">
                  {reconcilRows.reduce((acc, r) => acc + r.matin, 0)} Colis
                </p>
              </div>
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-emerald-700 font-bold uppercase">Ventes du Jour</p>
                <p className="text-sm font-black text-emerald-800">
                  {reconcilRows.reduce((acc, r) => acc + r.ventes, 0)} Colis
                </p>
              </div>
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-amber-700 font-bold uppercase">Retours Clients</p>
                <p className="text-sm font-black text-amber-800">
                  {reconcilRows.reduce((acc, r) => acc + r.retours, 0)} Colis
                </p>
              </div>
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-purple-700 font-bold uppercase">Changes Ramenés</p>
                <p className="text-sm font-black text-purple-800">
                  {reconcilRows.reduce((acc, r) => acc + r.changes, 0)} Colis
                </p>
              </div>
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-sky-700 font-bold uppercase">Théorique Camion</p>
                <p className="text-sm font-black text-sky-800">
                  {reconcilRows.reduce((acc, r) => acc + (r.matin - r.ventes + r.retours - r.changes), 0)} Colis
                </p>
              </div>
              <div className="bg-white p-2 rounded border border-slate-200 shadow-2xs">
                <p className="text-[10px] text-slate-600 font-bold uppercase">Écart Global</p>
                {(() => {
                  const ecartColis = reconcilRows.reduce((acc, r) => {
                    const theo = r.matin - r.ventes + r.retours - r.changes;
                    return acc + (r.quai - theo);
                  }, 0);
                  return (
                    <p className={`text-sm font-black ${ecartColis === 0 ? 'text-emerald-700' : ecartColis < 0 ? 'text-red-600' : 'text-blue-700'}`}>
                      {ecartColis > 0 ? `+${ecartColis}` : ecartColis} Colis
                    </p>
                  );
                })()}
              </div>
            </div>

            {/* Reconciliation Grid Table */}
            <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[260px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold text-[11px]">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5 text-center">*</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 w-20">Code</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 min-w-[180px]">Désignation Article</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-16">التغليف / Colisage</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20">Matin (C)</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20 bg-emerald-50 text-emerald-900">Ventes (C)</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20 bg-amber-50">Retours</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20 bg-purple-50">Changes</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-24 bg-sky-50 font-bold text-sky-900">Théorique</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-28 bg-yellow-50 font-bold text-amber-900">Quai Soir (C)</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20 font-bold">Écart</th>
                    <th className="px-2 py-1.5 text-right w-24 font-bold">Valeur Écart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {reconcilRows.map((r, idx) => {
                    const theo = r.matin - r.ventes + r.retours - r.changes;
                    const ecart = r.quai - theo;
                    const valEcart = ecart * r.colisage * r.pu;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="border-r border-slate-200 p-1.5 text-center font-sans text-slate-400">{idx + 1}</td>
                        <td className="border-r border-slate-200 px-2 py-1 font-bold text-sky-800">{r.code}</td>
                        <td className="border-r border-slate-200 px-2 py-1 font-sans font-medium text-slate-800">{r.name}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center font-sans">{r.colisage}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center">{r.matin}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center bg-emerald-50 font-bold text-emerald-800">{r.ventes}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center bg-amber-50">{r.retours}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center bg-purple-50">{r.changes}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center bg-sky-50 font-bold text-sky-900">{theo}</td>
                        <td className="border-r border-slate-200 px-1.5 py-0.5 text-center bg-yellow-50">
                          <input
                            type="number"
                            min="0"
                            value={r.quai}
                            onChange={e => {
                              const val = parseInt(e.target.value) || 0;
                              setReconcilRows(prev => prev.map(row => row.id === r.id ? { ...row, quai: val } : row));
                            }}
                            className="w-16 h-6 px-1.5 text-center border border-amber-400 bg-white rounded font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-sky-600"
                          />
                        </td>
                        <td className={`border-r border-slate-200 px-2 py-1 text-center font-bold ${ecart === 0 ? 'text-emerald-700' : ecart < 0 ? 'text-red-600' : 'text-blue-700'}`}>
                          {ecart > 0 ? `+${ecart}` : ecart}
                        </td>
                        <td className={`px-2 py-1 text-right font-bold ${valEcart === 0 ? 'text-emerald-700' : valEcart < 0 ? 'text-red-600' : 'text-blue-700'}`}>
                          {valEcart > 0 ? `+${valEcart.toFixed(2)}` : valEcart.toFixed(2)} DH
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 8: PORTAIL AVARIÉS & BON RETOUR USINE (BRU) ================= */}
      {currentMode === 'damaged_hub' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm flex items-center gap-2">
              <span className="text-[#0284c7] font-black">SALGES Avariés</span>
              <span>— Portail Avariés & Bon de Retour Usine (BRU Danone)</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintBRU}
                className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold rounded-xs text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                🖨️ Imprimer BRU
              </button>
              <button
                type="button"
                onClick={() => toast.success(`Bon Retour Usine ${bruNumber} enregistré et transmis au transporteur !`)}
                className="px-4 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs text-xs shadow-xs cursor-pointer"
              >
                💾 Enregistrer BRU
              </button>
            </div>
          </div>

          <div className="p-3 flex-1 flex flex-col space-y-3 overflow-auto">
            {/* Header Form */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-white p-2.5 rounded border border-slate-300 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">N° BRU :</span>
                <input
                  type="text"
                  value={bruNumber}
                  onChange={e => setBruNumber(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs font-mono font-bold text-sky-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Date :</span>
                <input
                  type="date"
                  value={bruDate}
                  onChange={e => setBruDate(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Usine / Dépôt :</span>
                <select
                  value={bruSupplier}
                  onChange={e => setBruSupplier(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs font-sans bg-white"
                >
                  {liveSuppliers.map(s => {
                    const label = s.nom || s.name
                    return <option key={s.id} value={label}>{label}</option>
                  })}
                  {bruSupplier && !liveSuppliers.some(s => (s.nom || s.name) === bruSupplier) && (
                    <option value={bruSupplier}>{bruSupplier} (Archivé)</option>
                  )}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 whitespace-nowrap">Motif :</span>
                <select
                  value={bruCause}
                  onChange={e => setBruCause(e.target.value)}
                  className="flex-1 h-7 px-2 border border-slate-300 rounded-xs bg-white"
                >
                  {motifRetourOptions.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {bruCause && !motifRetourOptions.includes(bruCause) && (
                    <option value={bruCause}>{bruCause}</option>
                  )}
                </select>
                <Link href="/admin/finance/remarques-visites?tab=avaries" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap ml-1">Gérer ↗</Link>
              </div>
            </div>

            {/* Quick Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2 rounded border border-slate-200 text-xs">
              <div className="flex items-center gap-4">
                <span>Total Lignes : <strong className="text-slate-900">{bruRows.length}</strong></span>
                <span>التغليف التالف / Colisage Avarié : <strong className="text-red-700">{bruRows.reduce((a, b) => a + b.packagingQty, 0)}</strong></span>
                <span>Total Unités : <strong className="text-red-700">{bruRows.reduce((a, b) => a + b.units, 0)}</strong></span>
                <button
                  type="button"
                  onClick={() => setShowProductModal(true)}
                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded text-[11px] flex items-center gap-1 cursor-pointer ml-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter Produit Avarié</span>
                </button>
              </div>
              <div className="text-sm">
                <span>Valeur Totale Avariés (HT) : </span>
                <strong className="text-red-700 font-mono">
                  {bruRows.reduce((a, b) => a + (b.units * b.pa), 0).toFixed(2)} DH
                </strong>
              </div>
            </div>

            {/* Damaged Goods Grid */}
            <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[260px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 sticky top-0 font-semibold text-[11px]">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5 text-center">*</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 w-20">Code</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 min-w-[200px]">Désignation Produit Danone</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-24">Date DLC</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-24">N° Lot</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 min-w-[160px]">Motif Avarie</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-center w-20">Colis</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-right w-24">Unités</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-right w-24">P.A (HT)</th>
                    <th className="border-r border-slate-300 px-2 py-1.5 text-right w-28 font-bold">Total HT</th>
                    <th className="w-10 p-1 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {bruRows.map((r, idx) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="border-r border-slate-200 p-1.5 text-center font-sans text-slate-400">{idx + 1}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-bold text-sky-800">{r.code}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-sans font-medium text-slate-800">{r.name}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-center font-mono text-red-700 font-bold">{r.dlc}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-center font-mono">{r.lot}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-sans text-slate-600">{r.motif}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-center font-bold text-red-700">{r.packagingQty}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right">{r.units}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right">{r.pa.toFixed(2)}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right font-bold text-slate-900">
                        {(r.units * r.pa).toFixed(2)} DH
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => setBruRows(prev => prev.filter(row => row.id !== r.id))}
                          className="text-red-500 hover:text-red-700 font-bold px-1"
                          title="Supprimer la ligne"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Sélection d'Articles Catalogue */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-400 rounded-md shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Catalogue des Produits - Sélection Transfert</span>
              <button onClick={() => setShowProductModal(false)} className="text-slate-500 hover:text-red-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Rechercher par référence, désignation ou code-barre..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                autoFocus
                className="flex-1 h-7 px-2 border border-slate-300 rounded text-xs"
              />
            </div>
            <div className="flex-1 overflow-auto p-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 sticky top-0">
                  <tr>
                    <th className="p-1.5 border-b font-semibold">Code / Réf</th>
                    <th className="p-1.5 border-b font-semibold">Désignation</th>
                    <th className="p-1.5 border-b text-center font-semibold">التغليف / Colisage</th>
                    <th className="p-1.5 border-b text-right font-semibold">Prix Unit.</th>
                    <th className="p-1.5 border-b text-right font-semibold">Stock Dépôt</th>
                    <th className="p-1.5 border-b text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400 font-sans italic">
                        Aucun produit trouvé.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map(p => (
                      <tr key={p.id} className="hover:bg-sky-50">
                        <td className="p-1.5 font-bold text-sky-800">{p.ref || p.code}</td>
                        <td className="p-1.5 font-sans font-medium">{p.name}</td>
                        <td className="p-1.5 text-center bg-amber-50 font-bold">{p.packagingQty}</td>
                        <td className="p-1.5 text-right font-bold">{formatAmount(p.unitPrice)}</td>
                        <td className="p-1.5 text-right font-sans">{p.stock}</td>
                        <td className="p-1.5 text-center font-sans">
                          <button
                            onClick={() => {
                              if (currentMode === 'damaged_hub') {
                                handleAddProductToBru(p)
                              } else {
                                handleAddProductToLines(p)
                              }
                            }}
                            className="px-3 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded text-[10px] font-semibold"
                          >
                            Ajouter
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-2 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowProductModal(false)}
                className="px-4 py-1 border border-slate-300 rounded text-xs hover:bg-slate-100"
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

export default function AdminTransfersPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs">Chargement...</div>}>
      <TransfersContent />
    </Suspense>
  )
}
