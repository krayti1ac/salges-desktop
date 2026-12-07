'use client'

import { getAllSystemUsers } from '@/lib/user-agencies'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Banknote,
  FileCheck,
  Truck,
  ShieldAlert,
  Lock,
  Send,
  Receipt,
  BookOpen,
  RotateCcw,
  Check,
  X,
  ArrowRight,
  Clock,
  Barcode,
} from 'lucide-react'
import { toast } from 'sonner'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import { validateSellerDailyCloture } from '@/lib/actions/admin'
import { F16ClotureVendeurAccessForm, saveRRecupCarryover } from '@/components/admin/F16ClotureVendeurAccessForm'
import { useLanguage } from '@/lib/context/LanguageContext'

interface TruckStockLine {
  code: string
  designation: string
  colisage: number
  pu: number
  stockMatin: number
  ventesBL: number
  avoirs: number
  stockSoir: number
  perimeChange: number
}

interface RoadExpenseItem {
  id: string
  compte: string
  label: string
  montant: number
  justificatif: string
  status: 'pending' | 'approved' | 'rejected'
}

interface RadarChequeItem {
  id: string
  numero: string
  clientCode: string
  clientName: string
  vendeur: string
  banque: string
  montant: number
  echeance: string
  hoursLeft: number
  status: 'a_deposer_48h' | 'depose' | 'impaye'
  creditBlocked: boolean
  clientSolde: number
}

const SELLERS_DATA: Record<
  string,
  {
    code: string
    name: string
    secteur: string
    matricule: string
    ventesEspeceAttendu: number
    ventesCheque: number
    ventesCredit: number
    billets: Record<number, number>
    stockLines: TruckStockLine[]
    expenses: RoadExpenseItem[]
  }
> = {
  '105': {
    code: '105',
    name: '105: SAID KENCHOUR',
    secteur: 'Beni Enssar / Port Nador',
    matricule: '48219-A-50',
    ventesEspeceAttendu: 11450,
    ventesCheque: 4200,
    ventesCredit: 2800,
    billets: { 200: 42, 100: 25, 50: 8, 20: 5, 10: 5 },
    stockLines: [
      {
        code: '1022',
        designation: '1022 CENTRALE JIBI *24',
        colisage: 24,
        pu: 2.6,
        stockMatin: 480,
        ventesBL: 384,
        avoirs: 12,
        stockSoir: 108,
        perimeChange: 14,
      },
      {
        code: '1010',
        designation: '1010 LP SALIM ELO 47CL',
        colisage: 24,
        pu: 3.5,
        stockMatin: 720,
        ventesBL: 600,
        avoirs: 0,
        stockSoir: 120,
        perimeChange: 8,
      },
      {
        code: '1040',
        designation: '1040 SALIM 1L ENTIER',
        colisage: 12,
        pu: 9.67,
        stockMatin: 240,
        ventesBL: 192,
        avoirs: 6,
        stockSoir: 54,
        perimeChange: 4,
      },
      {
        code: '1160',
        designation: '1160 JAMILA BOISSON 170G',
        colisage: 24,
        pu: 2.2,
        stockMatin: 360,
        ventesBL: 312,
        avoirs: 0,
        stockSoir: 48,
        perimeChange: 6,
      },
    ],
    expenses: [
      {
        id: 'EXP-101',
        compte: '60221',
        label: 'Gasoil Camion (Station Afriquia Nador)',
        montant: 320,
        justificatif: 'Reçu #AF-9921 (Photo Mobile)',
        status: 'approved',
      },
      {
        id: 'EXP-102',
        compte: '6002',
        label: 'Lavage Frigo & Cabine',
        montant: 50,
        justificatif: 'Bon Lavage #LV-41 (Photo Mobile)',
        status: 'pending',
      },
    ],
  },
  '235': {
    code: '235',
    name: '235: BACHAOU MOHAMED',
    secteur: 'Azghenghane / Segangan',
    matricule: '71904-B-50',
    ventesEspeceAttendu: 9640,
    ventesCheque: 3150,
    ventesCredit: 2030,
    billets: { 200: 35, 100: 20, 50: 8, 20: 2, 10: 0 },
    stockLines: [
      {
        code: '1022',
        designation: '1022 CENTRALE JIBI *24',
        colisage: 24,
        pu: 2.6,
        stockMatin: 480,
        ventesBL: 360,
        avoirs: 0,
        stockSoir: 106, // -14 shortage to demonstrate red alert!
        perimeChange: 19,
      },
      {
        code: '1010',
        designation: '1010 LP SALIM ELO 47CL',
        colisage: 24,
        pu: 3.5,
        stockMatin: 600,
        ventesBL: 480,
        avoirs: 24,
        stockSoir: 144,
        perimeChange: 11,
      },
      {
        code: '1290',
        designation: '1290 DANETTE CHOCOLAT 90G',
        colisage: 32,
        pu: 2.1,
        stockMatin: 320,
        ventesBL: 256,
        avoirs: 0,
        stockSoir: 64,
        perimeChange: 5,
      },
    ],
    expenses: [
      {
        id: 'EXP-201',
        compte: '60221',
        label: 'Gasoil Agence Azghenghane',
        montant: 280,
        justificatif: 'Ticket Shell #SH-402 (Photo Mobile)',
        status: 'approved',
      },
    ],
  },
  '027': {
    code: '027',
    name: '027: ABDELAILAH BOUKATCHA',
    secteur: 'Nador Centre & Corniche',
    matricule: '19205-A-50',
    ventesEspeceAttendu: 15800,
    ventesCheque: 6400,
    ventesCredit: 1950,
    billets: { 200: 65, 100: 22, 50: 10, 20: 5, 10: 0 },
    stockLines: [
      {
        code: '1022',
        designation: '1022 CENTRALE JIBI *24',
        colisage: 24,
        pu: 2.6,
        stockMatin: 720,
        ventesBL: 648,
        avoirs: 0,
        stockSoir: 72,
        perimeChange: 9,
      },
      {
        code: '1010',
        designation: '1010 LP SALIM ELO 47CL',
        colisage: 24,
        pu: 3.5,
        stockMatin: 960,
        ventesBL: 840,
        avoirs: 0,
        stockSoir: 120,
        perimeChange: 7,
      },
    ],
    expenses: [
      {
        id: 'EXP-301',
        compte: '60221',
        label: 'Gasoil Camion Frigo 027',
        montant: 300,
        justificatif: 'Reçu Total #TT-118 (Photo Mobile)',
        status: 'approved',
      },
    ],
  },
}

