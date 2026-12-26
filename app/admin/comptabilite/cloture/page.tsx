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
import {
  buildDailyExecutiveDigest,
  formatDailyDigestTelegramMessage,
} from '@/lib/admin/executive-digest-engine'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { validateSellerDailyCloture } from '@/lib/actions/admin'
import { F16ClotureVendeurAccessForm, saveRRecupCarryover } from '@/components/admin/F16ClotureVendeurAccessForm'
import { useLanguage } from '@/lib/context/LanguageContext'
import ClotureStagedAuditBar from '@/components/admin/comptabilite/ClotureStagedAuditBar'
import ClotureClientQuickValidateModal from '@/components/admin/comptabilite/ClotureClientQuickValidateModal'
import ClotureAuditLogPanel from '@/components/admin/comptabilite/ClotureAuditLogPanel'
import {
  extractPosTicketZSnapshot,
  evaluateClientAuditRows,
  evaluateStockAndChangeAudit,
  evaluateFinancialComparison,
  canFinalizeDeskCloture,
  createClotureLogEntry,
} from '@/lib/comptabilite/cloture-audit-utils'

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
        justificatif: 'ReÃ§u #AF-9921 (Photo Mobile)',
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
        justificatif: 'ReÃ§u Total #TT-118 (Photo Mobile)',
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
    clientName: 'SUPERMARCHÃ‰ RIF (Nador)',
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
    clientName: 'Ã‰picerie Al Amal (Beni Enssar)',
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

  // Batch 2 staged audit state
  const [guichetClosures, setGuichetClosures] = useState<Array<Record<string, any>>>([])
  const [posSnapshot, setPosSnapshot] = useState<any>(null)
  const [auditClients, setAuditClients] = useState<Array<Record<string, any>>>([])
  const [auditLog, setAuditLog] = useState<any[]>([])
  const [showClientModal, setShowClientModal] = useState<boolean>(false)
  const [activeClient, setActiveClient] = useState<any>(null)
  const [overrideReason, setOverrideReason] = useState<string>('')
  const [finalizeStatus, setFinalizeStatus] = useState<'idle' | 'success' | 'blocked'>('idle')
  const [autoSendDigestOnClose, setAutoSendDigestOnClose] = useState<boolean>(false)
  const [digestSendStatus, setDigestSendStatus] = useState<'idle' | 'sent' | 'error'>('idle')

  const [clotureDateISO, setClotureDateISO] = useState<string>(() => new Date().toISOString().slice(0, 10))

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('salges_cloture_auto_telegram_digest_v1')
      if (saved === 'true') setAutoSendDigestOnClose(true)
    } catch {
      // ignore storage errors
    }
  }, [])

  const handleToggleAutoDigest = (checked: boolean) => {
    setAutoSendDigestOnClose(checked)
    safeLocalStorageSetItem('salges_cloture_auto_telegram_digest_v1', checked ? 'true' : 'false')
  }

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
          secteur: sysUser?.defaultAgency || 'TournÃ©e Active',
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

  // Batch 2: fetch guichet closures (phone pos_ticket_z snapshots)
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        const qs = new URLSearchParams({ seller: selectedSellerCode })
        if (clotureDateISO) qs.set('date', clotureDateISO)
        const res = await fetch(`/api/sync-clotures?${qs.toString()}`, { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (cancelled) return
        const closures = Array.isArray(json?.guichetClosures) ? json.guichetClosures : []
        setGuichetClosures(closures)
        const snap = extractPosTicketZSnapshot(closures, selectedSellerCode, clotureDateISO)
        setPosSnapshot(snap)
        setAuditLog((prev) => {
          if (prev.length > 0) return prev
          return [createClotureLogEntry('Système', 'Clients & Sync', snap ? 'EXISTE_DEJA' : 'VALIDE', snap ? 'Lecture Ticket Z téléphone effectuée' : 'Aucun Ticket Z téléphone')]
        })
      } catch {
        // silent
      }
    }
    void run()
    return () => { cancelled = true }
  }, [selectedSellerCode, clotureDateISO])

  const currentSeller = useMemo(() => {
    if (sellersState[selectedSellerCode]) return sellersState[selectedSellerCode]
    const sysUser = getAllSystemUsers().find(
      (u) => (u.sellerCode || u.username) === selectedSellerCode
    )
    return {
      code: selectedSellerCode,
      name: sysUser ? `${selectedSellerCode}: ${sysUser.fullName}` : `Vendeur ${selectedSellerCode}`,
      secteur: sysUser?.defaultAgency || 'TournÃ©e Active',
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

  // Calculate Stock Ecart: Ã‰cart = Stock Matin - Ventes BL + Avoirs - Stock Soir
  // Note: If seller has fewer units than theoretical (StockMatin - VentesBL + Avoirs),
  // StockSoir - AttenduSoir is negative (Manquant/CØ¬Ø²).
  const stockAnalysis = useMemo(() => {
    return currentSeller.stockLines.map((line) => {
      const attenduSoir = line.stockMatin - line.ventesBL + line.avoirs
      // Formula from spec: Ã‰cart = Stock Matin - Ventes BL + Avoirs - Stock Soir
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

  const totalTruckVarianceDH = useMemo(
    () => stockAnalysis.reduce((s, l) => s + l.ecartValeur, 0),
    [stockAnalysis]
  )

  const clotureExecutiveDigest = useMemo(() => {
    const impayeCount = radarCheques.filter((c) => c.status === 'impaye').length
    const hasTruckDeficit = totalEcartUnits > 0 || totalTruckVarianceDH < -0.01
    const hasCashDeficit = ecartCaisse < -0.01
    const criticalAlerts =
      impayeCount + (hasTruckDeficit ? 1 : 0) + (hasCashDeficit ? 1 : 0)
    const warningAlerts = radarCheques.filter((c) => c.status === 'a_deposer_48h').length

    return buildDailyExecutiveDigest({
      date: clotureDateISO,
      agency: currentSeller.name,
      totalSalesTTC:
        currentSeller.ventesEspeceAttendu +
        currentSeller.ventesCheque +
        currentSeller.ventesCredit,
      cashCollected: totalBilletage,
      chequesTotal: currentSeller.ventesCheque,
      newCreditsTotal: currentSeller.ventesCredit,
      expensesTotal: totalExpensesApproved,
      truckVarianceDH: totalTruckVarianceDH,
      cashVarianceDH: ecartCaisse,
      sellersClosedCount: 1,
      remainingCriticalAlertsCount: criticalAlerts,
      remainingWarningAlertsCount: warningAlerts,
    })
  }, [
    clotureDateISO,
    currentSeller.name,
    currentSeller.ventesEspeceAttendu,
    currentSeller.ventesCheque,
    currentSeller.ventesCredit,
    totalBilletage,
    totalExpensesApproved,
    totalTruckVarianceDH,
    ecartCaisse,
    totalEcartUnits,
    radarCheques,
  ])

  const handleSendClotureDigestTelegram = () => {
    try {
      const formattedMessage = formatDailyDigestTelegramMessage(clotureExecutiveDigest)
      triggerTelegramSmartAlert({
        type: 'DAILY_DIGEST',
        severity: clotureExecutiveDigest.remainingCriticalAlertsCount > 0 ? 'warning' : 'info',
        title: `📊 ملخص الإغلاق — ${currentSeller.name} (${clotureExecutiveDigest.dateFormatted})`,
        message: formattedMessage,
        agency: currentSeller.name,
        user: 'Guichet Clôture Unifié',
      })
      setDigestSendStatus('sent')
    } catch {
      setDigestSendStatus('error')
      toast.error('Impossible d’envoyer le résumé de clôture sur Telegram')
    }
  }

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
        ? 'Charge validÃ©e et imputÃ©e au journal comptable (60221 / 6002)'
        : 'Charge refusÃ©e â€” maintenue Ã  la charge du vendeur'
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
      title: `ðŸš¨ ChÃ¨que ImpayÃ© #${cheque.numero} (${cheque.montant.toLocaleString('fr-FR')} DH)`,
      message: `Client ${cheque.clientName} : Montant rÃ©intÃ©grÃ© au solde dÃ©biteur (${(
        cheque.clientSolde + cheque.montant
      ).toLocaleString('fr-FR')} DH) + CrÃ©dit Client BLOQUÃ‰ + Notification Mobile envoyÃ©e Ã  ${cheque.vendeur}.`,
      agency: cheque.vendeur,
      user: 'Comptable (Guichet)',
    })
  }

  const handleSimulateQrScan = async () => {
    setQrScanned(true)
    await syncSellerLiveFromServer(selectedSellerCode)
    toast.success(
      `QR Code fin de journÃ©e scannÃ© pour ${currentSeller.name} â€” Ventes POS, ChÃ¨ques, Charges et Stock synchronisÃ©s !`
    )
  }

  const handleOpenClientValidate = (client: any) => {
    setActiveClient(client)
    setShowClientModal(true)
  }

  const handleClientValidated = (payload: any) => {
    setAuditClients((prev) => {
      const exists = prev.find((c) => c.id === payload.clientId)
      if (exists) {
        return prev.map((c) =>
          c.id === payload.clientId
            ? { ...c, plafond: payload.plafond, sector: payload.sector, phone: payload.phone }
            : c
        )
      }
      return [...prev, { id: payload.clientId, name: activeClient?.name || payload.clientId, plafond: payload.plafond, sector: payload.sector, phone: payload.phone }]
    })
    setAuditLog((prev) => [
      ...prev,
      createClotureLogEntry('Comptable', 'Clients & Sync', 'VALIDE', `Client ${payload.clientId} validé (plafond/secteur/téléphone)`),
    ])
  }

  const handleFinalizeAudit = async () => {
    const clientRows = evaluateClientAuditRows(auditClients)
    const incompleteClients = clientRows.filter((r) => r.status === 'INCOMPLETE').length
    const stockResult = evaluateStockAndChangeAudit(currentSeller.stockLines.map((l: any) => ({ code: l.code, designation: l.designation, stockMatin: l.stockMatin, ventesBL: l.ventesBL, avoirs: l.avoirs, stockSoir: l.stockSoir })))
    const hasExisting = posSnapshot?.status === 'CLOTUREE'
    const hasIncomplete = incompleteClients > 0 || stockResult.hasDiscrepancy
    const decision = canFinalizeDeskCloture({
      hasExistingClosure: hasExisting,
      hasIncomplete,
      incompleteCount: incompleteClients + (stockResult.hasDiscrepancy ? 1 : 0),
      overrideReason,
    })
    if (!decision.allowed) {
      setFinalizeStatus('blocked')
      setAuditLog((prev) => [
        ...prev,
        createClotureLogEntry('Comptable', 'Clôture & LOG', 'INCOMPLETE', decision.reason || 'Blocage'),
      ])
      toast.error(decision.reason || 'Blocage')
      return
    }
    try {
      const res = await fetch('/api/sync-clotures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closure: {
            id: `CLT-${currentSeller.code}-${clotureDateISO}`,
            sellerCode: currentSeller.code,
            sellerName: currentSeller.name,
            dateCloture: clotureDateISO,
            mode: 'guichet_moderne',
            expectedCash: netAttenduCaisse,
            actualCash: totalBilletage,
            chequesTotal: currentSeller.ventesCheque,
            creditTotal: currentSeller.ventesCredit,
            expensesTotal: totalExpensesApproved,
            ecartCaisse,
            ecartStockUnits: totalEcartUnits,
            payload: { billets: currentSeller.billets, stockLines: currentSeller.stockLines, expenses: currentSeller.expenses, liveSyncActive },
            createdAt: new Date().toISOString(),
          },
          auditLog: [...auditLog, createClotureLogEntry('Comptable', 'Clôture & LOG', 'VALIDE', 'Approbation finale')],
          overrideReason: overrideReason || undefined,
        }),
      })
      if (res.status === 409) {
        setFinalizeStatus('blocked')
        const j = await res.json().catch(() => ({}))
        toast.error(j?.error || '409 — Ré-approbation bloquée')
        return
      }
      setFinalizeStatus('success')
      setAuditLog((prev) => [...prev, createClotureLogEntry('Comptable', 'Clôture & LOG', 'VALIDE', 'Approbation finale enregistrée')])
      toast.success('Clôture approuvée')
      if (autoSendDigestOnClose) {
        handleSendClotureDigestTelegram()
      }
    } catch (e) {
      console.warn('finalize error', e)
    }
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
        title: `âš ï¸ ClÃ´ture avec Ã‰cart Stock (${currentSeller.name})`,
        message: `Ã‰cart dÃ©tectÃ© de ${totalEcartUnits} unitÃ©s lors du dÃ©chargement soir. Bon de DÃ©charge A4 gÃ©nÃ©rÃ© avec rÃ©serve.`,
        agency: currentSeller.name,
        user: 'Guichet ClÃ´ture UnifiÃ©',
      })
    } else {
      triggerTelegramSmartAlert({
        type: 'CLOTURE_VENDEUR',
        severity: 'info',
        title: `âœ… ClÃ´ture Vendeur ValidÃ©e (${currentSeller.name})`,
        message: `Encaissement net: ${totalBilletage.toLocaleString('fr-FR')} DH (Caisse 5161C35) Â· ChÃ¨ques: ${currentSeller.ventesCheque.toLocaleString('fr-FR')} DH Â· Ã‰cart Stock: 0.`,
        agency: currentSeller.name,
        user: 'Guichet ClÃ´ture UnifiÃ©',
      })
    }
    if (autoSendDigestOnClose) {
      handleSendClotureDigestTelegram()
    }
    setShowDechargeModal(true)
  }

  return (
    <div className="space-y-5 pb-10 text-slate-800 select-none">
      {tabParam === 'ecarts' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center justify-between">
          <span>Mode Validation des Ã‰carts â€” ContrÃ´le billetage caisse &amp; Ã©carts stock agence activÃ©</span>
          <span className="font-mono">
            Ã‰cart Caisse Net : {ecartCaisse.toLocaleString('fr-FR')} DH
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
                Guichet de ClÃ´ture Vendeur (60s) &amp; RÃ©conciliation Quai
              </h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                Comptable + Magasinier
              </span>
            </div>
            <p className="text-xs text-slate-500">
              ClÃ´ture centralisÃ©e des espÃ¨ces, chÃ¨ques, charges de route, rÃ©conciliation du stock camion soir et Ã©dition du Bon de DÃ©charge A4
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
              ðŸ–¥ï¸ Guichet ClÃ´ture Express (60s)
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
              {isAr ? 'ðŸ“‘ Ø´Ø¨Ø§Ùƒ Ø§Ù„ØªØ³ÙˆÙŠØ© Ø§Ù„Ù…ÙØµÙ„ (DÃ©charge Vendeur)' : 'ðŸ“‘ Guichet DÃ©charge DÃ©taillÃ© (DÃ©charge Vendeur)'}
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
            <span>Valider &amp; Ã‰diter Bon de DÃ©charge A4</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50/80 px-2.5 py-1.5">
            <button
              type="button"
              onClick={handleSendClotureDigestTelegram}
              className="flex items-center gap-1.5 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white px-3 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>📲 ملخص الإغلاق إلى Telegram</span>
            </button>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSendDigestOnClose}
                onChange={(e) => handleToggleAutoDigest(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
              />
              <span>{isAr ? 'إرسال تلقائي عند الإغلاق' : 'Auto Telegram à la clôture'}</span>
            </label>
            {digestSendStatus === 'sent' && (
              <span className="text-[10px] font-bold text-emerald-700">✓</span>
            )}
          </div>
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
          {/* ===== BATCH 2 STAGED AUDIT ===== */}
          <ClotureStagedAuditBar
            stages={[
              { id: 1, label: 'Clients & Sync', sublabel: `${auditClients.length} client(s)`, status: auditClients.some((c) => evaluateClientAuditRows([c])[0]?.status === 'INCOMPLETE') ? 'blocked' : 'done', color: auditClients.some((c) => evaluateClientAuditRows([c])[0]?.status === 'INCOMPLETE') ? 'red' : 'green' },
              { id: 2, label: 'Stock & Changes', sublabel: `${totalEcartUnits} u.`, status: totalEcartUnits > 0 ? 'blocked' : 'done', color: totalEcartUnits > 0 ? 'red' : 'green' },
              { id: 3, label: 'Ventes & Règlements', sublabel: 'Comparaison', status: 'active', color: 'slate' },
              { id: 4, label: 'Clôture & LOG', sublabel: finalizeStatus, status: finalizeStatus === 'success' ? 'done' : finalizeStatus === 'blocked' ? 'blocked' : 'pending', color: finalizeStatus === 'success' ? 'green' : finalizeStatus === 'blocked' ? 'red' : 'slate' },
            ]}
            currentStage={3}
          />

          {posSnapshot && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h3 className="text-xs font-bold text-slate-800 mb-2">Comparaison Ticket Z (téléphone) vs Bureau</h3>
              <div className="text-[11px] text-slate-500 mb-2">
                {posSnapshot.status === 'CLOTUREE' && <span className="inline-block rounded bg-sky-100 text-sky-800 px-2 py-0.5 font-bold">EXISTE_DÉJÀ — CLÔTURÉE</span>}
              </div>
              <table className="w-full text-[11px] border-collapse">
                <thead className="bg-slate-100 text-slate-600">
                  <tr><th className="py-1 px-2 text-left">Libellé</th><th className="py-1 px-2 text-right">Téléphone</th><th className="py-1 px-2 text-right">Bureau</th><th className="py-1 px-2 text-center">Match</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evaluateFinancialComparison(posSnapshot, { especes: totalBilletage, cheques: currentSeller.ventesCheque, credits: currentSeller.ventesCredit, depenses: totalExpensesApproved, recette: netAttenduCaisse, difference: ecartCaisse, directSalesTotal: currentSeller.ventesEspeceAttendu, actualCash: totalBilletage }).rows.map((r, i) => (
                    <tr key={i} className={r.match ? '' : 'bg-rose-50'}>
                      <td className="py-1 px-2">{r.label}</td>
                      <td className="py-1 px-2 text-right font-mono">{r.posValue}</td>
                      <td className="py-1 px-2 text-right font-mono">{r.deskValue}</td>
                      <td className="py-1 px-2 text-center">{r.match ? '✓' : '✗'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => handleOpenClientValidate({ id: selectedSellerCode, name: currentSeller.name })} className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer">
              Vérifier / Valider Clients
            </button>
            <input value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Justification (override)" className="h-8 rounded border border-slate-300 px-2 text-xs flex-1" />
            <button type="button" onClick={handleFinalizeAudit} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
              Approuver Clôture
            </button>
          </div>

          <ClotureAuditLogPanel entries={auditLog} />

          <ClotureClientQuickValidateModal
            open={showClientModal}
            client={activeClient}
            onClose={() => setShowClientModal(false)}
            onValidate={handleClientValidated}
          />

          {/* ================= 4 SUMMARY KPI CARDS ================= */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Ventes EspÃ¨ces Nettes (ESPECE)</span>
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
              ? 'âœ“ Conforme au montant attendu aprÃ¨s dÃ©duction des charges'
              : `âš ï¸ Ã‰cart de caisse : ${ecartCaisse > 0 ? '+' : ''}${ecartCaisse} DH`}
          </p>
        </div>

        <div className="rounded-xl border border-sky-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ChÃ¨ques &amp; Effets ReÃ§us (CHEQ/EFF)</span>
            <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
              Banque 5141B3
            </span>
          </div>
          <p className="text-xl font-black text-slate-900 mt-1 font-mono">
            {currentSeller.ventesCheque.toLocaleString('fr-FR')} DH
          </p>
          <p className="text-[11px] text-sky-700 font-medium mt-1">
            Suivi par le Radar d&apos;Ã‰chÃ©ance (48h)
          </p>
        </div>

        <div className="rounded-xl border border-purple-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>CrÃ©dits AccordÃ©s du Jour (CREDIT)</span>
            <span className="font-mono text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
              Compte 3421
            </span>
          </div>
          <p className="text-xl font-black text-slate-900 mt-1 font-mono">
            {currentSeller.ventesCredit.toLocaleString('fr-FR')} DH
          </p>
          <p className="text-[11px] text-purple-700 font-medium mt-1">
            Dans la limite autorisÃ©e (Plafond CrÃ©dit OK)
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
            <span>RÃ©conciliation Stock Camion Soir (Ã‰cart Stock)</span>
            <Truck className="h-4 w-4 text-slate-500" />
          </div>
          <p
            className={`text-xl font-black mt-1 font-mono ${
              totalEcartUnits === 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {totalEcartUnits === 0 ? '0 Ã‰cart (Conforme)' : `${totalEcartUnits} u. Ã‰cart`}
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
          {/* 1. Billetage EspÃ¨ces */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                1. Billetage EspÃ¨ces (Caisse 5161C35)
              </span>
              {qrScanned && (
                <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                  ImportÃ© depuis QR Vendeur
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
                  <span>Total Ventes EspÃ¨ces (BL EspÃ¨ces) :</span>
                  <span className="font-mono font-bold">
                    {currentSeller.ventesEspeceAttendu.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>(-) Charges de Route ApprouvÃ©es :</span>
                  <span className="font-mono font-bold">
                    -{totalExpensesApproved.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold text-sm pt-1 border-t border-dashed border-slate-200">
                  <span>Net Ã  Verser en Caisse :</span>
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
                      ðŸ“Ž {exp.justificatif} Â· Montant :{' '}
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
                    3. RÃ©conciliation Automatique Quai DÃ©chargement Soir
                  </span>
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Le magasinier saisit uniquement le <strong className="text-slate-700">Stock Physique (Soir)</strong> ; calcul automatique :{' '}
                  <code className="bg-slate-200 px-1.5 py-0.5 rounded text-[10px] font-mono">
                    Ã‰cart = Stock Matin - Ventes BL + Avoirs - Stock Soir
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
                    <th className="py-2 px-2 text-center">Ã‰cart (u.)</th>
                    <th className="py-2 px-3 text-right">Valeur Ã‰cart</th>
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
                            التغليف / Colisage Ã—{line.colisage} Â· PU: {line.pu.toFixed(2)} DH Â· Change reÃ§u :{' '}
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
                            ThÃ©orique : {line.attenduSoir}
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
                            <span className="text-emerald-600 font-bold">0 âœ“</span>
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
                  Portail UnifiÃ© des AvariÃ©s (Stock Change PÃ©rimÃ© â†’ Retour Usine Centrale Danone)
                </h3>
              </div>
              <p className="text-[11px] text-amber-800">
                Regroupement automatique des produits avariÃ©s et pÃ©rimÃ©s reÃ§us de tous les camions aujourd&apos;hui :{' '}
                <strong className="font-mono">{totalPerimeUnitsAllTrucks} unitÃ©s</strong> d&apos;une valeur totale de{' '}
                <strong className="font-mono">{totalPerimeAllTrucks.toFixed(2)} DH</strong> dans le bassin central.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setRetourUsineDone(true)
                toast.success(
                  `Bon de Retour Usine (#BRU-2026-884) gÃ©nÃ©rÃ© avec ${totalPerimeUnitsAllTrucks} unitÃ©s (${totalPerimeAllTrucks.toFixed(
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
                ? 'âœ“ Bon de Retour Usine gÃ©nÃ©rÃ© (#BRU-2026-884)'
                : 'GÃ©nÃ©rer le Bon de Retour Usine en 1 clic'}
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
                Radar ChÃ¨ques &amp; CrÃ©dits (Alerte 48h + Gel Automatique du CrÃ©dit)
              </span>
            </div>
            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
              Ã‰chÃ©ance &lt; 48h
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 text-left">ChÃ¨que &amp; Client</th>
                  <th className="py-2 px-2 text-center">Ã‰chÃ©ance</th>
                  <th className="py-2 px-2 text-right">Montant</th>
                  <th className="py-2 px-2 text-center">Solde Client</th>
                  <th className="py-2 px-3 text-right">Action ImmÃ©diate</th>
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
                            <Lock className="h-2.5 w-2.5" /> CrÃ©dit BloquÃ©
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {chq.banque} Â· Vendeur : {chq.vendeur}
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
                          âœ“ ImpayÃ© (Solde dÃ©bitÃ© + CrÃ©dit gelÃ© en base)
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
                              toast.success(`ChÃ¨que #${chq.numero} remis en banque (5141B3)`)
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
                            ChÃ¨que ImpayÃ©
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
              <span>Ã‰critures Comptables Automatiques (Grand Livre SimplifiÃ©)</span>
            </span>
            <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">
              Imputation Temps RÃ©el
            </span>
          </div>
          <div className="p-3">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 px-2 text-left font-mono">Compte</th>
                  <th className="py-1.5 px-2 text-left">LibellÃ© Ã‰criture Automatique</th>
                  <th className="py-1.5 px-2 text-right">DÃ©bit</th>
                  <th className="py-1.5 px-2 text-right">CrÃ©dit</th>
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
                  <td className="py-1.5 px-2 font-sans">Portefeuille ChÃ¨ques Banque ({currentSeller.code})</td>
                  <td className="py-1.5 px-2 text-right font-bold">{currentSeller.ventesCheque.toLocaleString('fr-FR')}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">-</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-2 font-bold text-purple-700">3421</td>
                  <td className="py-1.5 px-2 font-sans">Clients â€” CrÃ©dits Journaliers</td>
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
                  BON DE DÃ‰CHARGE JOURNALIER VENDEUR (Format A4)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowDechargeModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
              >
                âœ•
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-800">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    SALGES DISTRIBUTION â€” DÃ‰POSITAIRE RIF (NADOR)
                  </h2>
                  <p className="text-slate-500">
                    Quittance de ClÃ´ture &amp; DÃ©charge JournaliÃ¨re NÂ°{' '}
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
                  <p className="text-slate-500">Total Ventes EspÃ¨ces (BL):</p>
                  <p className="font-mono font-bold text-sm">
                    {currentSeller.ventesEspeceAttendu.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-500">Charges Route ApprouvÃ©es (60221/6002):</p>
                  <p className="font-mono font-bold text-amber-700">
                    -{totalExpensesApproved.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-800 font-bold pt-1 border-t border-slate-200">
                    EspÃ¨ces VersÃ©es Caisse (5161C35):{' '}
                    <span className="font-mono text-emerald-700">
                      {totalBilletage.toLocaleString('fr-FR')} DH
                    </span>
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-slate-500">ChÃ¨ques / Effets Remis (5141B3):</p>
                  <p className="font-mono font-bold text-sm text-sky-700">
                    {currentSeller.ventesCheque.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-500">CrÃ©dits Clients AccordÃ©s (3421):</p>
                  <p className="font-mono font-bold text-purple-700">
                    {currentSeller.ventesCredit.toLocaleString('fr-FR')} DH
                  </p>
                  <p className="text-slate-800 font-bold pt-1 border-t border-slate-200">
                    Ã‰cart Inventaire Camion Soir:{' '}
                    <span
                      className={`font-mono ${
                        totalEcartUnits === 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {totalEcartUnits === 0 ? '0 UnitÃ© (Conforme)' : `${totalEcartUnits} UnitÃ©s`}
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
                  <p className="text-[10px] text-emerald-600 mt-6">âœ“ Quai ContrÃ´lÃ©</p>
                </div>
                <div className="border border-dashed border-slate-300 rounded p-3">
                  <p className="font-bold text-slate-700">Signature Caissier / Comptable</p>
                  <p className="text-[10px] text-sky-600 mt-6">âœ“ Caisse 5161C35</p>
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
                  toast.success('Bon de DÃ©charge A4 envoyÃ© vers l\'imprimante !')
                }}
                className="px-5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Imprimer Bon de DÃ©charge A4</span>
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
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Chargement du Guichet de ClÃ´ture...</div>}>
      <ClotureGuichetContent />
    </Suspense>
  )
}
