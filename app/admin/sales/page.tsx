'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { Button } from '@/components/ui/button'
import {
  Search,
  Plus,
  Trash2,
  Save,
  X,
  Minus,
  Square,
  FileText,
  RotateCcw,
  Printer,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
  Package,
  Check,
  MapPin,
  FileBarChart,
  Eye,
  Share2,
} from 'lucide-react'
import { toast } from 'sonner'
import { getCurrentUserAgencies, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { getActiveClients, type ClientRecord } from '@/lib/user-clients'
import { getActiveSectors, type SectorRecord } from '@/lib/user-sectors'
import { useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'
import { formatAmount, formatDate } from '@/lib/utils'
import { buildBlWhatsAppMessage, getWhatsAppUrl } from '@/lib/whatsapp'
import { useLanguage } from '@/lib/context/LanguageContext'
import * as XLSX from 'xlsx'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface SaleLine {
  id: string
  codeBarre: string
  reference: string
  nom: string
  qtCarton: number
  unitsPerCarton: number
  qt: number
  pu: number
  pMin?: number
  tva: number
  ht: number
  total: number
  remarques: string
  remisePercent: number
  erreur: string
  isGratuite?: boolean
}

interface ConsultBL {
  id: string
  codeClient: string
  client: string
  blNo: string
  date: string
  heure: string
  dureeMinutes: number
  bc: string
  totalHt: number
  totalTtc: number
  status: 'regle' | 'non_regle' | 'partiel' | 'facture' | 'annule'
  selected: boolean
  canal?: 'depot' | 'vendeur' | 'chauffeur'
  vendeur?: string
  chauffeur?: string
  matricule?: string
  signature?: string | null
}

const DANONE_CLIENTS = [
  { code: '999', nom: '#clients divers', solde: 0.00, adresse: 'Nador Centre' },
  { code: '1330', nom: 'ZAKARIA EL BARKANI /EVR06501500107', solde: 0.00, adresse: 'Nador' },
  { code: '1331', nom: 'MOHAMED BOUYRIG', solde: 0.00, adresse: 'Beni Ensar' },
  { code: '1332', nom: 'HASSAN BOUY /EVR12001601062', solde: 0.00, adresse: 'Nador' },
  { code: '4456', nom: 'MOURAD CHAALA', solde: 0.00, adresse: 'Al Aaroui' },
  { code: '4458', nom: 'ABDELKADER EL MAJDOUB /EVR06501500108', solde: 0.00, adresse: 'Selouane' },
  { code: '1338', nom: 'RACHID SAKOURI', solde: 0.00, adresse: 'Nador' },
  { code: '5090', nom: 'Hmida el amrani /EVR06501500122', solde: 0.00, adresse: 'Zaio' },
  { code: '1307', nom: 'AHMED MAHOJBI /EVR06501500306', solde: 0.00, adresse: 'Nador' },
  { code: '1340', nom: 'SALAM AKHNOUSS', solde: 0.00, adresse: 'Beni Ensar' },
  { code: '101', nom: '* abd er rahim kartirou', solde: 1450.00, adresse: 'Nador Jadid' },
]

const DANONE_CATALOG = [
  { ref: 'C1035', code: '1010', codeBarre: '6111025001010', nom: 'Salim Fraise 110g', pu1: 2.20, pu2: 2.10, pu3: 2.05, pu4: 2.00, pMin: 2.00, tva: 0, pCarton: 24 },
  { ref: 'C1180', code: '1022', codeBarre: '6111025001022', nom: 'Jibi Banane 110g', pu1: 2.20, pu2: 2.10, pu3: 2.05, pu4: 2.00, pMin: 2.00, tva: 0, pCarton: 24 },
  { ref: 'C2001', code: '1160', codeBarre: '6111025001160', nom: 'Jamila Boisson 170g', pu1: 3.20, pu2: 3.10, pu3: 3.05, pu4: 3.00, pMin: 2.90, tva: 0, pCarton: 20 },
  { ref: 'C1230', code: '1230', codeBarre: '6111025001230', nom: 'Activia Nature 110g', pu1: 3.50, pu2: 3.40, pu3: 3.35, pu4: 3.30, pMin: 3.20, tva: 0, pCarton: 16 },
  { ref: 'C1290', code: '1290', codeBarre: '6111025001290', nom: 'Danette Chocolat 90g', pu1: 3.20, pu2: 3.10, pu3: 3.05, pu4: 3.00, pMin: 2.90, tva: 0, pCarton: 24 },
  { ref: 'C1340', code: '1340', codeBarre: '6111025001340', nom: 'Danino Fraise x4', pu1: 5.50, pu2: 5.35, pu3: 5.25, pu4: 5.15, pMin: 5.00, tva: 0, pCarton: 12 },
  { ref: 'C1001', code: '2001', codeBarre: '6111025002001', nom: 'Lait Centrale Pasteurisé 1/2L', pu1: 3.80, pu2: 3.70, pu3: 3.65, pu4: 3.60, pMin: 3.50, tva: 0, pCarton: 30 },
  { ref: 'C1192', code: '2050', codeBarre: '6111025002050', nom: 'Lait Centrale UHT 1L', pu1: 9.50, pu2: 9.30, pu3: 9.20, pu4: 9.10, pMin: 8.90, tva: 0, pCarton: 12 },
]

const SEED_CONSULT_BLS: ConsultBL[] = [
  { id: '1', codeClient: '1330', client: 'ZAKARIA EL BARKANI /EVR06501500107', blNo: '33-268478', date: '08/10/2026', heure: '13:32:31', dureeMinutes: 7.00, bc: '', totalHt: 1006.35, totalTtc: 1083.04, status: 'regle', selected: true, canal: 'vendeur', vendeur: '105: SAID KENCHOUR' },
  { id: '2', codeClient: '1331', client: 'MOHAMED BOUYRIG (Comptoir)', blNo: '33-268477', date: '08/10/2026', heure: '13:20:18', dureeMinutes: 1.00, bc: '', totalHt: 91.14, totalTtc: 109.37, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '3', codeClient: '1332', client: 'HASSAN BOUY (Expédition Camion)', blNo: '33-268476', date: '08/10/2026', heure: '13:17:53', dureeMinutes: 2.00, bc: '', totalHt: 182.50, totalTtc: 210.12, status: 'regle', selected: true, canal: 'chauffeur', chauffeur: 'MOHAMED CHAUFFEUR', matricule: '14-A-5521' },
  { id: '4', codeClient: '4456', client: 'MOURAD CHAALA', blNo: '33-268475', date: '08/10/2026', heure: '13:14:21', dureeMinutes: 4.00, bc: '', totalHt: 407.02, totalTtc: 488.42, status: 'regle', selected: true, canal: 'vendeur', vendeur: '027: ABDELAILAH BOUKATCHA' },
  { id: '5', codeClient: '4458', client: 'ABDELKADER EL MAJDOUB (Dépôt)', blNo: '33-268474', date: '08/10/2026', heure: '13:04:37', dureeMinutes: 4.00, bc: '', totalHt: 283.22, totalTtc: 307.38, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '6', codeClient: '1338', client: 'RACHID SAKOURI (Livraison Chauffeur)', blNo: '33-268473', date: '08/10/2026', heure: '12:51:52', dureeMinutes: 3.00, bc: '', totalHt: 487.58, totalTtc: 520.22, status: 'regle', selected: true, canal: 'chauffeur', chauffeur: 'AHMED CHAUFFEUR', matricule: '08-B-3109' },
  { id: '7', codeClient: '5090', client: 'Hmida el amrani /EVR06501500122', blNo: '33-268472', date: '08/10/2026', heure: '12:37:30', dureeMinutes: 7.00, bc: '', totalHt: 608.63, totalTtc: 685.56, status: 'regle', selected: true, canal: 'vendeur', vendeur: '082: DAFOUNE ISSAM' },
  { id: '8', codeClient: '1307', client: 'AHMED MAHOJBI (Enlèvement Dépôt)', blNo: '33-268471', date: '08/10/2026', heure: '12:26:57', dureeMinutes: 2.00, bc: '', totalHt: 303.24, totalTtc: 307.89, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '9', codeClient: '1340', client: 'SALAM AKHNOUSS (Agence)', blNo: '33-268470', date: '08/10/2026', heure: '12:17:21', dureeMinutes: 1.00, bc: '', totalHt: 363.73, totalTtc: 436.48, status: 'regle', selected: true, canal: 'vendeur', vendeur: '105: SAID KENCHOUR' },
]

function SalesContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isAr } = useLanguage()
  const modeParam = searchParams.get('mode') || 'reference'

  const isConsultations = modeParam === 'consultations'
  const isModifications = modeParam === 'modifications'
  const isDirectSupplier = modeParam === 'direct_supplier'
  const effectiveEntryMode = isDirectSupplier ? 'reference' : modeParam
  const channelParam = (searchParams.get('channel') as 'all' | 'depot' | 'vendeur' | 'chauffeur') || (isDirectSupplier ? 'depot' : 'all')
  const [selectedChannel, setSelectedChannel] = useState<'all' | 'depot' | 'vendeur' | 'chauffeur'>(channelParam)

  useEffect(() => {
    if (isDirectSupplier) {
      setSelectedChannel('depot')
    } else if (channelParam) {
      setSelectedChannel(channelParam)
    }
  }, [channelParam, isDirectSupplier])

  const { articles: liveArticles } = useLiveArticles()
  const effectiveCatalog = useMemo(() => {
    const byRef = new Map<string, (typeof DANONE_CATALOG)[0]>()
    for (const p of DANONE_CATALOG) {
      byRef.set(p.ref.toUpperCase(), p)
    }
    for (const a of liveArticles) {
      const ref = String(a.ref || a.code || '').trim()
      if (!ref) continue
      const key = ref.toUpperCase()
      const ex = byRef.get(key)
      const pu1 = Number(a.pu || ex?.pu1 || 0)
      if (pu1 <= 0) continue
      byRef.set(key, {
        ref,
        code: String(a.code || ex?.code || ref),
        codeBarre: ex?.codeBarre || `6111025${String(a.code || ref).replace(/\D/g, '').padStart(6, '0').slice(-6)}`,
        nom: a.designation || ex?.nom || ref,
        pu1,
        pu2: ex?.pu2 ?? Number((pu1 * 0.97).toFixed(2)),
        pu3: ex?.pu3 ?? Number((pu1 * 0.95).toFixed(2)),
        pu4: ex?.pu4 ?? Number((pu1 * 0.93).toFixed(2)),
        pMin: ex?.pMin ?? Number((pu1 * 0.9).toFixed(2)),
        tva: ex?.tva ?? 0,
        pCarton: Number(a.packaging_qty || ex?.pCarton || 1),
      })
    }
    return Array.from(byRef.values())
  }, [liveArticles])

  const [userAgencies, setUserAgencies] = useState<string[]>(ALL_SALGES_AGENCIES)
  const [clientsList, setClientsList] = useState<ClientRecord[]>([])
  const [sectorsList, setSectorsList] = useState<SectorRecord[]>([])
  const [consultList, setConsultList] = useState<ConsultBL[]>(SEED_CONSULT_BLS)

  useEffect(() => {
    const syncAgencies = () => setUserAgencies(getCurrentUserAgencies())
    const syncDropdowns = () => {
      setClientsList(getActiveClients())
      setSectorsList(getActiveSectors())
    }
    const syncPosTickets = () => {
      Promise.all([
        fetch('/api/sync-pos-sales', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null),
        fetch('/api/ventes/yocom-history?section=bls', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null),
      ])
        .then(([posJson, yocomJson]) => {
          const tickets = Array.isArray(posJson?.tickets) ? posJson.tickets : []
          const posMapped: ConsultBL[] = tickets
            .filter((t: any) => t && t.id)
            .map((t: any) => {
              const dt = t.createdAt ? new Date(t.createdAt) : null
              const validDt = dt && !Number.isNaN(dt.getTime()) ? dt : null
              const dateStr = validDt
                ? validDt.toLocaleDateString('fr-FR')
                : '08/10/2026'
              const timeStr = validDt
                ? validDt.toLocaleTimeString('fr-FR', { hour12: false })
                : '12:00:00'
              const totalTtc = Number(t.total || 0)
              const received = Number(t.received ?? totalTtc)
              const isCancelled = Boolean(t.cancelled || String(t.status || '').toLowerCase() === 'cancelled')
              const status: ConsultBL['status'] = isCancelled
                ? 'annule'
                : received >= totalTtc ? 'regle' : received > 0 ? 'partiel' : 'non_regle'
              return {
                id: `pos-${String(t.id)}`,
                codeClient: String(t.clientId || '999'),
                client: String(t.client || 'Client Comptoir'),
                blNo: String(t.id),
                date: dateStr,
                heure: timeStr,
                dureeMinutes: 1.0,
                bc: String(t.source || 'POS'),
                totalHt: Number((totalTtc / 1.2).toFixed(2)),
                totalTtc,
                status,
                selected: true,
                canal: (t.canal as ConsultBL['canal']) || (t.source === 'SALGES_Desktop' ? 'depot' : 'vendeur'),
                vendeur: String(t.agency || 'POS'),
              }
            })

          const yocomBls: ConsultBL[] = Array.isArray(yocomJson?.recentConsultBls)
            ? yocomJson.recentConsultBls
            : []

          const combined: ConsultBL[] = []
          const seenBl = new Set<string>()
          for (const bl of [...posMapped, ...yocomBls, ...SEED_CONSULT_BLS]) {
            if (!bl?.blNo || seenBl.has(bl.blNo)) continue
            seenBl.add(bl.blNo)
            combined.push(bl)
          }
          if (combined.length > 0) {
            setConsultList(combined)
          }
        })
        .catch(() => {})
    }

    syncAgencies()
    syncDropdowns()
    syncPosTickets()
    window.addEventListener('salges_user_agencies_updated', syncAgencies)
    window.addEventListener('salges_agences_updated', syncAgencies)
    window.addEventListener('salges_clients_updated', syncDropdowns)
    window.addEventListener('salges_sectors_updated', syncDropdowns)
    window.addEventListener('salges_pos_sales_updated', syncPosTickets)
    window.addEventListener('storage', syncAgencies)
    window.addEventListener('storage', syncDropdowns)
    window.addEventListener('storage', syncPosTickets)
    return () => {
      window.removeEventListener('salges_user_agencies_updated', syncAgencies)
      window.removeEventListener('salges_agences_updated', syncAgencies)
      window.removeEventListener('salges_clients_updated', syncDropdowns)
      window.removeEventListener('salges_sectors_updated', syncDropdowns)
      window.removeEventListener('salges_pos_sales_updated', syncPosTickets)
      window.removeEventListener('storage', syncAgencies)
      window.removeEventListener('storage', syncDropdowns)
      window.removeEventListener('storage', syncPosTickets)
    }
  }, [])

  // ==========================================
  // COMMON & VENTE STATE
  // ==========================================
  const [selectedClientCode, setSelectedClientCode] = useState('999')
  const [blNumber, setBlNumber] = useState('33-268479')
  const [date, setDate] = useState('2026-10-08')
  const [blManuel, setBlManuel] = useState('')
  const [bonDeCommande, setBonDeCommande] = useState('')
  const [commercial, setCommercial] = useState('105: SAID KENCHOUR')

  const [priceTier, setPriceTier] = useState<'Prix1' | 'Prix2' | 'Prix3' | 'Prix4' | 'Colis'>('Prix1')
  const [montantReglement, setMontantReglement] = useState('')
  const [especeRecu, setEspeceRecu] = useState('')
  const [especeARendre, setEspeceARendre] = useState('')

  const [ajouterDroitDeTimbre, setAjouterDroitDeTimbre] = useState(false)
  const [facturer, setFacturer] = useState(false)
  const [afficherFacture, setAfficherFacture] = useState(false)
  const [chauffeur, setChauffeur] = useState('')
  const [matricule, setMatricule] = useState('')
  const [adresseLivraison, setAdresseLivraison] = useState('')
  const [afficherBl, setAfficherBl] = useState(false)
  const [cacherPu, setCacherPu] = useState(false)
  const [impBs, setImpBs] = useState(false)
  const [impDirect, setImpDirect] = useState(false)
  const [ticketChecked, setTicketChecked] = useState(false)

  const [activeTab, setActiveTab] = useState<'Saisir' | 'FicheArticle'>('Saisir')
  const [remiseGlobalePercent, setRemiseGlobalePercent] = useState('0')
  const [remiseGlobaleVal, setRemiseGlobaleVal] = useState('0')
  const [enregistrerCommeModele, setEnregistrerCommeModele] = useState(false)

  const currentClient = useMemo(
    () => clientsList.find(c => c.code === selectedClientCode) || clientsList[0] || { code: selectedClientCode, nom: selectedClientCode, soldeActuel: 0, adresse: '' },
    [clientsList, selectedClientCode]
  )

  const [lines, setLines] = useState<SaleLine[]>([])

  useEffect(() => {
    const recu = parseFloat(especeRecu) || 0
    const reglement = parseFloat(montantReglement) || 0
    if (recu > 0) {
      const rendre = recu - reglement
      setEspeceARendre(rendre >= 0 ? rendre.toFixed(2) : '0.00')
    } else {
      setEspeceARendre('')
    }
  }, [especeRecu, montantReglement])

  const totalHt = useMemo(() => lines.reduce((acc, l) => acc + l.ht, 0), [lines])
  const totalTtc = useMemo(() => lines.reduce((acc, l) => acc + l.total, 0), [lines])
  const totalQt = useMemo(() => lines.reduce((acc, l) => acc + l.qt, 0), [lines])

  useEffect(() => {
    if (totalTtc > 0 && !montantReglement) {
      setMontantReglement(totalTtc.toFixed(2))
    }
  }, [totalTtc, montantReglement])

  const handleAddProduct = (prod: typeof DANONE_CATALOG[0]) => {
    let pu = prod.pu1
    if (priceTier === 'Prix2') pu = prod.pu2
    if (priceTier === 'Prix3') pu = prod.pu3
    if (priceTier === 'Prix4') pu = prod.pu4

    const newLine: SaleLine = {
      id: Date.now().toString(),
      codeBarre: prod.codeBarre,
      reference: prod.ref,
      nom: prod.nom,
      qtCarton: 1,
      unitsPerCarton: prod.pCarton,
      qt: prod.pCarton,
      pu: pu,
      pMin: prod.pMin,
      tva: prod.tva,
      ht: prod.pCarton * pu,
      total: prod.pCarton * pu,
      remarques: '',
      remisePercent: 0,
      erreur: '',
    }
    setLines([...lines, newLine])
    toast.success(`Ajouté: ${prod.nom}`)
  }

  const handleLoadArticlesWithStock = () => {
    const seededLines: SaleLine[] = effectiveCatalog.slice(0, 8).map((p, idx) => {
      const qtCarton = idx + 2
      const qt = qtCarton * p.pCarton
      const ht = qt * p.pu1
      return {
        id: (idx + 1).toString(),
        codeBarre: p.codeBarre,
        reference: p.ref,
        nom: p.nom,
        qtCarton,
        unitsPerCarton: p.pCarton,
        qt,
        pu: p.pu1,
        pMin: p.pMin,
        tva: p.tva,
        ht,
        total: ht,
        remarques: '',
        remisePercent: 0,
        erreur: '',
      }
    })
    setLines(seededLines)
    toast.info('Liste des articles avec stock chargée (4 articles)')
  }

  const handleDeleteLine = (id: string) => {
    setLines(lines.filter(l => l.id !== id))
  }

  const handleUpdateLine = (id: string, field: 'qtCarton' | 'qt' | 'pu' | 'remisePercent', val: number) => {
    setLines((prevLines) => {
      const updatedList = prevLines.map((l) => {
        if (l.id !== id) return l
        const updated = { ...l }
        if (field === 'qtCarton') {
          updated.qtCarton = val
          updated.qt = val * updated.unitsPerCarton
        } else if (field === 'qt') {
          updated.qt = val
          updated.qtCarton = updated.unitsPerCarton ? Number((val / updated.unitsPerCarton).toFixed(2)) : 0
        } else if (field === 'pu') {
          updated.pu = val
        } else if (field === 'remisePercent') {
          updated.remisePercent = val
        }

        const discountedPu = updated.pu * (1 - updated.remisePercent / 100)
        updated.ht = updated.qt * discountedPu
        updated.total = updated.ht * (1 + updated.tva / 100)

        // P.Min validation
        if (updated.pMin && discountedPu < updated.pMin) {
          updated.erreur = `P.Min! (<${updated.pMin.toFixed(2)})`
        } else {
          updated.erreur = ''
        }

        return updated
      })

      // Auto Gratuité Promotion Check (Seuil 24 unités)
      const totalEligibleUnits = updatedList
        .filter((l) => !l.isGratuite)
        .reduce((sum, l) => sum + l.qt, 0)
      const hasPromoGift = updatedList.some((l) => l.isGratuite)

      if (totalEligibleUnits >= 24 && !hasPromoGift) {
        const giftLine: SaleLine = {
          id: `promo-gift-${Date.now()}`,
          codeBarre: '6111025001160',
          reference: 'C2001',
          nom: '🎁 [PROMO GRATUITE] Jamila Boisson 170g',
          qtCarton: 0,
          unitsPerCarton: 1,
          qt: 1,
          pu: 0,
          pMin: 0,
          tva: 0,
          ht: 0,
          total: 0,
          remarques: 'Gratuité promotionnelle (Palier > 24 unités)',
          remisePercent: 100,
          erreur: '',
          isGratuite: true,
        }
        toast.success('🎁 Promotion activée : 1 unité offerte ajoutée automatiquement !')
        return [...updatedList, giftLine]
      } else if (totalEligibleUnits < 24 && hasPromoGift) {
        return updatedList.filter((l) => !l.isGratuite)
      }

      return updatedList
    })
  }

  const handleSaveSale = async () => {
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article dans la vente')
      return
    }
    const invalidLine = lines.find((l) => l.erreur)
    if (invalidLine) {
      toast.error(
        `Validation impossible : L'article "${invalidLine.nom}" ne respecte pas le prix minimum autorisé (${invalidLine.pMin} DH) !`
      )
      return
    }

    const receivedAmt = Number((parseFloat(montantReglement) || 0).toFixed(2))
    const totalVal = Number(totalTtc.toFixed(2))
    const canal: ConsultBL['canal'] = selectedChannel === 'all' ? 'depot' : selectedChannel
    const sellerCodePrefix =
      canal === 'depot'
        ? 'DEPOT'
        : String(commercial || '').split(':')[0].trim() || '105'
    const nowTime = new Date().toTimeString().slice(0, 8)
    const ticket = {
      id: blNumber,
      saleId: `desk-${Date.now()}`,
      sellerCode: sellerCodePrefix,
      agency: canal === 'depot' ? 'COMPTOIR DEPOT' : commercial,
      canal,
      clientId: currentClient.code || selectedClientCode,
      clientCode: currentClient.code || selectedClientCode,
      client: currentClient.nom || selectedClientCode,
      paymentMode: receivedAmt >= totalVal ? 'ESPECE' : 'CREDIT',
      items: lines.map((l) => ({
        code: l.reference,
        ref: l.reference,
        designation: l.nom,
        prix: l.pu,
        qte: l.qt,
        total: Number(l.total.toFixed(2)),
      })),
      total: totalVal,
      received: receivedAmt,
      balanceDue: Math.max(0, Number((totalVal - receivedAmt).toFixed(2))),
      createdAt: `${date}T${nowTime}`,
      source: 'SALGES_Desktop',
    }

    try {
      await fetch('/api/sync-pos-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: ticket }),
      })
      if (ticket.balanceDue > 0 && ticket.clientCode && ticket.clientCode !== '999') {
        const matched = clientsList.find((c) => c.code === ticket.clientCode)
        const prevSolde = Number(matched?.soldeActuel ?? (matched as any)?.solde ?? 0) || 0
        const nextSolde = Number((prevSolde + ticket.balanceDue).toFixed(2))
        const updatedClient = {
          ...(matched || { id: `c-${ticket.clientCode}`, code: ticket.clientCode, nom: ticket.client }),
          solde: nextSolde,
          soldeActuel: nextSolde,
          balance: nextSolde,
          updated_at: new Date().toISOString(),
        }
        await fetch('/api/sync-clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newClient: updatedClient }),
        }).catch(() => {})
        setClientsList((prev) =>
          prev.map((c) => (c.code === ticket.clientCode ? { ...c, soldeActuel: nextSolde } : c))
        )
        window.dispatchEvent(new CustomEvent('salges_clients_updated'))
      }
      window.dispatchEvent(new CustomEvent('salges_pos_sales_updated'))
      window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
    } catch {}

    const newConsultRow: ConsultBL = {
      id: `desk-${Date.now()}`,
      codeClient: ticket.clientCode,
      client: ticket.client,
      blNo: blNumber,
      date: formatDate(date),
      heure: nowTime,
      dureeMinutes: 1.0,
      bc: bonDeCommande || 'SALGES_Desktop',
      totalHt: Number(totalHt.toFixed(2)),
      totalTtc: totalVal,
      status: receivedAmt >= totalVal ? 'regle' : receivedAmt > 0 ? 'partiel' : 'non_regle',
      selected: true,
      canal,
      vendeur: ticket.agency,
    }
    setConsultList((prev) => [newConsultRow, ...prev.filter((r) => r.blNo !== blNumber)])
    setLines([])
    const blMatch = blNumber.match(/^(.*?)(\d+)$/)
    if (blMatch) {
      setBlNumber(`${blMatch[1]}${Number(blMatch[2]) + 1}`)
    }
    toast.success(`Vente enregistrée et synchronisée ! BL N° ${blNumber}`)
  }

  // ==========================================
  // CONSULTATIONS BLS STATE (Screenshots 1 & 2)
  // ==========================================
  const [consultClientSearch, setConsultClientSearch] = useState('')
  const [consultType, setConsultType] = useState('')
  const [consultPeriod, setConsultPeriod] = useState("aujourd'hui")
  const [consultDateDebut, setConsultDateDebut] = useState('2026-10-08')
  const [consultDateFin, setConsultDateFin] = useState('2026-10-08')
  const [consultSecteur, setConsultSecteur] = useState('')
  const [consultCom, setConsultCom] = useState('')
  const [consultBlNo, setConsultBlNo] = useState('')
  const [consultCmdNo, setConsultCmdNo] = useState('')
  const [consultNbrCopie, setConsultNbrCopie] = useState(1)
  const [consultFilterStatus, setConsultFilterStatus] = useState<string | null>(null)
  const [consultBottomTab, setConsultBottomTab] = useState<'Generale' | 'Details'>('Generale')
  const [consultDetailModalOpen, setConsultDetailModalOpen] = useState(false)
  const [consultOptionsModalOpen, setConsultOptionsModalOpen] = useState(false)
  const [activeConsultBl, setActiveConsultBl] = useState<ConsultBL | null>(null)

  // Selected agency checklist
  const [agenciesChecklist, setAgenciesChecklist] = useState({
    all: true,
    a027: true,
    a041: false,
    a082: false,
  })

  const filteredConsultList = useMemo(() => {
    let res = consultList
    if (selectedChannel && selectedChannel !== 'all') {
      res = res.filter(c => (c.canal || 'vendeur') === selectedChannel)
    }
    if (consultFilterStatus) {
      res = res.filter(c => c.status === consultFilterStatus)
    }
    if (consultClientSearch) {
      const q = consultClientSearch.toLowerCase()
      res = res.filter(c => c.client.toLowerCase().includes(q) || c.codeClient.includes(q))
    }
    if (consultBlNo) {
      res = res.filter(c => c.blNo.includes(consultBlNo))
    }
    return res
  }, [consultList, selectedChannel, consultFilterStatus, consultClientSearch, consultBlNo])

  const consultTotalHt = useMemo(() => filteredConsultList.filter(c => c.status !== 'annule').reduce((acc, c) => acc + c.totalHt, 0), [filteredConsultList])
  const consultTotalTtc = useMemo(() => filteredConsultList.filter(c => c.status !== 'annule').reduce((acc, c) => acc + c.totalTtc, 0), [filteredConsultList])

  const handleSelectAllConsult = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked
    setConsultList(consultList.map(c => ({ ...c, selected: checked })))
  }

  const handleToggleSelectRow = (id: string) => {
    setConsultList(consultList.map(c => c.id === id ? { ...c, selected: !c.selected } : c))
  }

  // ==========================================
  // MVENTE STATE (Screenshot 3: MVente)
  // ==========================================
  const [mSearchClient, setMSearchClient] = useState('S')
  const [mSearchCode, setMSearchCode] = useState('')
  const [mSearchDate, setMSearchDate] = useState('2026-10-08')
  const [mSearchBl, setMSearchBl] = useState('')
  const [mTab, setMTab] = useState<'Generale' | 'InfoLivraison'>('Generale')
  const [mModClient, setMModClient] = useState('* abd er rahim kartirou')
  const [mModBl, setMModBl] = useState('')
  const [mModDate, setMModDate] = useState('2026-10-08')
  const [mModBlManuel, setMModBlManuel] = useState('')
  const [mModCmd, setMModCmd] = useState('')
  const [mModCom, setMModCom] = useState('')
  const [mModDroitTimbre, setMModDroitTimbre] = useState(false)
  const [mRemise, setMRemise] = useState('0')
  const [mAfficherDoc, setMAfficherDoc] = useState(true)

  // ==========================================
  // RENDER 1: CONSULTATIONS BLS (Screenshots 1 & 2)
  // ==========================================
  if (isConsultations) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar with Unified Ventes Hub Switcher */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">SALGES — Centre des Ventes (Consultations BLs)</span>
              <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded border border-slate-300 flex-wrap">
                {[
                  { id: 'saisie', label: '🚚 Saisie BL (Omni-Search)', href: '/admin/sales?mode=mixte', active: false },
                  { id: 'consult', label: '🔍 Consultations BLs', href: '/admin/sales?mode=consultations', active: true },
                  { id: 'modif', label: '✏️ Modifications (Ventes)', href: '/admin/sales?mode=modifications', active: false },
                  { id: 'avoirs', label: '↩️ Avoirs Clients', href: '/admin/ventes/avoirs', active: false },
                  { id: 'fact', label: '🧾 Facturation', href: '/admin/ventes/facturation', active: false },
                  { id: 'devis', label: '📑 Devis & Proforma', href: '/admin/ventes/devis', active: false },
                  { id: 'bc', label: '📋 Bons de Commande', href: '/admin/ventes/commandes', active: false },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => router.push(tab.href)}
                    className={`px-2 py-0.5 text-[10px] rounded transition cursor-pointer ${
                      tab.active ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-700 hover:bg-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">✕</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-1.5 overflow-auto">
            {/* CANAL DE VENTE FILTER BAR */}
            <div className="flex items-center justify-between gap-2 p-1.5 bg-slate-100 border border-slate-300 rounded-sm">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-slate-800">
                  {isAr ? 'قناة البيع والتوزيع :' : 'Canal de Vente :'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedChannel('all')}
                  className={`px-2 py-0.5 text-xs rounded font-semibold transition cursor-pointer ${
                    selectedChannel === 'all'
                      ? 'bg-slate-800 text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                  }`}
                >
                  {isAr ? '🌐 جميع القنوات (الكل)' : '🌐 Tous les canaux'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChannel('depot')}
                  className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
                    selectedChannel === 'depot'
                      ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-700 hover:bg-emerald-50 border border-slate-300'
                  }`}
                >
                  {isAr ? '🏬 البيع المباشر من المستودع' : '🏬 Ventes Directes Dépôt'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChannel('vendeur')}
                  className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
                    selectedChannel === 'vendeur'
                      ? 'bg-[#0284c7] text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-700 hover:bg-sky-50 border border-slate-300'
                  }`}
                >
                  {isAr ? '🚐 مبيعات البائعين والوكالات' : '🚐 Ventes Vendeurs Agence'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChannel('chauffeur')}
                  className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
                    selectedChannel === 'chauffeur'
                      ? 'bg-amber-600 text-white shadow-2xs font-bold'
                      : 'bg-white text-slate-700 hover:bg-amber-50 border border-slate-300'
                  }`}
                >
                  {isAr ? '🚛 تحميل الشاحنات والبائعين' : '🚛 Expéditions & Vendeurs'}
                </button>
              </div>
              <div className="text-[11px] font-bold text-slate-600">
                {filteredConsultList.length} BL(s) affiché(s)
              </div>
            </div>

            {/* Filter Section Top */}
            <div className="grid grid-cols-12 gap-3">
              {/* Left Column Controls */}
              <div className="col-span-8 flex flex-col gap-1.5">
                {/* Row 1: Client search, Type, Periode, Mois */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-700">Client :</span>
                    <input
                      type="text"
                      value={consultClientSearch}
                      onChange={e => setConsultClientSearch(e.target.value)}
                      className="h-6 w-36 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        toast.info(`Recherche des BLs pour le client "${consultClientSearch || 'Tous'}"...`)
                      }}
                      className="w-6 h-6 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 active:scale-95 flex items-center justify-center shadow-2xs cursor-pointer"
                      title="Lancer la recherche"
                    >
                      <Search className="w-3.5 h-3.5 text-slate-600" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-700">Type :</span>
                    <select
                      value={consultType}
                      onChange={e => setConsultType(e.target.value)}
                      className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs w-28"
                    >
                      <option value=""></option>
                      <option value="Standard">Standard</option>
                    </select>
                  </div>

                  <select
                    value={consultPeriod}
                    onChange={e => setConsultPeriod(e.target.value)}
                    className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs w-32 font-semibold"
                  >
                    <option value="aujourd'hui">aujourd&apos;hui</option>
                    <option value="hier">hier</option>
                    <option value="ce_mois">ce mois</option>
                    <option value="tout">Tous</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-700">Mois :</span>
                    <input type="text" className="h-6 w-14 text-center border border-slate-400 rounded-xs bg-white text-xs" />
                  </div>
                </div>

                {/* Row 2: Agencies Listbox + Dates + Secteurs + COM */}
                <div className="flex gap-2">
                  {/* Agency multi-check listbox */}
                  <div className="w-48 h-20 border border-slate-400 rounded-xs bg-white p-1 overflow-auto text-[10px] flex flex-col gap-0.5 shrink-0">
                    <label className="flex items-center gap-1 font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={agenciesChecklist.all}
                        onChange={e => setAgenciesChecklist({ all: e.target.checked, a027: e.target.checked, a041: e.target.checked, a082: e.target.checked })}
                      />
                      <span>S.TOUS</span>
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={agenciesChecklist.a027}
                        onChange={e => setAgenciesChecklist({ ...agenciesChecklist, a027: e.target.checked })}
                      />
                      <span>027:ABDELAILAH BOUKATCHA</span>
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={agenciesChecklist.a041}
                        onChange={e => setAgenciesChecklist({ ...agenciesChecklist, a041: e.target.checked })}
                      />
                      <span>041:KAMAL FAYAD</span>
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={agenciesChecklist.a082}
                        onChange={e => setAgenciesChecklist({ ...agenciesChecklist, a082: e.target.checked })}
                      />
                      <span>082:DAFOUNE ISSAM</span>
                    </label>
                  </div>

                  {/* Middle dates & sectors */}
                  <div className="flex flex-col gap-1 flex-1">
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[10px]">
                        <input type="checkbox" />
                        <span>dateCreation CL</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-600">Debut :</span>
                        <input type="date" value={consultDateDebut} onChange={e => setConsultDateDebut(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-600">Fin :</span>
                        <input type="date" value={consultDateFin} onChange={e => setConsultDateFin(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]" />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-600 w-12">Secteurs :</span>
                      <select value={consultSecteur} onChange={e => setConsultSecteur(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px] flex-1">
                        <option value="">Tous les secteurs</option>
                        {sectorsList.map(sec => (
                          <option key={sec.id} value={sec.code}>{sec.nom}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-600 w-12">COM :</span>
                      <select value={consultCom} onChange={e => setConsultCom(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px] flex-1">
                        <option value="">Tous les commerciaux</option>
                        {userAgencies.map(ag => (
                          <option key={ag} value={ag}>{ag}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Row 3: BL N°, CMD N°, Utilisateur */}
                <div className="flex items-center gap-3 pt-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-700">BL N° :</span>
                    <input type="text" value={consultBlNo} onChange={e => setConsultBlNo(e.target.value)} className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-700">CMD N° :</span>
                    <input type="text" value={consultCmdNo} onChange={e => setConsultCmdNo(e.target.value)} className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
                  </div>
                  <label className="flex items-center gap-1 text-[11px] text-sky-700">
                    <input type="checkbox" />
                    <span>Utili.CMDS</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-600">Utilisateur :</span>
                    <input type="text" className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
                  </div>
                </div>
              </div>

              {/* Right Column Action Buttons */}
              <div className="col-span-4 flex flex-col items-end gap-2">
                <div className="flex items-center gap-2 w-full justify-end">
                  <Button
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('salges_pos_sales_updated'))
                      }
                      toast.info('Actualisation des Bons de Livraison')
                    }}
                    className="h-9 px-10 text-xs font-bold text-white bg-red-600 hover:bg-red-700 border border-red-700 shadow-sm rounded-md"
                  >
                    Actualiser
                  </Button>
                  <label className="flex items-center gap-1 text-[10px] text-slate-600">
                    <input type="checkbox" />
                    <span>A.Autre Infos</span>
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => router.push('/admin/ventes/visites')}
                    className="h-7 px-4 bg-[#65a30d] hover:bg-[#4d7c0f] text-white rounded-xs text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                    title="Afficher la carte GPS en temps réel"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Carte(GPS)</span>
                  </button>
                  <label className="flex items-center gap-1 text-[10px] text-slate-600">
                    <input type="checkbox" />
                    <span>A.GPS Detail</span>
                  </label>
                </div>

                <div className="flex flex-col items-end gap-1 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => router.push('/admin/statistiques?view=pos_vente')}
                      className="text-xs text-slate-800 hover:underline flex items-center gap-1 cursor-pointer font-semibold"
                      title="Consulter le rapport des ventes"
                    >
                      <FileBarChart className="w-3.5 h-3.5" />
                      <span>Rapport de Vente</span>
                    </button>
                    <label className="flex items-center gap-1 text-[10px] text-slate-600">
                      <input type="checkbox" defaultChecked />
                      <span>Local</span>
                    </label>
                  </div>
                  <button
                    onClick={() => router.push('/admin/statistiques/ventes')}
                    className="text-xs text-slate-800 hover:underline flex items-center gap-1 cursor-pointer"
                    title="Consulter le rapport des remises par famille"
                  >
                    <span>🏷 Rapport des Remises (Familles)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Printing Parameters Box */}
            <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-0.5 pb-1 bg-transparent flex flex-wrap items-center justify-between">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Parametre d&apos;impression</legend>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" />
                  <span>Imp Ticket</span>
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" />
                  <span>Imp Direct</span>
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" />
                  <span>cacher PU</span>
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" />
                  <span>IMP BS</span>
                </label>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-700">NBR Copie :</span>
                  <select value={consultNbrCopie} onChange={e => setConsultNbrCopie(Number(e.target.value))} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-xs">
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                  </select>
                </div>

                <Button
                  onClick={() => toast.success('Impression groupée lancée')}
                  className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5 mr-1" />
                  Imprimer Tous
                </Button>
              </div>
            </fieldset>

            {/* Colored Status Badges Bar */}
            <div className="grid grid-cols-4 gap-1 pt-1 font-sans font-bold text-xs text-center text-white select-none">
              <div
                onClick={() => setConsultFilterStatus(consultFilterStatus === 'non_regle' ? null : 'non_regle')}
                className={`py-1 rounded-xs cursor-pointer bg-black hover:opacity-90 transition-opacity ${consultFilterStatus === 'non_regle' ? 'ring-2 ring-yellow-400' : ''}`}
              >
                BL Non réglé
              </div>
              <div
                onClick={() => setConsultFilterStatus(consultFilterStatus === 'regle' ? null : 'regle')}
                className={`py-1 rounded-xs cursor-pointer bg-[#0d9488] hover:opacity-90 transition-opacity ${consultFilterStatus === 'regle' ? 'ring-2 ring-yellow-400' : ''}`}
              >
                BL réglé
              </div>
              <div
                onClick={() => setConsultFilterStatus(consultFilterStatus === 'partiel' ? null : 'partiel')}
                className={`py-1 rounded-xs cursor-pointer bg-[#ea580c] hover:opacity-90 transition-opacity ${consultFilterStatus === 'partiel' ? 'ring-2 ring-yellow-400' : ''}`}
              >
                BL réglé partiellement
              </div>
              <div
                onClick={() => setConsultFilterStatus(consultFilterStatus === 'facture' ? null : 'facture')}
                className={`py-1 rounded-xs cursor-pointer bg-[#1d4ed8] hover:opacity-90 transition-opacity ${consultFilterStatus === 'facture' ? 'ring-2 ring-yellow-400' : ''}`}
              >
                BL facturé
              </div>
            </div>

            {/* Table BLs */}
            <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[220px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                  <tr>
                    <th className="p-1 border-r border-slate-200 text-center w-16">Imprimer</th>
                    <th className="p-1 border-r border-slate-200 text-center w-16">Options</th>
                    <th className="p-1 border-r border-slate-200 text-center w-8">
                      <input type="checkbox" checked={filteredConsultList.every(c => c.selected)} onChange={handleSelectAllConsult} />
                    </th>
                    <th className="p-1 border-r border-slate-200 min-w-[200px]">Client</th>
                    <th className="p-1 border-r border-slate-200 text-center w-16">CodeClient</th>
                    <th className="p-1 border-r border-slate-200 text-center w-24">Canal</th>
                    <th className="p-1 border-r border-slate-200 w-24">BL</th>
                    <th className="p-1 border-r border-slate-200 w-20">Date</th>
                    <th className="p-1 border-r border-slate-200 w-16">heure</th>
                    <th className="p-1 border-r border-slate-200 text-right w-20">DURÉE_MINUTES</th>
                    <th className="p-1 border-r border-slate-200 w-12 text-center">BC</th>
                    <th className="p-1 border-r border-slate-200 text-right w-20">TotalHT</th>
                    <th className="p-1 border-r border-slate-200 text-right w-20">TotalTTC</th>
                    <th className="p-1 text-right w-16">MT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredConsultList.map(c => (
                    <tr key={c.id} className={c.status === 'annule' ? 'bg-red-50/70 text-red-700 opacity-80' : 'hover:bg-sky-50'}>
                      <td className="p-1 border-r border-slate-200 text-center font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveConsultBl(c)
                            setConsultDetailModalOpen(true)
                          }}
                          className="px-2 py-0.5 rounded-xs text-[10px] bg-white hover:bg-sky-50 border border-slate-300 text-sky-800 font-bold cursor-pointer active:scale-95 shadow-2xs"
                        >
                          Afficher
                        </button>
                      </td>
                      <td className="p-1 border-r border-slate-200 text-center font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveConsultBl(c)
                            setConsultOptionsModalOpen(true)
                          }}
                          className="px-2 py-0.5 rounded-xs text-[10px] bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-medium cursor-pointer active:scale-95 shadow-2xs"
                        >
                          Options
                        </button>
                      </td>
                      <td className="p-1 border-r border-slate-200 text-center">
                        <input type="checkbox" checked={c.selected} onChange={() => handleToggleSelectRow(c.id)} />
                      </td>
                      <td className="p-1 border-r border-slate-200 font-sans font-semibold text-slate-800">{c.client}</td>
                      <td className="p-1 border-r border-slate-200 text-center">{c.codeClient}</td>
                      <td className="p-1 border-r border-slate-200 text-center font-sans">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold inline-block ${
                          c.canal === 'depot'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : c.canal === 'chauffeur'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-sky-100 text-sky-800 border border-sky-300'
                        }`}>
                          {c.canal === 'depot' ? '🏬 Dépôt' : c.canal === 'chauffeur' ? '🚛 Expédition Vendeur' : '🚐 Vendeur'}
                        </span>
                      </td>
                      <td className="p-1 border-r border-slate-200 font-bold text-sky-800">
                        <span className={c.status === 'annule' ? 'line-through text-red-700' : ''}>{c.blNo}</span>
                        {c.status === 'annule' && (
                          <span className="ml-1 px-1 py-0.5 rounded bg-red-100 text-red-700 border border-red-300 text-[9px] font-bold">ANNULÉ</span>
                        )}
                      </td>
                      <td className="p-1 border-r border-slate-200 font-sans">{formatDate(c.date)}</td>
                      <td className="p-1 border-r border-slate-200">{c.heure}</td>
                      <td className="p-1 border-r border-slate-200 text-right">{c.dureeMinutes.toFixed(2)}</td>
                      <td className="p-1 border-r border-slate-200 text-center">{c.bc}</td>
                      <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
                      <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
                      <td className="p-1 text-right">0,00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Panel Strip with Tabs: Generale | Details */}
            <div className="border border-slate-300 rounded bg-[#f4f7fa] p-2 flex flex-col gap-2">
              <div className="flex items-center gap-4 border-b border-slate-300 pb-1">
                <button
                  onClick={() => setConsultBottomTab('Generale')}
                  className={`px-6 py-0.5 text-xs font-bold ${consultBottomTab === 'Generale' ? 'text-sky-700 border-b-2 border-sky-600' : 'text-slate-600'}`}
                >
                  Generale
                </button>
                <button
                  onClick={() => setConsultBottomTab('Details')}
                  className={`px-6 py-0.5 text-xs font-bold ${consultBottomTab === 'Details' ? 'text-sky-700 border-b-2 border-sky-600' : 'text-slate-600'}`}
                >
                  Details
                </button>
              </div>

              {consultBottomTab === 'Generale' ? (
                /* Tab Generale (Screenshot 1) */
                <div className="flex flex-wrap items-center justify-between gap-4 font-mono">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 font-sans text-xs">
                      <span>NBR des BLS :</span>
                      <input readOnly value="36,00" className="h-6 w-20 text-center bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans text-xs">
                      <span>Total HT :</span>
                      <input readOnly value="20 843,69" className="h-6 w-28 text-center bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans text-xs">
                      <span>Total TTC :</span>
                      <input readOnly value="23 517,23" className="h-6 w-28 text-center bg-white border border-slate-300 rounded-xs font-bold text-sky-800" />
                    </div>
                  </div>

                  {/* Summary badges */}
                  <div className="flex items-center gap-3 font-sans text-xs font-bold">
                    <span>Total N.réglé [0,00]</span>
                    <span className="text-emerald-700">Total réglé [23 517,23]</span>
                    <span className="text-amber-600">BL réglé partiellement</span>
                    <span className="text-blue-700">BL facturé</span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2 font-sans">
                    <Button
                      onClick={() => router.push('/admin/sales?mode=modifications')}
                      className="h-7 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 text-xs shadow-2xs cursor-pointer"
                    >
                      BL Modifier ?
                    </Button>
                    <Button
                      onClick={async () => {
                        const sel = consultList.find((b) => b.selected)
                        if (!sel) {
                          toast.warning('Veuillez cocher ou sélectionner un bon de livraison à supprimer')
                          return
                        }
                        if (await salgesConfirm(`Confirmez-vous la suppression du bon de livraison ${sel.blNo} (${sel.client}) ?`, { variant: 'danger' })) {
                          setConsultList((prev) => prev.filter((b) => b.id !== sel.id))
                          toast.success(`Bon de livraison ${sel.blNo} supprimé !`)
                        }
                      }}
                      className="h-7 px-4 bg-white hover:bg-red-50 text-red-700 border border-slate-400 text-xs shadow-2xs cursor-pointer"
                    >
                      BL Supprimer ?
                    </Button>
                    <button
                      onClick={() => {
                        const headers = [
                          'N° BL',
                          'Code Client',
                          'Client',
                          'Date',
                          'Heure',
                          'Durée (Min)',
                          'BC',
                          'Total HT',
                          'Total TTC',
                          'Statut',
                        ]
                        const rows = consultList.map((b) => [
                          b.blNo,
                          b.codeClient,
                          b.client,
                          b.date,
                          b.heure,
                          b.dureeMinutes,
                          b.bc || '',
                          b.totalHt,
                          b.totalTtc,
                          b.status,
                        ])
                        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
                        const wb = XLSX.utils.book_new()
                        XLSX.utils.book_append_sheet(wb, ws, 'BL_Ventes')
                        XLSX.writeFile(wb, 'bl_ventes.xlsx')
                        toast.success('Bons de livraison exportés dans bl_ventes.xlsx !')
                      }}
                      className="w-8 h-8 rounded border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 flex items-center justify-center shadow-xs cursor-pointer"
                      title="Exporter en fichier Excel (XLSX)"
                    >
                      <FileSpreadsheet className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Tab Details (Screenshot 2) */
                <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="font-sans text-slate-700">Article Non Vendu :</span>
                    <input type="text" className="h-5 w-24 px-1 bg-white border border-slate-300 rounded-xs" />
                    <button onClick={() => toast.info('Affichage articles')} className="h-5 px-2 bg-white border border-slate-300 rounded-xs flex items-center gap-1 text-[10px]">
                      <Eye className="w-3 h-3" />
                      <span>Afficher ?</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 font-sans">
                      <span>Remise Articles :</span>
                      <input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>Remise BL :</span>
                      <input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>Total TTC :</span>
                      <input readOnly value="23 517,23" className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800" />
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 font-sans">
                      <span>Total Change :</span>
                      <input readOnly value="0" className="h-5 w-12 text-center bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>Total Avoir :</span>
                      <input readOnly value="0" className="h-5 w-12 text-center bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>Total TTC NET :</span>
                      <input readOnly value="23 517,23" className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>TVA Change :</span>
                      <input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" />
                    </div>
                    <div className="flex items-center gap-1 font-sans">
                      <span>Total HT NET :</span>
                      <input readOnly value="20 843,69" className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-slate-800" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 2: MVENTE (Screenshot 3: MVente)
  // ==========================================
  if (isModifications) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar with Unified Ventes Hub Switcher */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">SALGES — Centre des Ventes &amp; Modifications</span>
              <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded border border-slate-300 flex-wrap">
                {[
                  { id: 'saisie', label: '🚚 Saisie BL (Omni-Search)', href: '/admin/sales?mode=mixte', active: false },
                  { id: 'consult', label: '🔍 Consultations BLs', href: '/admin/sales?mode=consultations', active: false },
                  { id: 'modif', label: '✏️ Modifications (Ventes)', href: '/admin/sales?mode=modifications', active: true },
                  { id: 'avoirs', label: '↩️ Avoirs Clients', href: '/admin/ventes/avoirs', active: false },
                  { id: 'fact', label: '🧾 Facturation', href: '/admin/ventes/facturation', active: false },
                  { id: 'devis', label: '📑 Devis & Proforma', href: '/admin/ventes/devis', active: false },
                  { id: 'bc', label: '📋 Bons de Commande', href: '/admin/ventes/commandes', active: false },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => router.push(tab.href)}
                    className={`px-2 py-0.5 text-[10px] rounded transition cursor-pointer ${
                      tab.active ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-700 hover:bg-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">✕</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-2">
            {/* Top Groupbox Recherche */}
            <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Recherche</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Clients :</span>
                <select value={mSearchClient} onChange={e => setMSearchClient(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]">
                  <option value="">-- Tous les clients --</option>
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Code :</span>
                <input type="text" value={mSearchCode} onChange={e => setMSearchCode(e.target.value)} className="h-6 w-20 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Date :</span>
                <input type="date" value={mSearchDate} onChange={e => setMSearchDate(e.target.value)} className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">BL :</span>
                <select value={mSearchBl} onChange={e => setMSearchBl(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[140px]">
                  <option value=""></option>
                  {mergeStringOptions(consultList.map((b) => b.blNo), ['33-268478', '33-268479'], mSearchBl).map((bl) => (
                    <option key={bl} value={bl}>{bl}</option>
                  ))}
                </select>
              </div>
            </fieldset>

            {/* Tab Strip: Generale | Info Livraison */}
            <div className="flex items-center border-b border-slate-300 bg-[#e2e8f0]/40">
              <button
                onClick={() => setMTab('Generale')}
                className={`px-8 py-1 font-bold text-xs border-r border-slate-300 transition-colors ${mTab === 'Generale' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
              >
                Generale
              </button>
              <button
                onClick={() => setMTab('InfoLivraison')}
                className={`px-8 py-1 font-bold text-xs border-r border-slate-300 transition-colors ${mTab === 'InfoLivraison' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
              >
                Info Livraison
              </button>
            </div>

            {/* Groupbox Modification */}
            <fieldset className="border border-slate-300 rounded-sm px-3 pt-1.5 pb-2 bg-transparent flex flex-col gap-1.5">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Modification</legend>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Clients :</span>
                  <select value={mModClient} onChange={e => setMModClient(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]">
                    {mModClient && !clientsList.some(c => c.nom === mModClient) && (
                      <option value={mModClient}>⚠️ {mModClient}</option>
                    )}
                    {clientsList.map(c => (
                      <option key={c.id || c.code} value={c.nom}>{c.code}: {c.nom}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">BL :</span>
                  <input type="text" value={mModBl} onChange={e => setMModBl(e.target.value)} className="h-6 w-32 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Date :</span>
                  <input type="date" value={mModDate} onChange={e => setMModDate(e.target.value)} className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs" />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">BL Manuel:</span>
                  <input type="text" value={mModBlManuel} onChange={e => setMModBlManuel(e.target.value)} className="h-6 w-28 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Com :</span>
                  <select value={mModCom} onChange={e => setMModCom(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[160px]">
                    <option value="">(Tous)</option>
                    {userAgencies.map(ag => (
                      <option key={ag} value={ag}>{ag}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">bon de commande:</span>
                  <input type="text" value={mModCmd} onChange={e => setMModCmd(e.target.value)} className="h-6 w-36 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
                </div>

                <label className="flex items-center gap-1 text-[11px] text-sky-700 cursor-pointer">
                  <input type="checkbox" checked={mModDroitTimbre} onChange={e => setMModDroitTimbre(e.target.checked)} />
                  <span>Ajouter Droit de timbre</span>
                </label>
              </div>
            </fieldset>

            {/* Table MVente */}
            <div className="flex-1 mx-1 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300 mt-1">
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                    <tr>
                      <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                      <th className="p-1 border-r border-slate-200 min-w-[200px]">-------------------- Article --------------------</th>
                      <th className="p-1 border-r border-slate-200">CodeBarre</th>
                      <th className="p-1 border-r border-slate-200">Ref</th>
                      <th className="p-1 border-r border-slate-200">Variant</th>
                      <th className="p-1 border-r border-slate-200">Nom</th>
                      <th className="p-1 border-r border-slate-200 text-right">QT</th>
                      <th className="p-1 border-r border-slate-200 text-right">PU</th>
                      <th className="p-1 border-r border-slate-200 text-right">TVA</th>
                      <th className="p-1 border-r border-slate-200 text-right">HT</th>
                      <th className="p-1 border-r border-slate-200 text-right">TOTAL</th>
                      <th className="p-1">Remarques</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {lines.map((l, index) => (
                      <tr key={l.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
                        <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
                        <td className="p-1 border-r border-slate-200">{l.codeBarre}</td>
                        <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">-</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold">{l.qt}</td>
                        <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.pu)}</td>
                        <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                        <td className="p-1 font-sans">{l.remarques}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Floating Action Buttons on Right */}
              <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-3 gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (effectiveCatalog.length > 0) {
                      handleAddProduct(effectiveCatalog[lines.length % effectiveCatalog.length])
                    }
                  }}
                  className="w-8 h-8 rounded-full border-2 border-amber-600 bg-white hover:bg-amber-50 text-amber-700 flex items-center justify-center shadow-xs cursor-pointer"
                  title="Ajouter premier article"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    let addedCount = 0
                    effectiveCatalog.forEach((p) => {
                      if (!lines.some((l) => l.reference === p.ref || l.codeBarre === p.codeBarre)) {
                        handleAddProduct(p)
                        addedCount++
                      }
                    })
                    if (addedCount > 0) {
                      toast.success(`${addedCount} article(s) du catalogue ajoutés aux lignes de vente !`)
                    } else {
                      toast.info('Tous les articles du catalogue sont déjà présents dans les lignes.')
                    }
                  }}
                  className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
                  title="Charger tous les articles disponibles"
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const withQty = lines.filter((l) => l.qt > 0)
                    if (withQty.length > 0 && withQty.length < lines.length) {
                      setLines(withQty)
                      toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
                    } else if (lines.length > 0) {
                      setLines([])
                      toast.info('Lignes de vente réinitialisées')
                    }
                  }}
                  className="w-8 h-8 rounded-full border-2 border-red-500 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center shadow-xs cursor-pointer"
                  title="Filtrer lignes avec quantité ou réinitialiser"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Footer Row 1: Remise & Totals */}
            <div className="flex items-center justify-between gap-6 pt-1 font-mono text-[11px]">
              <div className="flex items-center gap-1.5 font-sans">
                <span>Remise :</span>
                <input type="text" value={mRemise} onChange={e => setMRemise(e.target.value)} className="h-6 w-20 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono" />
                <button onClick={() => toast.success(`Remise ${mRemise} appliquée`)} className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs">
                  OK
                </button>
              </div>

              <div className="flex items-center gap-8">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-xs text-slate-700">Total HT :</span>
                  <input readOnly value={totalHt > 0 ? formatAmount(totalHt) : ''} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-sans text-xs text-slate-700">Total TTC :</span>
                  <input readOnly value={totalTtc > 0 ? formatAmount(totalTtc) : '0'} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800" />
                </div>
              </div>
            </div>

            {/* Footer Row 2: Checkbox & Action Buttons */}
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-1.5 text-[11px] text-sky-700 cursor-pointer font-medium pl-6">
                <input type="checkbox" checked={mAfficherDoc} onChange={e => setMAfficherDoc(e.target.checked)} />
                <span>Afficher le document</span>
              </label>

              <div className="flex items-center gap-4 pr-32">
                <Button onClick={() => toast.success('Vente modifiée avec succès')} className="h-9 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm rounded-md">
                  Enregistrer
                </Button>
                <Button
                  onClick={() => {
                    setLines([])
                    toast.info('Vente supprimée')
                  }}
                  className="h-9 px-10 text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-slate-300 shadow-sm rounded-md flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4 text-orange-600" />
                  <span>Supprimer</span>
                </Button>
                <Button onClick={() => router.push('/admin')} className="h-9 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md">
                  Annuler
                </Button>
              </div>
              <div></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 3: VENTE WINDOW (Reference, Barcode, Designation, Mixte)
  // ==========================================
  return (
    <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
      <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
        {/* Title Bar with Unified Ventes Hub Switcher */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">SALGES — Centre des Ventes (Saisie BL Vente)</span>
            <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded border border-slate-300 flex-wrap">
              {[
                { id: 'saisie', label: '🚚 Saisie BL (Omni-Search)', href: '/admin/sales?mode=mixte', active: true },
                { id: 'consult', label: '🔍 Consultations BLs', href: '/admin/sales?mode=consultations', active: false },
                { id: 'modif', label: '✏️ Modifications (Ventes)', href: '/admin/sales?mode=modifications', active: false },
                { id: 'avoirs', label: '↩️ Avoirs Clients', href: '/admin/ventes/avoirs', active: false },
                { id: 'fact', label: '🧾 Facturation', href: '/admin/ventes/facturation', active: false },
                { id: 'devis', label: '📑 Devis & Proforma', href: '/admin/ventes/devis', active: false },
                { id: 'bc', label: '📋 Bons de Commande', href: '/admin/ventes/commandes', active: false },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => router.push(tab.href)}
                  className={`px-2 py-0.5 text-[10px] rounded transition cursor-pointer ${
                    tab.active ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-700 hover:bg-white font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div data-legacy-window-bar="true" className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
            <span
              onClick={() => router.push('/admin')}
              className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
            >
              ✕
            </span>
          </div>
        </div>

        {/* Channel Selector Bar for Saisie BL */}
        <div className="px-3 pt-2">
          <div className="flex items-center justify-between gap-2 p-1.5 bg-slate-50 border border-slate-300 rounded-sm">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-700">
                {isAr ? 'قناة البيع والتوزيع :' : 'Canal de Vente :'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedChannel('depot')
                  setCommercial('COMPTOIR DEPOT / SIEGE')
                  setChauffeur('')
                  toast.info(
                    isAr
                      ? 'تم تفعيل القناة: البيع المباشر من المستودع / الشباك'
                      : 'Canal activé : Vente Directe Dépôt / Comptoir'
                  )
                }}
                className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                  selectedChannel === 'depot'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                }`}
              >
                {isAr ? '🏬 البيع المباشر من المستودع' : '🏬 Vente Directe Dépôt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedChannel('vendeur')
                  setCommercial('105: SAID KENCHOUR (Vendeur)')
                  setChauffeur('')
                  toast.info(
                    isAr
                      ? 'تم تفعيل القناة: مبيعات البائعين والوكالات'
                      : 'Canal activé : Ventes Vendeurs / Agence'
                  )
                }}
                className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                  selectedChannel === 'vendeur'
                    ? 'bg-[#0284c7] text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                }`}
              >
                {isAr ? '🚐 مبيعات البائعين والوكالات' : '🚐 Ventes Vendeurs Agence'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedChannel('chauffeur')
                  setChauffeur('MOHAMED CHAUFFEUR')
                  setMatricule('CAMION-DANONE-01')
                  toast.info(
                    isAr
                      ? 'تم تفعيل القناة: تحميل وتوصيل الشاحنات والبائعين'
                      : 'Canal activé : Expéditions Vendeurs / Camion'
                  )
                }}
                className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                  selectedChannel === 'chauffeur'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                }`}
              >
                {isAr ? '🚛 توصيل وتحميل البائعين' : '🚛 Chargement & Vendeurs'}
              </button>
            </div>
            {selectedChannel !== 'all' && (
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white ${
                selectedChannel === 'depot' ? 'bg-emerald-700' : selectedChannel === 'chauffeur' ? 'bg-amber-700' : 'bg-sky-700'
              }`}>
                {selectedChannel === 'depot' ? 'DEPOT DIRECT' : selectedChannel === 'chauffeur' ? 'EXPEDITION VENDEUR' : 'AGENCE VENDEUR'}
              </span>
            )}
          </div>
        </div>

        {/* 1. GroupBox Details */}
        <div className="px-3 pt-2">
          <fieldset className="border border-slate-300 rounded-sm px-3 pt-1.5 pb-2 bg-transparent flex flex-col gap-1.5">
            <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Details</legend>

            {/* Row 1: Clients, Code, +, Search, BL, Date */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-700 font-medium">Clients :</span>
                <select
                  value={selectedClientCode}
                  onChange={e => setSelectedClientCode(e.target.value)}
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[220px]"
                >
                  {selectedClientCode && !clientsList.some(c => c.code === selectedClientCode) && (
                    <option value={selectedClientCode}>⚠️ {selectedClientCode} (Client historique)</option>
                  )}
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-700 font-medium">Code :</span>
                <input
                  type="text"
                  value={selectedClientCode}
                  onChange={e => setSelectedClientCode(e.target.value)}
                  className="h-6 w-16 px-1.5 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold"
                />
              </div>

              {/* Round Blue Plus Button */}
              <button
                type="button"
                onClick={() => router.push('/admin/clients')}
                className="w-5 h-5 rounded-full border border-sky-600 bg-white hover:bg-sky-50 text-sky-600 flex items-center justify-center shadow-2xs cursor-pointer"
                title="Gérer / Ajouter un client"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              {/* Round Green Search Button */}
              <button
                type="button"
                onClick={() => {
                  if (clientsList.length === 0) return
                  const currentIdx = clientsList.findIndex((c) => c.code === selectedClientCode)
                  const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % clientsList.length
                  setSelectedClientCode(clientsList[nextIdx].code)
                  toast.info(`Client sélectionné : ${clientsList[nextIdx].nom} (${clientsList[nextIdx].code})`)
                }}
                className="w-5 h-5 rounded-full border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-2xs cursor-pointer"
                title="Parcourir / Sélectionner client suivant"
              >
                <Search className="w-3 h-3" />
              </button>

              <div className="flex items-center gap-1.5 ml-2">
                <span className="text-[11px] text-slate-700 font-medium">BL :</span>
                <input
                  type="text"
                  value={blNumber}
                  onChange={e => setBlNumber(e.target.value)}
                  className="h-6 w-32 px-2 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold text-slate-800"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-700 font-medium">Date :</span>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            {/* Row 2: Solde, BL Manuel, bon de commande, Com */}
            <div className="flex flex-wrap items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-red-600">Solde</span>
                <span className="text-xs font-bold text-red-600 font-mono">
                  {(currentClient as any).solde ?? (currentClient as any).balance ?? 0 > 0 ? `${formatAmount((currentClient as any).solde ?? (currentClient as any).balance ?? 0)} DH` : '0.00 DH'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-700">BL Manuel :</span>
                <input
                  type="text"
                  value={blManuel}
                  onChange={e => setBlManuel(e.target.value)}
                  className="h-6 w-28 px-1.5 border border-slate-400 rounded-xs bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-700">bon de commande :</span>
                <input
                  type="text"
                  value={bonDeCommande}
                  onChange={e => setBonDeCommande(e.target.value)}
                  className="h-6 w-40 px-1.5 border border-slate-400 rounded-xs bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-700">Com :</span>
                <select
                  value={commercial}
                  onChange={e => setCommercial(e.target.value)}
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[180px]"
                >
                  {userAgencies.map(ag => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>
        </div>

        {/* 2. Middle Controls Strip */}
        <div className="px-3 pt-2 grid grid-cols-12 gap-3">
          {/* Left Column: Reglement Espece + Price Tiers (4 cols) */}
          <div className="col-span-4">
            <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-1 pb-2 bg-transparent h-full flex flex-col justify-between">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Reglement Espece</legend>

              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-[11px] text-slate-700 font-medium">Montant Reglement :</span>
                <input
                  type="text"
                  value={montantReglement}
                  onChange={e => setMontantReglement(e.target.value)}
                  className="h-6 flex-1 px-2 text-right border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold"
                />
              </div>

              {/* Price Tier Circular Badges */}
              <div className="flex items-center justify-between py-2 px-1">
                {/* Prix1 */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => setPriceTier('Prix1')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-all ${
                      priceTier === 'Prix1'
                        ? 'bg-[#1d4ed8] text-white border-2 border-red-500 ring-2 ring-blue-300'
                        : 'bg-white text-blue-800 border-2 border-dashed border-blue-400'
                    }`}
                  >
                    Prix1
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>

                {/* Prix2 */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => setPriceTier('Prix2')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-all ${
                      priceTier === 'Prix2'
                        ? 'bg-amber-500 text-white border-2 border-red-500 ring-2 ring-amber-300'
                        : 'bg-white text-amber-700 border-2 border-dashed border-amber-400'
                    }`}
                  >
                    Prix2
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>

                {/* Prix3 */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => setPriceTier('Prix3')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-all ${
                      priceTier === 'Prix3'
                        ? 'bg-amber-500 text-white border-2 border-red-500 ring-2 ring-amber-300'
                        : 'bg-white text-amber-700 border-2 border-dashed border-amber-400'
                    }`}
                  >
                    Prix3
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>

                {/* Prix4 */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => setPriceTier('Prix4')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-all ${
                      priceTier === 'Prix4'
                        ? 'bg-amber-500 text-white border-2 border-red-500 ring-2 ring-amber-300'
                        : 'bg-white text-amber-700 border-2 border-dashed border-amber-400'
                    }`}
                  >
                    Prix4
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>

                {/* Colis / Package Icon */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => setPriceTier('Colis')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-amber-700 shadow-xs transition-all ${
                      priceTier === 'Colis'
                        ? 'bg-amber-500 text-white border-2 border-red-500 ring-2 ring-amber-300'
                        : 'bg-white border-2 border-dashed border-amber-400'
                    }`}
                  >
                    <Package className="w-5 h-5 text-amber-700" />
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>
              </div>

              {/* Espece Reçu & espece a rendre */}
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-700 w-28">Espece Reçu :</span>
                  <input
                    type="text"
                    value={especeRecu}
                    onChange={e => setEspeceRecu(e.target.value)}
                    placeholder="0.00"
                    className="h-6 flex-1 px-2 text-right border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-700 w-28">espece a rendre :</span>
                  <input
                    readOnly
                    value={especeARendre}
                    className="h-6 flex-1 px-2 text-right border border-slate-300 rounded-xs bg-white text-xs font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>
            </fieldset>
          </div>

          {/* Right & Middle Columns: Facturation, Info Livraison, Bon de Livraison, Ticket (8 cols) */}
          <div className="col-span-8 flex flex-col gap-1.5">
            {/* Top row with checkbox */}
            <div className="flex justify-end">
              <label className="flex items-center gap-1.5 text-[11px] text-sky-700 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={ajouterDroitDeTimbre}
                  onChange={e => setAjouterDroitDeTimbre(e.target.checked)}
                  className="rounded text-sky-600"
                />
                <span>Ajouter Droit de timbre</span>
              </label>
            </div>

            {/* Middle Groups: Facturation & Info Livraison */}
            <div className="grid grid-cols-12 gap-3">
              {/* Facturation */}
              <div className="col-span-3">
                <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Facturation</legend>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={facturer} onChange={e => setFacturer(e.target.checked)} className="rounded text-sky-600" />
                      <span>Facturer</span>
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={afficherFacture} onChange={e => setAfficherFacture(e.target.checked)} className="rounded text-sky-600" />
                      <span>Afficher</span>
                    </label>
                  </div>
                </fieldset>
              </div>

              {/* Info Livraison */}
              <div className="col-span-9">
                <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-1.5 bg-transparent">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Info Livraison</legend>
                  <div className="grid grid-cols-12 gap-2 pt-0.5">
                    <div className="col-span-6 flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600 w-16">vendeur :</span>
                      <input
                        type="text"
                        value={chauffeur}
                        onChange={e => setChauffeur(e.target.value)}
                        className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs"
                      />
                    </div>
                    <div className="col-span-6 flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600 w-16">Matricule :</span>
                      <input
                        type="text"
                        value={matricule}
                        onChange={e => setMatricule(e.target.value)}
                        className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs"
                      />
                    </div>
                    <div className="col-span-12 flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600 w-16">Adresse :</span>
                      <input
                        type="text"
                        value={adresseLivraison}
                        onChange={e => setAdresseLivraison(e.target.value)}
                        className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs"
                      />
                    </div>
                  </div>
                </fieldset>
              </div>
            </div>

            {/* Bottom Groups: Bon de Livraison & Ticket */}
            <div className="grid grid-cols-12 gap-3">
              {/* Bon de Livraison */}
              <div className="col-span-7">
                <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Bon de Livraison</legend>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={afficherBl} onChange={e => setAfficherBl(e.target.checked)} className="rounded text-sky-600" />
                      <span>Afficher</span>
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={cacherPu} onChange={e => setCacherPu(e.target.checked)} className="rounded text-sky-600" />
                      <span>cacher PU</span>
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={impBs} onChange={e => setImpBs(e.target.checked)} className="rounded text-sky-600" />
                      <span>IMP BS</span>
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={impDirect} onChange={e => setImpDirect(e.target.checked)} className="rounded text-sky-600" />
                      <span>Imp Direct</span>
                    </label>
                  </div>
                </fieldset>
              </div>

              {/* Ticket */}
              <div className="col-span-5">
                <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full flex items-center justify-between">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Ticket</legend>
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={ticketChecked} onChange={e => setTicketChecked(e.target.checked)} className="rounded text-sky-600" />
                    <span>Ticket</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      window.print()
                      toast.success(`Impression du dernier ticket (${blNumber}) envoyée !`)
                    }}
                    className="h-6 px-3 border border-slate-300 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-800 shadow-2xs cursor-pointer"
                  >
                    Derniere Ticket
                  </button>
                </fieldset>
              </div>
            </div>

            {/* Long Action Button */}
            <div className="flex justify-end pt-1">
              <button
                onClick={handleLoadArticlesWithStock}
                className="h-7 px-8 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs flex items-center gap-2"
              >
                <span>Charger Liste Articles Avec Stock</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Tab Strip: Saisir | Fiche Article */}
        <div className="flex items-center border-b border-slate-300 mx-3 mt-2 bg-[#e2e8f0]/40">
          <button
            onClick={() => setActiveTab('Saisir')}
            className={`px-8 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${
              activeTab === 'Saisir'
                ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]'
                : 'text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            Saisir
          </button>
          <button
            onClick={() => setActiveTab('FicheArticle')}
            className={`px-8 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${
              activeTab === 'FicheArticle'
                ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]'
                : 'text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            Fiche Article
          </button>
        </div>

        {/* 4. Table Area with Right Floating Buttons */}
        <div className="flex-1 mx-3 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300">
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                <tr>
                  <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                  <th className="p-1 border-r border-slate-200 text-center w-12">Delete</th>

                  {/* Mode-Specific Columns */}
                  {effectiveEntryMode === 'reference' && (
                    <>
                      <th className="p-1 border-r border-slate-200 min-w-[100px]">--Reference----</th>
                      <th className="p-1 border-r border-slate-200 min-w-[150px]">Nom</th>
                    </>
                  )}
                  {effectiveEntryMode === 'barcode' && (
                    <>
                      <th className="p-1 border-r border-slate-200 min-w-[120px]">CodeBarre</th>
                      <th className="p-1 border-r border-slate-200 min-w-[150px]">Nom</th>
                    </>
                  )}
                  {effectiveEntryMode === 'designation' && (
                    <th className="p-1 border-r border-slate-200 min-w-[220px]">------------------------ Article ------------------------</th>
                  )}
                  {effectiveEntryMode === 'mixte' && (
                    <>
                      <th className="p-1 border-r border-slate-200 min-w-[180px]">------------------------ Article ------------------------</th>
                      <th className="p-1 border-r border-slate-200">CodeBarre</th>
                      <th className="p-1 border-r border-slate-200">Ref</th>
                      <th className="p-1 border-r border-slate-200">Nom</th>
                    </>
                  )}

                  {/* Orange QT.Carton column */}
                  <th className="p-1 border-r border-slate-200 text-center bg-amber-400 text-white font-bold w-20">QT.Carton</th>
                  <th className="p-1 border-r border-slate-200 text-right w-14">QT</th>
                  <th className="p-1 border-r border-slate-200 text-right w-14">PU</th>
                  <th className="p-1 border-r border-slate-200 text-right w-10">TVA</th>
                  <th className="p-1 border-r border-slate-200 text-right w-16">HT</th>
                  <th className="p-1 border-r border-slate-200 text-right w-16">TOTAL</th>
                  <th className="p-1 border-r border-slate-200 min-w-[100px]">Remarques</th>
                  <th className="p-1 border-r border-slate-200 text-right w-16">Remise %</th>
                  <th className="p-1 text-center w-12">Erreur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="p-8 text-center text-slate-400 font-sans italic">
                      Aucun article dans cette vente. Utilisez le bouton &quot;Charger Liste Articles Avec Stock&quot; ou les boutons de recherche 🔍
                    </td>
                  </tr>
                ) : (
                  lines.map((l, index) => (
                    <tr key={l.id} className="hover:bg-sky-50">
                      <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
                      <td className="p-1 border-r border-slate-200 text-center font-sans">
                        <button
                          onClick={() => handleDeleteLine(l.id)}
                          className="w-5 h-5 border border-red-300 rounded bg-red-50 hover:bg-red-100 text-red-600 inline-flex items-center justify-center"
                        >
                          ✕
                        </button>
                      </td>

                      {effectiveEntryMode === 'reference' && (
                        <>
                          <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
                          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
                        </>
                      )}
                      {effectiveEntryMode === 'barcode' && (
                        <>
                          <td className="p-1 border-r border-slate-200 font-bold">{l.codeBarre}</td>
                          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
                        </>
                      )}
                      {effectiveEntryMode === 'designation' && (
                        <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
                      )}
                      {effectiveEntryMode === 'mixte' && (
                        <>
                          <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
                          <td className="p-1 border-r border-slate-200">{l.codeBarre}</td>
                          <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
                          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
                        </>
                      )}

                      {/* QT.Carton edit */}
                      <td className="p-1 border-r border-slate-200 text-center bg-amber-50">
                        <input
                          type="number"
                          value={l.qtCarton}
                          onChange={e => handleUpdateLine(l.id, 'qtCarton', Number(e.target.value))}
                          className="w-16 h-5 text-center bg-white border border-slate-300 rounded-xs font-bold"
                        />
                      </td>

                      {/* QT edit */}
                      <td className="p-1 border-r border-slate-200 text-right">
                        <input
                          type="number"
                          value={l.qt}
                          onChange={e => handleUpdateLine(l.id, 'qt', Number(e.target.value))}
                          className="w-14 h-5 text-right bg-white border border-slate-300 rounded-xs font-bold"
                        />
                      </td>

                      <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.pu)}</td>
                      <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
                      <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                      <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                      <td className="p-1 border-r border-slate-200 font-sans text-slate-500">
                        <input
                          type="text"
                          value={l.remarques}
                          onChange={e => {
                            const val = e.target.value
                            setLines(lines.map(item => item.id === l.id ? { ...item, remarques: val } : item))
                          }}
                          className="w-full h-5 px-1 bg-transparent border-0 text-[10px]"
                        />
                      </td>
                      <td className="p-1 border-r border-slate-200 text-right">{l.remisePercent}%</td>
                      <td className={`p-1 text-center font-sans ${l.erreur ? 'text-red-600 font-bold bg-red-100/90 animate-pulse' : 'text-emerald-600'}`}>
                        {l.erreur ? `⚠️ ${l.erreur}` : '✓'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Floating Action Buttons on Right */}
          <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-3 gap-3 shrink-0">
            <button
              onClick={() => {
                if (effectiveCatalog.length > 0) {
                  handleAddProduct(effectiveCatalog[lines.length % effectiveCatalog.length])
                }
              }}
              className="w-8 h-8 rounded-full border-2 border-amber-600 bg-white hover:bg-amber-50 text-amber-700 flex items-center justify-center shadow-xs cursor-pointer"
              title="Ajouter article rapide"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                let addedCount = 0
                effectiveCatalog.forEach((p) => {
                  const exists = lines.some((l) => l.reference === p.ref)
                  if (!exists) {
                    handleAddProduct(p)
                    addedCount++
                  }
                })
                if (addedCount > 0) {
                  toast.success(`${addedCount} article(s) du catalogue ajoutés aux lignes de modification !`)
                } else {
                  toast.info('Tous les articles du catalogue sont déjà présents dans les lignes.')
                }
              }}
              className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
              title="Charger tous les articles du catalogue"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                const withQty = lines.filter((l) => l.qt > 0)
                if (withQty.length > 0 && withQty.length < lines.length) {
                  setLines(withQty)
                  toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
                } else if (lines.length > 0) {
                  setLines([])
                  toast.info('Lignes de modification réinitialisées')
                }
              }}
              className="w-8 h-8 rounded-full border-2 border-red-500 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center shadow-xs cursor-pointer"
              title="Filtrer lignes avec quantité ou réinitialiser"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5. Footer Area */}
        <div className="px-3 pt-2 pb-1">
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]">
            {/* Remises */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 font-sans">
                <span className="text-[11px] text-slate-700">Remise Globale % :</span>
                <input
                  type="text"
                  value={remiseGlobalePercent}
                  onChange={e => setRemiseGlobalePercent(e.target.value)}
                  className="h-6 w-16 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const p = parseFloat(remiseGlobalePercent) || 0
                    if (lines.length === 0) {
                      toast.warning('Aucune ligne dans le bon de livraison')
                      return
                    }
                    setLines(prev =>
                      prev.map(l => {
                        const brut = l.qt * l.pu
                        const netHt = brut * (1 - p / 100)
                        return {
                          ...l,
                          remisePercent: p,
                          ht: netHt,
                          total: netHt * (1 + (l.tva || 0) / 100),
                        }
                      })
                    )
                    toast.success(`Remise globale de ${p}% appliquée à toutes les lignes !`)
                  }}
                  className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs cursor-pointer active:scale-95"
                >
                  OK
                </button>
              </div>

              <div className="flex items-center gap-1.5 font-sans">
                <span className="text-[11px] text-slate-700">Remise :</span>
                <input
                  type="text"
                  value={remiseGlobaleVal}
                  onChange={e => setRemiseGlobaleVal(e.target.value)}
                  className="h-6 w-20 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = parseFloat(remiseGlobaleVal) || 0
                    if (lines.length === 0) {
                      toast.warning('Aucune ligne dans le bon de livraison')
                      return
                    }
                    const brutTot = lines.reduce((s, l) => s + l.qt * l.pu, 0)
                    if (brutTot <= 0) return
                    const effPercent = Math.min(100, Math.max(0, (val / brutTot) * 100))
                    setRemiseGlobalePercent(effPercent.toFixed(2))
                    setLines(prev =>
                      prev.map(l => {
                        const brut = l.qt * l.pu
                        const netHt = brut * (1 - effPercent / 100)
                        return {
                          ...l,
                          remisePercent: effPercent,
                          ht: netHt,
                          total: netHt * (1 + (l.tva || 0) / 100),
                        }
                      })
                    )
                    toast.success(`Remise de ${val.toFixed(2)} DH (${effPercent.toFixed(2)}%) appliquée !`)
                  }}
                  className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs cursor-pointer active:scale-95"
                >
                  OK
                </button>
              </div>
            </div>

            {/* Totals on Right */}
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-700">Total HT :</span>
                <input
                  readOnly
                  value={totalHt > 0 ? formatAmount(totalHt) : ''}
                  className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-700">Total TTC :</span>
                <input
                  readOnly
                  value={totalTtc > 0 ? formatAmount(totalTtc) : ''}
                  className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-700">Total QT :</span>
                <input
                  readOnly
                  value={totalQt > 0 ? totalQt.toString() : ''}
                  className="h-6 w-24 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Model checkbox & Centered Action Buttons */}
          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer font-sans">
              <input
                type="checkbox"
                checked={enregistrerCommeModele}
                onChange={e => setEnregistrerCommeModele(e.target.checked)}
                className="rounded text-sky-600"
              />
              <span>Enregistrer comme modèle</span>
            </label>

            <div className="flex items-center gap-4 pr-32">
              <Button
                onClick={handleSaveSale}
                className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-sm rounded-md"
              >
                Enregistrer
              </Button>
              <Button
                onClick={() => router.push('/admin')}
                className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md"
              >
                Annuler
              </Button>
            </div>
            <div></div>
          </div>
        </div>

        {/* Modal: Détail du BL (Afficher) */}
        <Dialog open={consultDetailModalOpen} onOpenChange={setConsultDetailModalOpen}>
          <DialogContent className="max-w-2xl bg-[#f0f4f8] border border-[#7ba0bf]">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
                <span>Bon de Livraison N° {activeConsultBl?.blNo}</span>
                <span className="text-xs font-mono font-normal text-slate-500">
                  {activeConsultBl?.date} {activeConsultBl?.heure}
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded border">
                <div>
                  <span className="text-slate-500 text-[11px] block">Client :</span>
                  <span className="font-bold text-slate-900">{activeConsultBl?.client} (#{activeConsultBl?.codeClient})</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Vendeur / Agence :</span>
                  <span className="font-semibold text-slate-800">{activeConsultBl?.vendeur || '256:AGHDOUM MOHAMED AMINE'}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Total TTC :</span>
                  <span className="font-bold text-sky-900 font-mono text-sm">{activeConsultBl?.totalTtc?.toFixed(2)} DH</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Total HT :</span>
                  <span className="font-mono text-slate-700">{activeConsultBl?.totalHt?.toFixed(2)} DH</span>
                </div>
              </div>

              {/* Items Summary Table */}
              <div className="border rounded overflow-hidden">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead className="bg-slate-100 border-b">
                    <tr>
                      <th className="p-1.5 font-sans">Désignation Produit</th>
                      <th className="p-1.5 text-center">QT</th>
                      <th className="p-1.5 text-right">P.U HT</th>
                      <th className="p-1.5 text-right">Total TTC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-1.5 font-sans font-medium">1061 GERVAIS UHT DEMI-ECREME 1L</td>
                      <td className="p-1.5 text-center font-bold">20</td>
                      <td className="p-1.5 text-right">3.80</td>
                      <td className="p-1.5 text-right font-bold text-sky-900">83.60</td>
                    </tr>
                    <tr>
                      <td className="p-1.5 font-sans font-medium">1002 RAIBI JAMILA FRAISE 170G</td>
                      <td className="p-1.5 text-center font-bold">40</td>
                      <td className="p-1.5 text-right">2.50</td>
                      <td className="p-1.5 text-right font-bold text-sky-900">110.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {activeConsultBl?.signature && (
                <div className="p-2 border rounded bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-700 block">
                      Émargement / Signature Client (Digital) :
                    </span>
                    <span className="text-[10px] text-emerald-700">
                      ✓ Signé électroniquement sur Mobile vendeur
                    </span>
                  </div>
                  <img
                    src={activeConsultBl.signature}
                    alt="Signature Client"
                    className="h-12 max-w-[140px] border border-slate-300 rounded bg-white p-1 object-contain"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  onClick={() => {
                    if (!activeConsultBl) return
                    const msg = buildBlWhatsAppMessage(activeConsultBl)
                    const url = getWhatsAppUrl(null, msg)
                    window.open(url, '_blank')
                    toast.success('Lien WhatsApp généré !')
                  }}
                  className="bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </Button>
                <Button
                  onClick={() => {
                    window.print()
                    toast.success(`Impression du BL ${activeConsultBl?.blNo} lancée !`)
                  }}
                  className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer le BL</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setConsultDetailModalOpen(false)}
                  className="text-xs"
                >
                  Fermer
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Modal: Options du BL */}
        <Dialog open={consultOptionsModalOpen} onOpenChange={setConsultOptionsModalOpen}>
          <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                <span>Options du Bon de Livraison #{activeConsultBl?.blNo}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="p-3 bg-white border border-slate-300 rounded space-y-2 text-xs">
              <button
                onClick={() => {
                  window.print()
                  toast.success(`Impression du BL ${activeConsultBl?.blNo}...`)
                  setConsultOptionsModalOpen(false)
                }}
                className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
              >
                <Printer className="w-4 h-4 text-sky-700" />
                <span>Imprimer le Bon de Livraison</span>
              </button>

              <button
                onClick={() => {
                  toast.success(`Facture officielle générée à partir du BL ${activeConsultBl?.blNo} !`)
                  setConsultOptionsModalOpen(false)
                }}
                className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
              >
                <FileText className="w-4 h-4 text-emerald-700" />
                <span>Convertir en Facture Officielle</span>
              </button>

              <button
                onClick={() => {
                  toast.success(`Avoir / Retour créé pour le BL ${activeConsultBl?.blNo} !`)
                  setConsultOptionsModalOpen(false)
                }}
                className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>Créer un Bon de Retour / Avoir</span>
              </button>

              <button
                onClick={() => {
                  const text = encodeURIComponent(
                    `Bonjour ${activeConsultBl?.client},\nVoici votre Bon de Livraison N° ${activeConsultBl?.blNo} d'un montant de ${(activeConsultBl?.totalTtc || 0).toFixed(2)} DH.\nMerci pour votre confiance - SALGES.`
                  )
                  window.open(`https://wa.me/?text=${text}`, '_blank')
                  setConsultOptionsModalOpen(false)
                }}
                className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
              >
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Partager par WhatsApp au Client</span>
              </button>

              <div className="pt-2 flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => setConsultOptionsModalOpen(false)}
                  className="text-xs"
                >
                  Fermer
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

export default function SalesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement du module Ventes...</div>}>
      <SalesContent />
    </Suspense>
  )
}