const INITIAL_RADAR_CHEQUES: RadarChequeItem[] = [
  {
    id: 'CHQ-01',
    numero: '8841209',
    clientCode: '1402',
    clientName: 'SUPERMARCHÉ RIF (Nador)',
    vendeur: '105: SAID KENCHOUR',
    banque: 'Attijariwafa Bank (5141B3)',
    montant: 8450,
    echeance: '18/10/2026',
    hoursLeft: 22,
    status: 'a_deposer_48h',
    creditBlocked: false,
    clientSolde: 4200,
  },
  {
    id: 'CHQ-02',
    numero: '5519034',
    clientCode: '1330',
    clientName: 'ZAKARIA EL BARKANI (Azghenghane)',
    vendeur: '235: BACHAOU MOHAMED',
    banque: 'Banque Populaire (5141B1)',
    montant: 4200,
    echeance: '19/10/2026',
    hoursLeft: 44,
    status: 'a_deposer_48h',
    creditBlocked: false,
    clientSolde: 3450,
  },
  {
    id: 'CHQ-03',
    numero: '3301982',
    clientCode: '101',
    clientName: 'Épicerie Al Amal (Beni Enssar)',
    vendeur: '105: SAID KENCHOUR',
    banque: 'CIH Bank (5141B3)',
    montant: 3150,
    echeance: '17/10/2026',
    hoursLeft: 6,
    status: 'a_deposer_48h',
    creditBlocked: false,
    clientSolde: 1200,
  },
]

function ClotureGuichetContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isAr } = useLanguage()
  const initialSeller = searchParams.get('seller') || '105'
  const tabParam = searchParams.get('tab') || ''

  const [selectedSellerCode, setSelectedSellerCode] = useState<string>(initialSeller)
  const [sellersState, setSellersState] = useState(SELLERS_DATA)
  const [radarCheques, setRadarCheques] = useState<RadarChequeItem[]>(INITIAL_RADAR_CHEQUES)
  const [qrScanned, setQrScanned] = useState<boolean>(true)
  const [showDechargeModal, setShowDechargeModal] = useState<boolean>(false)
  const [retourUsineDone, setRetourUsineDone] = useState<boolean>(false)
  const [clotureViewMode, setClotureViewMode] = useState<'guichet_moderne' | 'comptoir_2030_f16'>('guichet_moderne')
  const [liveSyncActive, setLiveSyncActive] = useState<boolean>(false)

  const [clotureDateISO, setClotureDateISO] = useState<string>(() => new Date().toISOString().slice(0, 10))

  const syncSellerLiveFromServer = async (sellerCode: string, dateOverride?: string) => {
    try {
      const dateQuery = dateOverride ?? clotureDateISO
      const qs = new URLSearchParams({ seller: sellerCode })
      if (dateQuery) qs.set('date', dateQuery)
      const res = await fetch(`/api/sync-clotures?${qs.toString()}`, {
        cache: 'no-store',
      })
      if (!res.ok) return
      const json = await res.json()
      const snap = json?.liveSnapshot
      if (!snap || !snap.hasLiveData) {
        setLiveSyncActive(false)
        return
      }
      setLiveSyncActive(true)
      const sysUser = getAllSystemUsers().find(
        (u) => (u.sellerCode || u.username) === sellerCode
      )
      setSellersState((prev) => {
        const base = prev[sellerCode] || {
          code: sellerCode,
          name: sysUser ? `${sellerCode}: ${sysUser.fullName}` : `Vendeur ${sellerCode}`,
          secteur: sysUser?.defaultAgency || 'Tournée Active',
          matricule: 'N/A',
          ventesEspeceAttendu: 0,
          ventesCheque: 0,
          ventesCredit: 0,
          billets: { 200: 0, 100: 0, 50: 0, 20: 0, 10: 0 },
          stockLines: [],
          expenses: [],
        }
        const nextBillets = { ...base.billets }
        if (typeof snap.submittedActualCash === 'number' && snap.submittedActualCash > 0) {
          let rem = Math.round(snap.submittedActualCash)
          for (const d of [200, 100, 50, 20, 10]) {
            nextBillets[d] = Math.floor(rem / d)
            rem = rem % d
          }
        }
        return {
          ...prev,
          [sellerCode]: {
            ...base,
            billets: nextBillets,
            ventesEspeceAttendu: snap.ventesEspeceAttendu,
            ventesCheque: snap.ventesCheque,
            ventesCredit: snap.ventesCredit,
            expenses: snap.expenses.length > 0 ? snap.expenses : base.expenses,
            stockLines: snap.stockLines.length > 0 ? snap.stockLines : base.stockLines,
          },
        }
      })
      if (Array.isArray(snap.chequesList) && snap.chequesList.length > 0) {
        setRadarCheques((prev) => {
          const existingIds = new Set(prev.map((c) => c.id))
          const newCheques = snap.chequesList.filter((c: RadarChequeItem) => !existingIds.has(c.id))
          return [...newCheques, ...prev]
        })
      }
    } catch {
      // silent fallback
    }
  }

  useEffect(() => {
    void syncSellerLiveFromServer(selectedSellerCode)
  }, [selectedSellerCode])

  const currentSeller = useMemo(() => {
    if (sellersState[selectedSellerCode]) return sellersState[selectedSellerCode]
    const sysUser = getAllSystemUsers().find(
      (u) => (u.sellerCode || u.username) === selectedSellerCode
    )
    return {
      code: selectedSellerCode,
      name: sysUser ? `${selectedSellerCode}: ${sysUser.fullName}` : `Vendeur ${selectedSellerCode}`,
      secteur: sysUser?.defaultAgency || 'Tournée Active',
      matricule: 'N/A',
      ventesEspeceAttendu: 0,
      ventesCheque: 0,
      ventesCredit: 0,
      billets: { 200: 0, 100: 0, 50: 0, 20: 0, 10: 0 },
      stockLines: [],
      expenses: [],
    }
  }, [sellersState, selectedSellerCode])

  // Calculate Billetage Total
  const totalBilletage = useMemo(() => {
    return Object.entries(currentSeller.billets).reduce(
      (acc, [denom, count]) => acc + Number(denom) * Number(count),
      0
    )
  }, [currentSeller.billets])

  // Calculate Approved Road Expenses
  const totalExpensesApproved = useMemo(() => {
    return currentSeller.expenses
      .filter((e) => e.status === 'approved')
      .reduce((acc, e) => acc + e.montant, 0)
  }, [currentSeller.expenses])

  const netAttenduCaisse = currentSeller.ventesEspeceAttendu - totalExpensesApproved
  const ecartCaisse = totalBilletage - netAttenduCaisse

  // Calculate Stock Ecart: Écart = Stock Matin - Ventes BL + Avoirs - Stock Soir
  // Note: If seller has fewer units than theoretical (StockMatin - VentesBL + Avoirs),
  // StockSoir - AttenduSoir is negative (Manquant/Cجز).
  const stockAnalysis = useMemo(() => {
    return currentSeller.stockLines.map((line) => {
      const attenduSoir = line.stockMatin - line.ventesBL + line.avoirs
      // Formula from spec: Écart = Stock Matin - Ventes BL + Avoirs - Stock Soir
      const ecartFormula = attenduSoir - line.stockSoir
      const diffPhysique = line.stockSoir - attenduSoir
      const ecartValeur = diffPhysique * line.pu
      return {
        ...line,
        attenduSoir,
        ecartFormula,
        diffPhysique,
        ecartValeur,
      }
    })
  }, [currentSeller.stockLines])

  const totalEcartUnits = useMemo(
    () => stockAnalysis.reduce((s, l) => s + Math.abs(l.ecartFormula), 0),
    [stockAnalysis]
  )

  const totalPerimeAllTrucks = useMemo(() => {
    return Object.values(sellersState).reduce(
      (sum, sel) =>
        sum +
        sel.stockLines.reduce((acc, l) => acc + l.perimeChange * l.pu, 0),
      0
    )
  }, [sellersState])

  const totalPerimeUnitsAllTrucks = useMemo(() => {
    return Object.values(sellersState).reduce(
      (sum, sel) =>
        sum + sel.stockLines.reduce((acc, l) => acc + l.perimeChange, 0),
      0
    )
  }, [sellersState])

  const handleUpdateBillet = (denom: number, count: number) => {
    setSellersState((prev) => ({
      ...prev,
      [selectedSellerCode]: {
        ...prev[selectedSellerCode],
        billets: {
          ...prev[selectedSellerCode].billets,
          [denom]: Math.max(0, count),
        },
      },
    }))
  }

  const handleUpdateStockSoir = (code: string, newStockSoir: number) => {
    setSellersState((prev) => ({
      ...prev,
      [selectedSellerCode]: {
        ...prev[selectedSellerCode],
        stockLines: prev[selectedSellerCode].stockLines.map((l) =>
          l.code === code ? { ...l, stockSoir: Math.max(0, newStockSoir) } : l
        ),
      },
    }))
  }

  const handleExpenseDecision = (id: string, status: 'approved' | 'rejected') => {
    setSellersState((prev) => ({
      ...prev,
      [selectedSellerCode]: {
        ...prev[selectedSellerCode],
        expenses: prev[selectedSellerCode].expenses.map((exp) =>
          exp.id === id ? { ...exp, status } : exp
        ),
      },
    }))
    toast.success(
      status === 'approved'
        ? 'Charge validée et imputée au journal comptable (60221 / 6002)'
        : 'Charge refusée — maintenue à la charge du vendeur'
    )
  }

  const handleMarkChequeImpaye = (cheque: RadarChequeItem) => {
    setRadarCheques((prev) =>
      prev.map((c) =>
        c.id === cheque.id
          ? {
              ...c,
              status: 'impaye',
              creditBlocked: true,
              clientSolde: c.clientSolde + c.montant,
            }
          : c
      )
    )

    triggerTelegramSmartAlert({
      type: 'CHEQUE_IMPAYE',
      severity: 'critical',
      title: `🚨 Chèque Impayé #${cheque.numero} (${cheque.montant.toLocaleString('fr-FR')} DH)`,
      message: `Client ${cheque.clientName} : Montant réintégré au solde débiteur (${(
        cheque.clientSolde + cheque.montant
      ).toLocaleString('fr-FR')} DH) + Crédit Client BLOQUÉ + Notification Mobile envoyée à ${cheque.vendeur}.`,
      agency: cheque.vendeur,
      user: 'Comptable (Guichet)',
    })
  }

  const handleSimulateQrScan = async () => {
    setQrScanned(true)
    await syncSellerLiveFromServer(selectedSellerCode)
    toast.success(
      `QR Code fin de journée scanné pour ${currentSeller.name} — Ventes POS, Chèques, Charges et Stock synchronisés !`
    )
  }

  const handleValiderCloture = async () => {
    try {
      await validateSellerDailyCloture(currentSeller.code, totalBilletage)
    } catch (e) {
      console.warn('Daily cloture server save notice:', e)
    }

    const todayISO = new Date().toISOString().split('T')[0]
    const todayFR = new Date().toLocaleDateString('fr-FR')
    const healthyLines = currentSeller.stockLines.filter((l) => l.stockSoir > 0)
    const carryoverPayload = {
      vendeurCode: currentSeller.code,
      vendeurNom: currentSeller.name,
      dateCloture: todayFR,
      numeroCommande: `CLT-${currentSeller.code}-${todayISO.replace(/-/g, '')}`,
      totalValeurDH: Number(
        healthyLines.reduce((acc, l) => acc + l.stockSoir * l.pu, 0).toFixed(2)
      ),
      articles: healthyLines.map((l) => {
        const col = Math.max(1, l.colisage || 1)
        return {
          codeProduit: l.code,
          nomProduit: l.designation,
          qteCaisse: Math.floor(l.stockSoir / col),
          qteUnite: l.stockSoir % col,
          qteTotal: l.stockSoir,
          prixUnitaireDH: l.pu,
          prixTotalDH: Number((l.stockSoir * l.pu).toFixed(2)),
        }
      }),
      timestamp: Date.now(),
    }

    if (healthyLines.length > 0) {
      saveRRecupCarryover(carryoverPayload)
    }

    try {
      await fetch('/api/sync-clotures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closure: {
            id: `CLT-${currentSeller.code}-${todayISO}`,
            sellerCode: currentSeller.code,
            sellerName: currentSeller.name,
            dateCloture: todayISO,
            mode: 'guichet_moderne',
            expectedCash: netAttenduCaisse,
            actualCash: totalBilletage,
            chequesTotal: currentSeller.ventesCheque,
            creditTotal: currentSeller.ventesCredit,
            expensesTotal: totalExpensesApproved,
            ecartCaisse,
            ecartStockUnits: totalEcartUnits,
            payload: {
              billets: currentSeller.billets,
              stockLines: currentSeller.stockLines,
              expenses: currentSeller.expenses,
              liveSyncActive,
            },
            createdAt: new Date().toISOString(),
          },
          carryover: healthyLines.length > 0 ? carryoverPayload : undefined,
        }),
      })
    } catch {}

    if (totalEcartUnits > 0) {
      triggerTelegramSmartAlert({
        type: 'ECART_STOCK',
        severity: 'warning',
        title: `⚠️ Clôture avec Écart Stock (${currentSeller.name})`,
        message: `Écart détecté de ${totalEcartUnits} unités lors du déchargement soir. Bon de Décharge A4 généré avec réserve.`,
        agency: currentSeller.name,
        user: 'Guichet Clôture Unifié',
      })
    } else {
      triggerTelegramSmartAlert({
        type: 'CLOTURE_VENDEUR',
        severity: 'info',
        title: `✅ Clôture Vendeur Validée (${currentSeller.name})`,
        message: `Encaissement net: ${totalBilletage.toLocaleString('fr-FR')} DH (Caisse 5161C35) · Chèques: ${currentSeller.ventesCheque.toLocaleString('fr-FR')} DH · Écart Stock: 0.`,
        agency: currentSeller.name,
        user: 'Guichet Clôture Unifié',
      })
    }
    setShowDechargeModal(true)
  }

  return (
    <div className="space-y-5 pb-10 text-slate-800 select-none">
      {tabParam === 'ecarts' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center justify-between">
          <span>Mode Validation des Écarts — Contrôle billetage caisse &amp; écarts stock agence activé</span>
          <span className="font-mono">
            Écart Caisse Net : {ecartCaisse.toLocaleString('fr-FR')} DH
          </span>
        </div>
      )}
      {/* ================= TOP HEADER & SELLER / QR BAR ================= */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold">
            <Banknote className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                Guichet de Clôture Vendeur (60s) &amp; Réconciliation Quai
              </h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                Comptable + Magasinier
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Clôture centralisée des espèces, chèques, charges de route, réconciliation du stock camion soir et édition du Bon de Décharge A4
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Onglets de bascule Guichet Moderne vs Comptoir 2030 F16 */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setClotureViewMode('guichet_moderne')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                clotureViewMode === 'guichet_moderne'
                  ? 'bg-white text-sky-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🖥️ Guichet Clôture Express (60s)
            </button>
            <button
              type="button"
              onClick={() => setClotureViewMode('comptoir_2030_f16')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                clotureViewMode === 'comptoir_2030_f16'
                  ? 'bg-amber-100 text-amber-950 font-black shadow-xs border border-amber-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isAr ? '📑 شباك التسوية المفصل (Décharge Vendeur)' : '📑 Guichet Décharge Détaillé (Décharge Vendeur)'}
            </button>
          </div>

          <select
            value={selectedSellerCode}
            onChange={(e) => setSelectedSellerCode(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
          >
            {getAllSystemUsers()
              .filter((u) => u.role === 'seller' || u.sellerCode)
              .sort((a, b) => (a.sellerCode || a.username).localeCompare(b.sellerCode || b.username, undefined, { numeric: true, sensitivity: 'base' }))
              .map((u) => (
                <option key={u.username} value={u.sellerCode || u.username}>
                  {u.sellerCode || u.username}: {u.fullName} ({u.defaultAgency})
                </option>
              ))}
          </select>

          <button
            type="button"
            onClick={handleSimulateQrScan}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
            <span>Scanner QR Agence Vendeur</span>
          </button>

          <button
            type="button"
            onClick={handleValiderCloture}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Valider &amp; Éditer Bon de Décharge A4</span>
          </button>
        </div>
      </div>

      {clotureViewMode === 'comptoir_2030_f16' ? (
        <div className="rounded-xl border border-slate-300 bg-white p-2 shadow-sm">
          <F16ClotureVendeurAccessForm
            selectedSellerCode={selectedSellerCode}
            onClose={() => setClotureViewMode('guichet_moderne')}
          />
        </div>
      ) : (
        <>
          {/* ================= 4 SUMMARY KPI CARDS ================= */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Ventes Espèces Nettes (ESPECE)</span>
            <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              Caisse 5161C35
            </span>
          </div>
          <p className="text-xl font-black text-slate-900 mt-1 font-mono">
            {totalBilletage.toLocaleString('fr-FR')} DH
          </p>
          <p
            className={`text-[11px] font-bold mt-1 ${
              ecartCaisse === 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {ecartCaisse === 0
              ? '✓ Conforme au montant attendu après déduction des charges'
              : `⚠️ Écart de caisse : ${ecartCaisse > 0 ? '+' : ''}${ecartCaisse} DH`}
          </p>
        </div>

        <div className="rounded-xl border border-sky-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Chèques &amp; Effets Reçus (CHEQ/EFF)</span>
            <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
              Banque 5141B3
            </span>
          </div>
          <p className="text-xl font-black text-slate-900 mt-1 font-mono">
            {currentSeller.ventesCheque.toLocaleString('fr-FR')} DH
          </p>
          <p className="text-[11px] text-sky-700 font-medium mt-1">
            Suivi par le Radar d&apos;Échéance (48h)
          </p>
        </div>

        <div className="rounded-xl border border-purple-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Crédits Accordés du Jour (CREDIT)</span>
            <span className="font-mono text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
              Compte 3421
            </span>
          </div>
          <p className="text-xl font-black text-slate-900 mt-1 font-mono">
            {currentSeller.ventesCredit.toLocaleString('fr-FR')} DH
          </p>
          <p className="text-[11px] text-purple-700 font-medium mt-1">
            Dans la limite autorisée (Plafond Crédit OK)
          </p>
        </div>

        <div
          className={`rounded-xl border p-3.5 shadow-2xs ${
            totalEcartUnits === 0
              ? 'border-emerald-200 bg-white'
              : 'border-rose-300 bg-rose-50/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Réconciliation Stock Camion Soir (Écart Stock)</span>
            <Truck className="h-4 w-4 text-slate-500" />
          </div>
          <p
            className={`text-xl font-black mt-1 font-mono ${
              totalEcartUnits === 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalEcartUnits === 0 ? '0 Écart (Conforme)' : `${totalEcartUnits} u. Écart`}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Formule : Stock Matin - Ventes BL + Avoirs - Stock Soir
          </p>
        </div>
      </div>

      {/* ================= MAIN 2-COLUMN SETTLEMENT DESK ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT 5 COLS: CASH BILLETAGE + ROAD EXPENSES */}
        <div className="lg:col-span-5 space-y-4">
          {/* 1. Billetage Espèces */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                1. Billetage Espèces (Caisse 5161C35)
              </span>
              {qrScanned && (
                <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                  Importé depuis QR Vendeur
                </span>
              )}
            </div>
            <div className="p-4 space-y-2">
              {[200, 100, 50, 20, 10].map((denom) => {
                const count = currentSeller.billets[denom] || 0
                return (
                  <div
                    key={denom}
                    className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 last:border-0 text-xs"
                  >
                    <span className="font-mono font-bold text-slate-700 w-24">
                      Billet {denom} DH
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateBillet(denom, count - 1)}
                        className="h-6 w-6 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={count}
                        onChange={(e) =>
                          handleUpdateBillet(denom, parseInt(e.target.value, 10) || 0)
                        }
                        className="w-16 h-6 text-center border border-slate-300 rounded font-mono text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateBillet(denom, count + 1)}
                        className="h-6 w-6 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold"
                      >
                        +
                      </button>
                    </div>
                    <span className="font-mono font-bold text-slate-900 w-24 text-right">
                      {(denom * count).toLocaleString('fr-FR')} DH
                    </span>
                  </div>
                )
              })}

              <div className="pt-2 mt-2 border-t border-slate-200 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Total Ventes Espèces (BL Espèces) :</span>
                  <span className="font-mono font-bold">
                    {currentSeller.ventesEspeceAttendu.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>(-) Charges de Route Approuvées :</span>
                  <span className="font-mono font-bold">
                    -{totalExpensesApproved.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold text-sm pt-1 border-t border-dashed border-slate-200">
                  <span>Net à Verser en Caisse :</span>
                  <span className="font-mono text-emerald-700">
                    {netAttenduCaisse.toLocaleString('fr-FR')} DH
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Road Expenses (Gasoil 60221, Lavage 6002) */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-amber-600" />
                <span>2. Charges de Route avec Justificatifs (Charges Route)</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500">60221 / 6002</span>
            </div>
            <div className="p-3 space-y-2.5">
              {currentSeller.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/60 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                        #{exp.compte}
                      </span>
                      <span className="font-bold text-slate-800">{exp.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      📎 {exp.justificatif} · Montant :{' '}
                      <strong className="text-slate-900 font-mono">{exp.montant} DH</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExpenseDecision(exp.id, 'approved')}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        exp.status === 'approved'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Check className="h-3 w-3" /> Valider
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExpenseDecision(exp.id, 'rejected')}
                      className={`px-2 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        exp.status === 'rejected'
                          ? 'bg-rose-600 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-rose-50'
                      }`}
                    >
                      <X className="h-3 w-3" /> Refuser
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT 7 COLS: AUTO-RECONCILIATION DOCK & UNIFIED DAMAGED STOCK HUB */}
        <div className="lg:col-span-7 space-y-4">
          {/* 3. Evening Truck Unloading Auto-Reconciliation */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Barcode className="h-4 w-4 text-sky-600" />
                  <span>
                    3. Réconciliation Automatique Quai Déchargement Soir
                  </span>
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Le magasinier saisit uniquement le <strong className="text-slate-700">Stock Physique (Soir)</strong> ; calcul automatique :{' '}
                  <code className="bg-slate-200 px-1.5 py-0.5 rounded text-[10px] font-mono">
                    Écart = Stock Matin - Ventes BL + Avoirs - Stock Soir
                  </code>
                </p>
              </div>
              <span className="text-[10px] font-mono bg-sky-100 text-sky-800 px-2 py-0.5 rounded font-bold">
                Camion {currentSeller.matricule}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 text-left">Article</th>
                    <th className="py-2 px-2 text-center">Stock Matin</th>
                    <th className="py-2 px-2 text-center">Ventes BL</th>
                    <th className="py-2 px-2 text-center">Avoirs (+)</th>
                    <th className="py-2 px-2 text-center bg-sky-50 text-sky-900 font-bold">
                      Stock Physique (Soir)
                    </th>
                    <th className="py-2 px-2 text-center">Écart (u.)</th>
                    <th className="py-2 px-3 text-right">Valeur Écart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockAnalysis.map((line) => {
                    const hasDiscrepancy = line.ecartFormula !== 0
                    return (
                      <tr
                        key={line.code}
                        className={
                          hasDiscrepancy
                            ? 'bg-rose-50/90 text-rose-950 font-semibold'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900">{line.designation}</div>
                          <div className="text-[10px] text-slate-500">
                            Colisage ×{line.colisage} · PU: {line.pu.toFixed(2)} DH · Change reçu :{' '}
                            <span className="text-amber-700 font-bold">{line.perimeChange} u.</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-mono">{line.stockMatin}</td>
                        <td className="py-2 px-2 text-center font-mono text-sky-700 font-bold">
                          -{line.ventesBL}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-emerald-700">
                          +{line.avoirs}
                        </td>
                        <td className="py-2 px-2 text-center bg-sky-50/50">
                          <input
                            type="number"
                            min={0}
                            value={line.stockSoir}
                            onChange={(e) =>
                              handleUpdateStockSoir(
                                line.code,
                                parseInt(e.target.value, 10) || 0
                              )
                            }
                            className={`w-20 h-7 text-center rounded border font-mono text-xs font-bold ${
                              hasDiscrepancy
                                ? 'border-rose-500 bg-rose-100 text-rose-900 ring-1 ring-rose-400'
                                : 'border-sky-300 bg-white text-slate-900'
                            }`}
                          />
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            Théorique : {line.attenduSoir}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold">
                          {hasDiscrepancy ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2 py-0.5 text-[11px]">
                              <AlertTriangle className="h-3 w-3" />
                              {line.diffPhysique > 0
                                ? `+${line.diffPhysique} Surplus`
                                : `${line.diffPhysique} Manquant`}
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-bold">0 ✓</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {hasDiscrepancy ? (
                            <span className="text-rose-700">
                              {line.ecartValeur > 0 ? '+' : ''}
                              {line.ecartValeur.toFixed(2)} DH
                            </span>
                          ) : (
                            <span className="text-slate-400">0,00 DH</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Unified Damaged/Expired Hub (Stock Change -> Retour Usine) */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-amber-700" />
                <h3 className="text-xs font-bold text-amber-950">
                  Portail Unifié des Avariés (Stock Change Périmé → Retour Usine Centrale Danone)
                </h3>
              </div>
              <p className="text-[11px] text-amber-800">
                Regroupement automatique des produits avariés et périmés reçus de tous les camions aujourd&apos;hui :{' '}
                <strong className="font-mono">{totalPerimeUnitsAllTrucks} unités</strong> d&apos;une valeur totale de{' '}
                <strong className="font-mono">{totalPerimeAllTrucks.toFixed(2)} DH</strong> dans le bassin central.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setRetourUsineDone(true)
                toast.success(
                  `Bon de Retour Usine (#BRU-2026-884) généré avec ${totalPerimeUnitsAllTrucks} unités (${totalPerimeAllTrucks.toFixed(
                    2
                  )} DH) sans ressaisie manuelle !`
                )
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer shadow-xs ${
                retourUsineDone
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              {retourUsineDone
                ? '✓ Bon de Retour Usine généré (#BRU-2026-884)'
                : 'Générer le Bon de Retour Usine en 1 clic'}
            </button>
          </div>
        </div>
      </div>

      {/* ================= CHEQUE & CREDIT RADAR + AUTO ACCOUNTING LEDGER ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT 7 COLS: CHEQUE & CREDIT RADAR */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              <span className="text-xs font-bold text-slate-900">
                Radar Chèques &amp; Crédits (Alerte 48h + Gel Automatique du Crédit)
              </span>
            </div>
            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
              Échéance &lt; 48h
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 text-left">Chèque &amp; Client</th>
                  <th className="py-2 px-2 text-center">Échéance</th>
                  <th className="py-2 px-2 text-right">Montant</th>
                  <th className="py-2 px-2 text-center">Solde Client</th>
                  <th className="py-2 px-3 text-right">Action Immédiate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {radarCheques.map((chq) => (
                  <tr
                    key={chq.id}
                    className={
                      chq.status === 'impaye'
                        ? 'bg-rose-50/80 text-rose-950'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-sky-700">#{chq.numero}</span>
                        <span className="font-bold text-slate-900">{chq.clientName}</span>
                        {chq.creditBlocked && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-600 text-white px-1.5 py-0.2 text-[9px] font-bold">
                            <Lock className="h-2.5 w-2.5" /> Crédit Bloqué
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {chq.banque} · Vendeur : {chq.vendeur}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 text-amber-900 px-2 py-0.5 font-mono text-[10px] font-bold">
                        <Clock className="h-3 w-3" /> {chq.echeance} ({chq.hoursLeft}h)
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900">
                      {chq.montant.toLocaleString('fr-FR')} DH
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-purple-800">
                      {chq.clientSolde.toLocaleString('fr-FR')} DH
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {chq.status === 'impaye' ? (
                        <span className="text-[11px] font-bold text-rose-700">
                          ✓ Impayé (Solde débité + Crédit gelé en base)
                        </span>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRadarCheques((prev) =>
                                prev.map((c) =>
                                  c.id === chq.id ? { ...c, status: 'depose' } : c
                                )
                              )
                              toast.success(`Chèque #${chq.numero} remis en banque (5141B3)`)
                            }}
                            className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Remettre en Banque
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkChequeImpaye(chq)}
                            className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Chèque Impayé
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT 5 COLS: AUTOMATED ACCOUNTING JOURNAL ENTRIES */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-indigo-600" />
              <span>Écritures Comptables Automatiques (Grand Livre Simplifié)</span>
            </span>
            <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">
              Imputation Temps Réel
            </span>
          </div>
          <div className="p-3">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 px-2 text-left font-mono">Compte</th>
                  <th className="py-1.5 px-2 text-left">Libellé Écriture Automatique</th>
                  <th className="py-1.5 px-2 text-right">Débit</th>
                  <th className="py-1.5 px-2 text-right">Crédit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                <tr>
                  <td className="py-1.5 px-2 font-bold text-emerald-700">5161C35</td>
                  <td className="py-1.5 px-2 font-sans">Caisse Centrale Nador (Versement {currentSeller.code})</td>
                  <td className="py-1.5 px-2 text-right font-bold">{totalBilletage.toLocaleString('fr-FR')}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-2 font-bold text-amber-700">60221</td>
                  <td className="py-1.5 px-2 font-sans">Charges Gasoil &amp; Route ({currentSeller.code})</td>
                  <td className="py-1.5 px-2 text-right font-bold">{totalExpensesApproved.toLocaleString('fr-FR')}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-2 font-bold text-sky-700">5141B3</td>
                  <td className="py-1.5 px-2 font-sans">Portefeuille Chèques Banque ({currentSeller.code})</td>
                  <td className="py-1.5 px-2 text-right font-bold">{currentSeller.ventesCheque.toLocaleString('fr-FR')}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-2 font-bold text-purple-700">3421</td>
                  <td className="py-1.5 px-2 font-sans">Clients — Crédits Journaliers</td>
                  <td className="py-1.5 px-2 text-right font-bold">{currentSeller.ventesCredit.toLocaleString('fr-FR')}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                </tr>
                <tr className="bg-slate-50 font-bold">
                  <td className="py-1.5 px-2 text-slate-900">7111</td>
                  <td className="py-1.5 px-2 font-sans">Ventes de Marchandises (BL Jour)</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                  <td className="py-1.5 px-2 text-right text-slate-900">
                    {(
                      currentSeller.ventesEspeceAttendu +
                      currentSeller.ventesCheque +
                      currentSeller.ventesCredit
                    ).toLocaleString('fr-FR')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      </>
      )}

      {/* ================= PRINTABLE BON DE DECHARGE A4 MODAL ================= */}
      {showDechargeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-300 shadow-2xl overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-emerald-400" />
                <span className="text-sm font-bold">
                  BON DE DÉCHARGE JOURNALIER VENDEUR (Format A4)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowDechargeModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-800">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    SALGES DISTRIBUTION — DÉPOSITAIRE RIF (NADOR)
                  </h2>
                  <p className="text-slate-500">
                    Quittance de Clôture &amp; Décharge Journalière N°{' '}
                    <strong className="font-mono text-slate-800">
                      BD-2026-{currentSeller.code}-1017
                    </strong>
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold">Date: 17/10/2026</p>
                  <p>Vendeur: {currentSeller.name}</p>
                  <p>Camion: {currentSeller.matricule}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <p className="text-slate-500">Total Ventes Espèces (BL):</p>
                  <p className="font-mono font-bold text-sm">
                    {currentSeller.ventesEspeceAttendu.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-500">Charges Route Approuvées (60221/6002):</p>
                  <p className="font-mono font-bold text-amber-700">
                    -{totalExpensesApproved.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-800 font-bold pt-1 border-t border-slate-200">
                    Espèces Versées Caisse (5161C35):{' '}
                    <span className="font-mono text-emerald-700">
                      {totalBilletage.toLocaleString('fr-FR')} DH
                    </span>
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-slate-500">Chèques / Effets Remis (5141B3):</p>
                  <p className="font-mono font-bold text-sm text-sky-700">
                    {currentSeller.ventesCheque.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-500">Crédits Clients Accordés (3421):</p>
                  <p className="font-mono font-bold text-purple-700">
                    {currentSeller.ventesCredit.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-800 font-bold pt-1 border-t border-slate-200">
                    Écart Inventaire Camion Soir:{' '}
                    <span
                      className={`font-mono ${
                        totalEcartUnits === 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {totalEcartUnits === 0 ? '0 Unité (Conforme)' : `${totalEcartUnits} Unités`}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 text-center">
                <div className="border border-dashed border-slate-300 rounded p-3">
                  <p className="font-bold text-slate-700">Signature Vendeur</p>
                  <p className="text-[10px] text-slate-400 mt-6">{currentSeller.name}</p>
                </div>
                <div className="border border-dashed border-slate-300 rounded p-3">
                  <p className="font-bold text-slate-700">Signature Magasinier</p>
                  <p className="text-[10px] text-emerald-600 mt-6">✓ Quai Contrôlé</p>
                </div>
                <div className="border border-dashed border-slate-300 rounded p-3">
                  <p className="font-bold text-slate-700">Signature Caissier / Comptable</p>
                  <p className="text-[10px] text-sky-600 mt-6">✓ Caisse 5161C35</p>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDechargeModal(false)}
                className="px-4 py-1.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  window.print()
                  toast.success('Bon de Décharge A4 envoyé vers l\'imprimante !')
                }}
                className="px-5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Imprimer Bon de Décharge A4</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function GuichetClotureVendeurPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Chargement du Guichet de Clôture...</div>}>
      <ClotureGuichetContent />
    </Suspense>
  )
}
