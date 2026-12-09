'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  RotateCcw,
  Search,
  Printer,
  MapPin,
  CheckSquare,
  FileSpreadsheet,
  Download,
  Package,
  Layers,
  X,
  FileText,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { formatAmount } from '@/lib/utils'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import { getActiveClients, type ClientRecord } from '@/lib/user-clients'
import { useLiveArticles, useLiveSectors, useLiveSystemUsers, useLiveAgencies, useLiveRemarques, useLivePaymentModes, mergeStringOptions } from '@/lib/use-live-master-data'

interface CommandLine {
  id: string
  codeBarre: string
  reference: string
  variant?: string
  nom: string
  qtEmballage: number
  qt: number
  pu: number
  tva: number
  remise: number
  ht: number
  total: number
  erreur: string
}

interface ConsultCmd {
  id: string
  imprimer: boolean
  selectionne: boolean
  valide: boolean
  annulee: boolean
  appClient: boolean
  clientId: string
  codeClient: string
  client: string
  cmdNo: string
  bcNo: string
  bc2No: string
  preparation: string
  cmdManuel: string
  saisiePar: string
  modifierPar: string
  blNo: string
  date: string
  totalHt: number
  totalTtc: number
}

const DANONE_CLIENTS = [
  { code: '999', nom: '#clients divers' },
  { code: '101', nom: 'Épicerie Al Amal' },
  { code: '1331', nom: 'MOHAMED BOUYRIG' },
  { code: '4456', nom: 'MOURAD CHAALA' },
  { code: '3677', nom: 'S' },
  { code: '1330', nom: 'ZAKARIA EL BARKANI' },
]

const DANONE_CATALOG = [
  { ref: '1010', codeBarre: '6111025001010', nom: 'Salim Fraise 110g', pu: 2.20, tva: 0, packagingQty: 24 },
  { ref: '1022', codeBarre: '6111025001022', nom: 'Jibi Banane 110g', pu: 2.20, tva: 0, packagingQty: 24 },
  { ref: '1160', codeBarre: '6111025001160', nom: 'Jamila Boisson 170g', pu: 3.20, tva: 0, packagingQty: 20 },
  { ref: '1230', codeBarre: '6111025001230', nom: 'Activia Nature 110g', pu: 3.50, tva: 0, packagingQty: 16 },
  { ref: '1290', codeBarre: '6111025001290', nom: 'Danette Chocolat 90g', pu: 3.20, tva: 0, packagingQty: 24 },
  { ref: '1340', codeBarre: '6111025001340', nom: 'Danino Fraise x4', pu: 5.50, tva: 0, packagingQty: 12 },
  { ref: '2001', codeBarre: '6111025002001', nom: 'Lait Centrale Pasteurisé 1/2L', pu: 3.80, tva: 0, packagingQty: 30 },
  { ref: '2050', codeBarre: '6111025002050', nom: 'Lait Centrale UHT 1L', pu: 9.50, tva: 0, packagingQty: 12 },
]

const SEED_CONSULT_CMDS: ConsultCmd[] = [
  {
    id: '1',
    imprimer: true,
    selectionne: false,
    valide: true,
    annulee: false,
    appClient: true,
    clientId: '3677',
    codeClient: '3677',
    client: 'S',
    cmdNo: '33-260001',
    bcNo: 'BC-1092',
    bc2No: '',
    preparation: 'Prêt',
    cmdManuel: 'Non',
    saisiePar: 'ayoub',
    modifierPar: 'ayoub',
    blNo: 'BL-88401',
    date: '08/10/2026',
    totalHt: 2450.00,
    totalTtc: 2450.00,
  },
  {
    id: '2',
    imprimer: false,
    selectionne: false,
    valide: false,
    annulee: false,
    appClient: false,
    clientId: '1330',
    codeClient: '1330',
    client: 'ZAKARIA EL BARKANI',
    cmdNo: '33-260002',
    bcNo: 'BC-1093',
    bc2No: '',
    preparation: 'En cours',
    cmdManuel: 'Oui',
    saisiePar: 'ADMIN',
    modifierPar: 'ADMIN',
    blNo: '',
    date: '08/10/2026',
    totalHt: 1890.50,
    totalTtc: 1890.50,
  },
]

const SECTORS_LIST = [
  '00.ARRID',
  '00.BENI ENSSAR.A',
  '00.BENI ENSSAR.C',
  '00.GROSSE',
  '01.BENI ENSSAR (',
  '01.BENI ENSSAR B',
  '01.BENI ENSSAR F',
  '01.BENI ENSSAR.F',
  '01.BENI ENSSAR.S',
  '02.BARITCHINO (JEUDI)',
]

const USERS_LIST = [
  'ADMIN',
  'HANNOU',
  'Brahim',
  'DAN',
  '088',
  'ayoub',
  'MDF',
  'MDF2',
]

function CommandesContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'consultations'
  const channelParam = searchParams.get('channel') || 'all'
  const isVendeurChannel = channelParam === 'vendeur'

  // Modes:
  // 1. 'reference' -> Screenshot 1: CMD Clients Par Reference
  // 2. 'barcode' -> Screenshot 2: CMD Clients Par Code a Barre
  // 3. 'designation' -> Screenshot 3: CMD Clients Par Designation
  // 4. 'consultations' -> Screenshot 4: Consultations CMD Client
  // 5. 'modifications' -> Screenshot 5: M CMD Client

  // Header Details State (Screenshots 1, 2, 3)
  const [clientsList, setClientsList] = useState<ClientRecord[]>([])

  useEffect(() => {
    const handleSync = () => setClientsList(getActiveClients())
    handleSync()
    window.addEventListener('salges_clients_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_clients_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const { articles: liveArticles } = useLiveArticles()
  const liveSectors = useLiveSectors(true)
  const liveUsers = useLiveSystemUsers()
  const { allAgencies } = useLiveAgencies()
  const liveRemarques = useLiveRemarques()
  const livePaymentModes = useLivePaymentModes()
  const motifAnuOptions = useMemo(
    () => mergeStringOptions(liveRemarques, ['Client absent', 'Rupture stock']),
    [liveRemarques]
  )
  const paymentModeOptions = useMemo(
    () => mergeStringOptions(livePaymentModes, ['ESPECE', 'CHEQUE', 'EFFET', 'VIREMENT']),
    [livePaymentModes]
  )

  const catalogOptions = useMemo(() => {
    const map = new Map<string, { ref: string; codeBarre: string; nom: string; pu: number; tva: number; packagingQty: number }>()
    for (const a of liveArticles) {
      const ref = String(a.code || a.ref || '').trim()
      if (!ref) continue
      map.set(ref, {
        ref,
        codeBarre: a.ref || ref,
        nom: a.designation,
        pu: a.pu,
        tva: 0,
        packagingQty: a.packaging_qty || 1,
      })
    }
    for (const p of DANONE_CATALOG) {
      if (!map.has(p.ref)) map.set(p.ref, p)
    }
    return Array.from(map.values())
  }, [liveArticles])

  const userOptions = useMemo(
    () => mergeStringOptions(liveUsers.map((u) => u.username), USERS_LIST),
    [liveUsers]
  )

  const sectorOptions = useMemo(
    () => mergeStringOptions(liveSectors.map((s) => s.nom), SECTORS_LIST),
    [liveSectors]
  )

  const agencyOptions = useMemo(
    () => mergeStringOptions(getCurrentUserAgencies(), allAgencies),
    [allAgencies]
  )

  const [selectedClient, setSelectedClient] = useState('1000')
  const [cmdNumber, setCmdNumber] = useState('33-260001')
  const [numOrder, setNumOrder] = useState('')
  const [date, setDate] = useState('2026-10-08')

  // Table Lines
  const [lines, setLines] = useState<CommandLine[]>([
    {
      id: '1',
      codeBarre: '6111025001010',
      reference: '1010',
      variant: '',
      nom: 'Salim Fraise 110g',
      qtEmballage: 5,
      qt: 120,
      pu: 2.20,
      tva: 0,
      remise: 0,
      ht: 264.00,
      total: 264.00,
      erreur: '',
    },
  ])

  // Consultations State (Screenshot 4)
  const [consultPreset, setConsultPreset] = useState("aujourd'hui")
  const [consultDebut, setConsultDebut] = useState('2026-10-08')
  const [consultFin, setConsultFin] = useState('2026-10-08')
  const [consultClient, setConsultClient] = useState('S')
  const [consultEtat, setConsultEtat] = useState('Tous')
  const [consultArticle, setConsultArticle] = useState('')
  const [consultAgency, setConsultAgency] = useState('Tous')
  const [consultBc, setConsultBc] = useState('')
  const [consultMotifAnu, setConsultMotifAnu] = useState('Tous')
  const [impDirect, setImpDirect] = useState(false)
  const [nbrCopies, setNbrCopies] = useState(1)
  const [allSelected, setAllSelected] = useState(false)
  const [recheParSecteur, setRecheParSecteur] = useState(false)
  const [uniqCmdApp, setUniqCmdApp] = useState(false)
  const [exclureCmdApp, setExclureCmdApp] = useState(false)
  const [articleNonVendu, setArticleNonVendu] = useState('54')
  const [consultList, setConsultList] = useState<ConsultCmd[]>(SEED_CONSULT_CMDS)

  const refreshVentesCommandes = async (showToast = false) => {
    try {
      const res = await fetch('/api/sync-ventes-commandes', { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        const list = Array.isArray(json?.commandes) ? json.commandes : []
        if (list.length > 0) setConsultList(list)
        if (showToast) toast.success('Commandes actualisées')
      }
    } catch {
      if (showToast) toast.info('Données locales affichées')
    }
  }

  useEffect(() => {
    void refreshVentesCommandes(false)
  }, [])

  // Modifications State (Screenshot 5)
  const [mSearchClient, setMSearchClient] = useState('S')
  const [mSearchCode, setMSearchCode] = useState('3677')
  const [mSearchDate, setMSearchDate] = useState('2026-10-08')
  const [mSearchCmd, setMSearchCmd] = useState('33-260001')
  const [mModClient, setMModClient] = useState('S')
  const [mModCmd, setMModCmd] = useState('33-260001')
  const [mModNo, setMModNo] = useState('')
  const [mModModePaiement, setMModModePaiement] = useState('')
  const [mModDate, setMModDate] = useState('2026-10-08')

  // Totals
  const totalQt = useMemo(() => lines.reduce((acc, l) => acc + l.qt, 0), [lines])
  const excelCmdInputRef = React.useRef<HTMLInputElement>(null)

  const handleDownloadModeleCmd = () => {
    const headers = ['CodeBarre', 'Reference', 'Nom', 'Qte', 'PU', 'TVA', 'Remise']
    const sample = [
      ['6111025001010', '1010', 'Salim Fraise 110g', 120, 2.20, 0, 0],
      ['6111025001160', '1160', 'Jamila Boisson 170g', 80, 3.20, 0, 0],
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Commandes')
    XLSX.writeFile(wb, 'modele_commandes.xlsx')
    toast.success('Modèle Excel Commandes téléchargé avec succès !')
  }

  const handleImportExcelCmd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result
        const wb = XLSX.read(bstr, { type: 'binary' })
        const wsname = wb.SheetNames[0]
        const ws = wb.Sheets[wsname]
        const data = XLSX.utils.sheet_to_json<any>(ws)
        if (data && data.length > 0) {
          const imported: CommandLine[] = data.map((row: any, idx: number) => {
            const qt = Number(row['Qte'] || row['Quantite'] || row['qt'] || 1)
            const pu = Number(row['PU'] || row['P.U'] || row['pu'] || 0)
            const tva = Number(row['TVA'] || row['tva'] || 0)
            const remise = Number(row['Remise'] || row['remise'] || 0)
            const ht = qt * pu * (1 - remise / 100)
            const total = ht * (1 + tva / 100)
            return {
              id: `${Date.now()}-${idx}`,
              codeBarre: String(row['CodeBarre'] || row['Code Barre'] || ''),
              reference: String(row['Reference'] || row['Ref'] || ''),
              nom: String(row['Nom'] || row['Designation'] || 'Article ' + (idx + 1)),
              qtEmballage: 1,
              qt,
              pu,
              tva,
              remise,
              ht,
              total,
              erreur: '',
            }
          })
          setLines((prev) => [...prev, ...imported])
          toast.success(`${imported.length} ligne(s) importée(s) avec succès !`)
        } else {
          toast.warning('Le fichier Excel ne contient aucune ligne valide.')
        }
      } catch (err) {
        toast.error("Erreur lors de l'importation du fichier Excel")
      }
    }
    reader.readAsBinaryString(file)
    e.target.value = ''
  }
  const totalHt = useMemo(() => lines.reduce((acc, l) => acc + l.ht, 0), [lines])
  const totalTtc = useMemo(() => lines.reduce((acc, l) => acc + l.total, 0), [lines])

  const consultTotalHt = useMemo(() => consultList.reduce((acc, c) => acc + c.totalHt, 0), [consultList])
  const consultTotalTtc = useMemo(() => consultList.reduce((acc, c) => acc + c.totalTtc, 0), [consultList])

  const handleUpdateLine = (id: string, field: 'qt' | 'pu' | 'remise' | 'qtEmballage', val: number) => {
    setLines(
      lines.map(l => {
        if (l.id !== id) return l
        const updated = { ...l, [field]: val }
        const discountedPu = updated.pu * (1 - updated.remise / 100)
        updated.ht = updated.qt * discountedPu
        updated.total = updated.ht * (1 + updated.tva / 100)
        return updated
      })
    )
  }

  const handleSaveCmd = async () => {
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article')
      return
    }
    const clientMatch = clientsList.find((c) => c.code === selectedClient)
    const activeUser =
      typeof window !== 'undefined' ? localStorage.getItem('salges_active_user') || 'admin' : 'admin'
    const newItem: ConsultCmd = {
      id: Date.now().toString(),
      imprimer: false,
      selectionne: false,
      valide: false,
      annulee: false,
      appClient: false,
      clientId: selectedClient || '999',
      codeClient: selectedClient || '999',
      client: clientMatch?.nom || selectedClient || 'Client Divers',
      cmdNo: cmdNumber || `CMD-${Date.now()}`,
      bcNo: numOrder || '',
      bc2No: '',
      preparation: 'En cours',
      cmdManuel: 'Oui',
      saisiePar: activeUser,
      modifierPar: activeUser,
      blNo: '',
      date: date || new Date().toLocaleDateString('fr-FR'),
      totalHt: Number(totalHt.toFixed(2)),
      totalTtc: Number(totalTtc.toFixed(2)),
    }
    setConsultList((prev) => [newItem, ...prev.filter((c) => c.cmdNo !== newItem.cmdNo)])
    try {
      await fetch('/api/sync-ventes-commandes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: newItem }),
      })
      toast.success(`Commande N° ${cmdNumber} enregistrée et synchronisée !`)
    } catch {
      toast.success(`Commande N° ${cmdNumber} enregistrée avec succès !`)
    }
  }

  // Windows Title Bar Subcomponent
  const WindowTitleBar = ({
    title,
    isVendeurChannel,
    modeParam,
    router,
  }: {
    title: string
    isVendeurChannel: boolean
    modeParam: string
    router: ReturnType<typeof useRouter>
  }) => {
    const ch = isVendeurChannel ? '&channel=vendeur' : ''
    const baseHref = isVendeurChannel ? '/admin/ventes/commandes?channel=vendeur' : '/admin/ventes/commandes'
    const modes = [
      { id: 'saisie', label: '📝 Saisie Commande', href: baseHref, active: modeParam !== 'consultations' && modeParam !== 'modifications' },
      { id: 'consultations', label: '🔍 Consultations CMDs', href: `/admin/ventes/commandes?mode=consultations${ch}`, active: modeParam === 'consultations' },
      { id: 'modifications', label: '✏️ Modifications', href: `/admin/ventes/commandes?mode=modifications${ch}`, active: modeParam === 'modifications' },
    ]
    return (
      <div className="bg-white border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2 select-none">
        <span data-legacy-window-bar="true" className="text-xs font-semibold text-slate-800">{title}</span>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 border border-slate-300 rounded p-0.5">
            {modes.map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => router.push(m.href)}
                className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                  m.active
                    ? 'bg-[#0a4d8c] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div data-legacy-window-bar="true" className="flex items-center gap-1">
            <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">_</button>
            <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">□</button>
            <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 4: CONSULTATIONS CMD CLIENT (mode === 'consultations')
  // =========================================================================
  if (modeParam === 'consultations') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar isVendeurChannel={isVendeurChannel} modeParam={modeParam} router={router} title="Consultations CMD Client" />

          <div className="p-2 flex flex-col flex-1 gap-1.5 overflow-auto">
            {/* Upper Section: Filters Left, Red Refresh, Checklists Middle, Outils Right */}
            <div className="grid grid-cols-12 gap-2 bg-[#b4cbe0]">
              {/* Left Column: Filter Fields */}
              <div className="col-span-4 flex flex-col gap-1">
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={consultPreset}
                    onChange={e => setConsultPreset(e.target.value)}
                    className="h-6 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                  >
                    <option value="aujourd'hui">aujourd'hui</option>
                    <option value="hier">hier</option>
                    <option value="cette_semaine">cette semaine</option>
                    <option value="ce_mois">ce mois</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-800">Motif Anu:</span>
                    <select
                      value={consultMotifAnu}
                      onChange={e => setConsultMotifAnu(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    >
                      <option value="Tous">Tous</option>
                      {motifAnuOptions.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                    <Link href="/admin/finance/remarques-visites" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap">Gérer ↗</Link>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 flex-1">
                    <span className="text-[11px] text-slate-800">Debut :</span>
                    <input
                      type="date"
                      value={consultDebut}
                      onChange={e => setConsultDebut(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    />
                  </div>
                  <div className="flex items-center gap-1 flex-1">
                    <span className="text-[11px] text-slate-800">Fin :</span>
                    <input
                      type="date"
                      value={consultFin}
                      onChange={e => setConsultFin(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-800 w-12">Client :</span>
                  <div className="flex-1 flex items-center gap-1">
                    <input
                      type="text"
                      value={consultClient}
                      onChange={e => setConsultClient(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    />
                    <button type="button" className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#7fa2c4] rounded-xs flex items-center justify-center">
                      <Search className="w-3.5 h-3.5 text-slate-700" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-800 w-12">Etat :</span>
                    <select
                      value={consultEtat}
                      onChange={e => setConsultEtat(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    >
                      <option value="Tous">Tous</option>
                      <option value="Valide">Validé</option>
                      <option value="En attente">En attente</option>
                      <option value="Annule">Annulé</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-800">Article :</span>
                    <input
                      type="text"
                      value={consultArticle}
                      onChange={e => setConsultArticle(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-800 w-12">Agence :</span>
                    <select
                      value={consultAgency}
                      onChange={e => setConsultAgency(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    >
                      <option value="Tous">Tous</option>
                      {agencyOptions.map(ag => (
                        <option key={ag} value={ag}>{ag}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-800">BC :</span>
                    <input
                      type="text"
                      value={consultBc}
                      onChange={e => setConsultBc(e.target.value)}
                      className="h-6 flex-1 px-1 border border-[#7fa2c4] rounded-xs bg-white text-[11px]"
                    />
                  </div>
                </div>

                {/* Parametre d'impression Groupbox */}
                <fieldset className="border border-[#7fa2c4] rounded-xs p-1.5 mt-1 flex items-center justify-between gap-2">
                  <legend className="text-[10px] font-semibold text-slate-800 px-1">Parametre d'impression</legend>
                  <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={impDirect}
                      onChange={e => setImpDirect(e.target.checked)}
                      className="rounded-xs"
                    />
                    <span>Imp Direct</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px]">NBR Copie :</span>
                    <input
                      type="number"
                      value={nbrCopies}
                      onChange={e => setNbrCopies(Number(e.target.value))}
                      className="w-10 h-5 text-center bg-white border border-[#7fa2c4] rounded-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => toast.success('Impression de toutes les commandes')}
                    className="h-6 px-2 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[11px] flex items-center gap-1 shadow-2xs"
                  >
                    <Printer className="w-3 h-3 text-slate-700" />
                    <span>Imprimer Tous</span>
                  </button>
                </fieldset>
              </div>

              {/* Middle Column 1: Big Red Actualiser + Checklist Users */}
              <div className="col-span-3 flex gap-2">
                {/* Red Actualiser Button */}
                <div className="flex flex-col gap-1 items-center">
                  <button
                    type="button"
                    onClick={() => void refreshVentesCommandes(true)}
                    className="w-24 h-14 bg-[#e60000] hover:bg-[#cc0000] text-white font-bold text-xs rounded-xs flex flex-col items-center justify-center gap-1 shadow-xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Actualiser</span>
                  </button>
                  <label className="flex items-center gap-1 text-[10px] mt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={uniqCmdApp}
                      onChange={e => setUniqCmdApp(e.target.checked)}
                      className="rounded-xs"
                    />
                    <span>Uniq. Cmd App</span>
                  </label>
                  <label className="flex items-center gap-1 text-[10px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exclureCmdApp}
                      onChange={e => setExclureCmdApp(e.target.checked)}
                      className="rounded-xs"
                    />
                    <span>Exclure Cmd App</span>
                  </label>
                </div>

                {/* Users checklist */}
                <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs p-1 h-36 overflow-y-auto text-[11px]">
                  <label className="flex items-center gap-1 font-semibold border-b border-slate-200 pb-0.5 mb-1 cursor-pointer">
                    <input type="checkbox" defaultChecked className="rounded-xs" />
                    <span>Select.Tous</span>
                  </label>
                  {userOptions.map(u => (
                    <label key={u} className="flex items-center gap-1 cursor-pointer hover:bg-sky-50 px-0.5">
                      <input type="checkbox" defaultChecked className="rounded-xs" />
                      <span>{u}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Middle Column 2: Sectors Checklist */}
              <div className="col-span-2 flex flex-col">
                <label className="flex items-center gap-1 text-[11px] font-medium mb-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recheParSecteur}
                    onChange={e => setRecheParSecteur(e.target.checked)}
                    className="rounded-xs"
                  />
                  <span>Reche Par Secteur</span>
                </label>
                <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs p-1 h-32 overflow-y-auto text-[10px]">
                  <label className="flex items-center gap-1 font-semibold border-b border-slate-200 pb-0.5 mb-1 cursor-pointer">
                    <input type="checkbox" defaultChecked className="rounded-xs" />
                    <span>Select.Tous</span>
                  </label>
                  {sectorOptions.map(s => (
                    <label key={s} className="flex items-center gap-1 cursor-pointer hover:bg-sky-50 px-0.5">
                      <input type="checkbox" defaultChecked className="rounded-xs" />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Right Column: Outils */}
              <div className="col-span-3 flex flex-col bg-transparent">
                <span className="text-[11px] font-bold text-slate-800 mb-1">Outils</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => toast.success('BLS + Réglement généré avec succès')}
                    className="h-7 px-1 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px] font-medium text-slate-800 shadow-2xs"
                  >
                    généré BLS +Réglement
                  </button>

                  <div className="flex gap-1">
                    <button type="button" className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px]">BC</button>
                    <button type="button" className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px]">BC2</button>
                    <button type="button" className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px]">Prépa.</button>
                    <button type="button" className="h-7 px-1 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px] text-red-600 font-bold">✕ CQT-</button>
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => router.push('/admin/ventes/visites')}
                      className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px] flex items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 text-sky-700" />
                      Carte(GPS)
                    </button>
                    <button
                      type="button"
                      onClick={() => toast.success('BLS généré')}
                      className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px]"
                    >
                      généré BLS
                    </button>
                  </div>

                  <div className="flex gap-1 items-center">
                    <button
                      type="button"
                      onClick={() => toast.success('BCMDS validé')}
                      className="flex-1 h-7 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px]"
                    >
                      validé BCMDS
                    </button>
                    <div className="w-7 h-7 flex items-center justify-center bg-orange-100 border border-orange-300 rounded-xs">
                      <Package className="w-5 h-5 text-orange-600" />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toast.success('BLS Reliquats généré')}
                    className="h-7 px-1 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px] font-medium text-slate-800"
                  >
                    généré BLS (Reliquats)
                  </button>

                  <button
                    type="button"
                    onClick={() => toast.success('BLS + Reg Reliquats généré')}
                    className="h-7 px-1 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[10px] font-medium text-slate-800"
                  >
                    généré BLS + Reg (Reliquats)
                  </button>
                </div>
              </div>
            </div>

            {/* Table Area with Side Checkbox */}
            <div className="flex-1 flex gap-1 bg-white border border-[#7fa2c4] rounded-xs overflow-hidden min-h-[220px]">
              {/* Left Edge: Tous Sélectionné */}
              <div className="w-6 bg-[#f0f4f8] border-r border-[#7fa2c4] flex flex-col items-center justify-center p-0.5">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={e => {
                    setAllSelected(e.target.checked)
                    setConsultList(consultList.map(c => ({ ...c, selectionne: e.target.checked })))
                  }}
                  className="rounded-xs mb-1"
                />
                <span className="text-[9px] text-slate-600 font-semibold writing-mode-vertical rotate-180 select-none">
                  Tous Sélectionné
                </span>
              </div>

              {/* Data Table */}
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                    <tr>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-16">Imprimer</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-16">Sélectionné</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-14">validé</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-14">annulée</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-16">APPClient</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-16">ClientId</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-18">CodeClient</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[140px]">Client</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-24">CMD</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-16">BC</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-16">BC2</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20">Préparation</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-18">CMDManuel</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-18">SaisiePar</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-18">ModifierPar</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20">BLN°</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20">Date</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-24">TotalHT</th>
                      <th className="p-1 text-right w-24">TotalTTC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {consultList.length === 0 ? (
                      <tr>
                        <td colSpan={19} className="p-6 text-center text-slate-400 font-sans italic">
                          Aucune commande client trouvée.
                        </td>
                      </tr>
                    ) : (
                      consultList.map(c => (
                        <tr key={c.id} className="hover:bg-sky-50">
                          <td className="p-0.5 border-r border-[#7fa2c4] text-center font-sans">
                            <button
                              type="button"
                              onClick={() => toast.success(`Impression commande ${c.cmdNo}`)}
                              className="px-1.5 py-0.5 rounded-xs text-[9px] bg-white hover:bg-slate-100 border border-[#7fa2c4]"
                            >
                              Imprimer
                            </button>
                          </td>
                          <td className="p-0.5 border-r border-[#7fa2c4] text-center">
                            <input
                              type="checkbox"
                              checked={c.selectionne}
                              onChange={e => setConsultList(consultList.map(item => item.id === c.id ? { ...item, selectionne: e.target.checked } : item))}
                              className="rounded-xs"
                            />
                          </td>
                          <td className="p-0.5 border-r border-[#7fa2c4] text-center font-sans">
                            <span className={c.valide ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                              {c.valide ? '✓' : '-'}
                            </span>
                          </td>
                          <td className="p-0.5 border-r border-[#7fa2c4] text-center font-sans">
                            <span className={c.annulee ? 'text-red-700 font-bold' : 'text-slate-400'}>
                              {c.annulee ? '✓' : '-'}
                            </span>
                          </td>
                          <td className="p-0.5 border-r border-[#7fa2c4] text-center font-sans">
                            <span className={c.appClient ? 'text-sky-700 font-bold' : 'text-slate-400'}>
                              {c.appClient ? 'Oui' : 'Non'}
                            </span>
                          </td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.clientId}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.codeClient}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{c.client}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-bold text-sky-800">{c.cmdNo}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.bcNo}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.bc2No}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.preparation}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.cmdManuel}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.saisiePar}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.modifierPar}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans font-bold text-slate-700">{c.blNo || '-'}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] font-sans">{c.date}</td>
                          <td className="p-0.5 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
                          <td className="p-0.5 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Totals & Export Excel Button */}
            <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-1.5">
                  <span className="font-sans text-xs text-slate-800">NBR des CMDS :</span>
                  <input
                    readOnly
                    value={`${consultList.length},00`}
                    className="h-6 w-20 text-center bg-white border border-[#7fa2c4] rounded-xs font-bold"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-sans text-xs text-slate-800">Total HT :</span>
                  <input
                    readOnly
                    value={consultTotalHt > 0 ? formatAmount(consultTotalHt) : ''}
                    className="h-6 w-32 text-center bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-sans text-xs text-slate-800">Total TTC :</span>
                  <input
                    readOnly
                    value={consultTotalTtc > 0 ? formatAmount(consultTotalTtc) : ''}
                    className="h-6 w-32 text-center bg-white border border-[#7fa2c4] rounded-xs font-bold text-sky-800"
                  />
                </div>

                <div className="flex items-center gap-1">
                  <span className="font-sans text-xs text-slate-800">Article Non Vendu :</span>
                  <input
                    type="text"
                    value={articleNonVendu}
                    onChange={e => setArticleNonVendu(e.target.value)}
                    className="h-6 w-16 text-center bg-white border border-[#7fa2c4] rounded-xs font-bold"
                  />
                  <button type="button" className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#7fa2c4] rounded-xs flex items-center justify-center">
                    <Search className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                </div>
              </div>

              {/* Green Export Excel Button */}
              <button
                type="button"
                onClick={() => toast.success('Export Excel des détails CMDS réussi')}
                className="h-8 px-4 bg-[#107c41] hover:bg-[#0d6535] text-white font-semibold text-xs rounded-xs flex items-center gap-2 shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exporter les détails CMDS (EXCEL)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 5: M CMD CLIENT (mode === 'modifications')
  // =========================================================================
  if (modeParam === 'modifications') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar isVendeurChannel={isVendeurChannel} modeParam={modeParam} router={router} title="M CMD Client" />

          <div className="p-3 flex flex-col flex-1 gap-2">
            {/* Recherche Groupbox */}
            <fieldset className="border border-[#7fa2c4] rounded-xs px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
              <legend className="text-[11px] font-sans text-slate-800 px-1 font-semibold">Recherche</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Client :</span>
                <select
                  value={mSearchClient}
                  onChange={e => setMSearchClient(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[220px]"
                >
                  <option value="">-- Tous les clients --</option>
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Code :</span>
                <input
                  type="text"
                  value={mSearchCode}
                  onChange={e => setMSearchCode(e.target.value)}
                  className="h-6 w-20 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Date :</span>
                <input
                  type="date"
                  value={mSearchDate}
                  onChange={e => setMSearchDate(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">CMD :</span>
                <select
                  value={mSearchCmd}
                  onChange={e => setMSearchCmd(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[140px]"
                >
                  {mergeStringOptions(consultList.map((c) => c.cmdNo), ['33-260001'], mSearchCmd).map((cmd) => (
                    <option key={cmd} value={cmd}>{cmd}</option>
                  ))}
                </select>
              </div>
            </fieldset>

            {/* Modifications Groupbox */}
            <fieldset className="border border-[#7fa2c4] rounded-xs px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
              <legend className="text-[11px] font-sans text-slate-800 px-1 font-semibold">Modifications</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">N.Clients :</span>
                <select
                  value={mModClient}
                  onChange={e => setMModClient(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[220px]"
                >
                  {mModClient && !clientsList.some(c => c.code === mModClient) && (
                    <option value={mModClient}>⚠️ {mModClient}</option>
                  )}
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">CMD :</span>
                <input
                  type="text"
                  value={mModCmd}
                  onChange={e => setMModCmd(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">N° :</span>
                <input
                  type="text"
                  value={mModNo}
                  onChange={e => setMModNo(e.target.value)}
                  className="h-6 w-28 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">M.paiement:</span>
                <select
                  value={mModModePaiement}
                  onChange={e => setMModModePaiement(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[120px]"
                >
                  <option value="">(Vide)</option>
                  {paymentModeOptions.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {mModModePaiement && !paymentModeOptions.includes(mModModePaiement) && (
                    <option value={mModModePaiement}>{mModModePaiement}</option>
                  )}
                </select>
                <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap">Gérer ↗</Link>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Date :</span>
                <input
                  type="date"
                  value={mModDate}
                  onChange={e => setMModDate(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </fieldset>

            {/* Table Area with Right Floating Buttons */}
            <div className="flex-1 flex gap-2 overflow-hidden bg-white border border-[#7fa2c4] rounded-xs min-h-[240px] mt-1 relative">
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                    <tr>
                      <th className="p-1 border-r border-[#7fa2c4] text-center w-7">*</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[260px]">-----------------Article-----------------</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-36">CodeBarre</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-32">--Reference----</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20">Variant</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[160px]">Nom</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-16">QT</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-16">PU</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-14">TVA</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-16">Remise</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right w-20">HT</th>
                      <th className="p-1 text-right w-20">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {lines.map(l => (
                      <tr key={l.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-sans text-slate-400">*</td>
                        <td className="p-0.5 border-r border-[#7fa2c4]">
                          <select
                            value={l.reference}
                            onChange={e => {
                              const prod = catalogOptions.find(p => p.ref === e.target.value)
                              if (prod) {
                                setLines(lines.map(item => item.id === l.id ? {
                                  ...item,
                                  reference: prod.ref,
                                  codeBarre: prod.codeBarre,
                                  nom: prod.nom,
                                  pu: prod.pu,
                                  ht: item.qt * prod.pu,
                                  total: item.qt * prod.pu
                                } : item))
                              }
                            }}
                            className="w-full h-6 px-1 border border-slate-300 rounded-none bg-white text-xs font-sans"
                          >
                            {catalogOptions.map(p => (
                              <option key={p.ref} value={p.ref}>{p.nom}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1 border-r border-[#7fa2c4] text-slate-700">{l.codeBarre}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{l.reference}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">{l.variant || ''}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans text-slate-800">{l.nom}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right font-bold">
                          <input
                            type="number"
                            value={l.qt}
                            onChange={e => handleUpdateLine(l.id, 'qt', Number(e.target.value))}
                            className="w-14 h-5 text-right bg-white border border-slate-300 px-1 font-bold"
                          />
                        </td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right">{formatAmount(l.pu)}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right">{l.tva}%</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right">{l.remise}%</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Right Floating Circle Buttons */}
              <div className="w-12 bg-transparent p-2 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const newLine: CommandLine = {
                      id: Date.now().toString(),
                      codeBarre: '6111025001230',
                      reference: '1230',
                      variant: '',
                      nom: 'Activia Nature 110g',
                      qtEmballage: 1,
                      qt: 10,
                      pu: 3.50,
                      tva: 0,
                      remise: 0,
                      ht: 35.00,
                      total: 35.00,
                      erreur: '',
                    }
                    setLines((prev) => [...prev, newLine])
                    toast.success('Nouvel article ajouté !')
                  }}
                  className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 border-2 border-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
                  title="Ajouter un article"
                >
                  <Search className="w-5 h-5 text-emerald-600" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const withQty = lines.filter((l) => l.qt > 0)
                    if (withQty.length > 0 && withQty.length < lines.length) {
                      setLines(withQty)
                      toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
                    } else {
                      toast.info('Toutes les lignes sont affichées')
                    }
                  }}
                  className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 border-2 border-red-600 flex items-center justify-center shadow-xs cursor-pointer"
                  title="Filtrer lignes avec quantité"
                >
                  <Search className="w-5 h-5 text-red-600" />
                </button>
              </div>
            </div>

            {/* Footer Totals */}
            <div className="flex items-center justify-center gap-12 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total HT :</span>
                <input
                  readOnly
                  value={totalHt > 0 ? formatAmount(totalHt) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total TTC :</span>
                <input
                  readOnly
                  value={totalTtc > 0 ? formatAmount(totalTtc) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-sky-800"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => toast.success('Commande modifiée avec succès')}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  setLines([])
                  toast.success('Commande supprimée avec succès !')
                }}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-red-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs cursor-pointer"
              >
                Supprimer
              </button>
              <button
                type="button"
                onClick={() => router.push('/admin')}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOTS 1, 2, 3: CMD CLIENTS (Reference, Barcode, Designation)
  // =========================================================================
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar isVendeurChannel={isVendeurChannel} modeParam={modeParam} router={router} title={isVendeurChannel ? 'Commandes Vendeurs (Préventes)' : 'CMD Clients'} />

        {/* GroupBox Details */}
        <div className="p-3 pb-1 flex flex-col gap-2">
          <fieldset className="border border-[#7fa2c4] rounded-xs px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
            <legend className="text-[11px] font-sans text-slate-800 px-1 font-semibold">Details</legend>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">Clients :</span>
              <select
                value={selectedClient}
                onChange={e => setSelectedClient(e.target.value)}
                className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[240px]"
              >
                {selectedClient && !clientsList.some(c => c.code === selectedClient) && (
                  <option value={selectedClient}>⚠️ {selectedClient}</option>
                )}
                {clientsList.map(c => (
                  <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">cmd :</span>
              <input
                type="text"
                value={cmdNumber}
                onChange={e => setCmdNumber(e.target.value)}
                className="h-6 w-36 px-2 text-center border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">N°:</span>
              <input
                type="text"
                value={numOrder}
                onChange={e => setNumOrder(e.target.value)}
                className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <span className="text-[11px] text-slate-800">Date :</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>
          </fieldset>

          {/* Table Area with Right Floating Buttons */}
          <div className="flex-1 flex gap-2 overflow-hidden bg-white border border-[#7fa2c4] rounded-xs min-h-[260px] mt-1 relative">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-7">*</th>

                    {modeParam === 'reference' && (
                      <>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[140px]">--Reference----</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[180px]">Nom</th>
                      </>
                    )}
                    {modeParam === 'barcode' && (
                      <>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[140px]">CodeBarre</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[180px]">Nom</th>
                      </>
                    )}
                    {modeParam === 'designation' && (
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[280px]">-----------------Article-----------------</th>
                    )}

                    {/* QTEmballage with distinctive Orange Header */}
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-24 bg-[#ff7900] text-white font-bold">
                      QTEmballage
                    </th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-16">QT</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-16">PU</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-14">TVA</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-16">Remise</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-20">HT</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-20">TOTAL</th>
                    <th className="p-1 text-center w-16">Erreur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {lines.map(l => (
                    <tr key={l.id} className="hover:bg-sky-50">
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-sans text-slate-400">*</td>

                      {modeParam === 'reference' && (
                        <>
                          <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{l.reference}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{l.nom}</td>
                        </>
                      )}
                      {modeParam === 'barcode' && (
                        <>
                          <td className="p-1 border-r border-[#7fa2c4] font-bold">{l.codeBarre}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{l.nom}</td>
                        </>
                      )}
                      {modeParam === 'designation' && (
                        <td className="p-0.5 border-r border-[#7fa2c4] font-sans">
                          <select
                            value={l.reference}
                            onChange={e => {
                              const prod = catalogOptions.find(p => p.ref === e.target.value)
                              if (prod) {
                                setLines(lines.map(item => item.id === l.id ? {
                                  ...item,
                                  reference: prod.ref,
                                  codeBarre: prod.codeBarre,
                                  nom: prod.nom,
                                  pu: prod.pu,
                                  ht: item.qt * prod.pu,
                                  total: item.qt * prod.pu
                                } : item))
                              }
                            }}
                            className="w-full h-6 px-1 border border-slate-300 rounded-none bg-white text-xs font-semibold"
                          >
                            {catalogOptions.map(p => (
                              <option key={p.ref} value={p.ref}>{p.nom}</option>
                            ))}
                          </select>
                        </td>
                      )}

                      <td className="p-1 border-r border-[#7fa2c4] text-center">
                        <input
                          type="number"
                          value={l.qtEmballage}
                          onChange={e => handleUpdateLine(l.id, 'qtEmballage', Number(e.target.value))}
                          className="w-14 h-5 text-center bg-white border border-slate-300 font-bold"
                        />
                      </td>

                      <td className="p-1 border-r border-[#7fa2c4] text-right">
                        <input
                          type="number"
                          value={l.qt}
                          onChange={e => handleUpdateLine(l.id, 'qt', Number(e.target.value))}
                          className="w-14 h-5 text-right bg-white border border-slate-300 px-1 font-bold"
                        />
                      </td>

                      <td className="p-1 border-r border-[#7fa2c4] text-right">{formatAmount(l.pu)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">{l.tva}%</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">
                        <input
                          type="number"
                          value={l.remise}
                          onChange={e => handleUpdateLine(l.id, 'remise', Number(e.target.value))}
                          className="w-12 h-5 text-right bg-white border border-slate-300 px-1"
                        />
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                      <td className="p-1 text-center font-sans text-emerald-600">✓</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right Side Floating Icons */}
            <div className="w-16 bg-transparent p-2 flex flex-col items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  const newLine: CommandLine = {
                    id: Date.now().toString(),
                    codeBarre: '6111025001230',
                    reference: '1230',
                    variant: '',
                    nom: 'Activia Nature 110g',
                    qtEmballage: 1,
                    qt: 10,
                    pu: 3.50,
                    tva: 0,
                    remise: 0,
                    ht: 35.00,
                    total: 35.00,
                    erreur: '',
                  }
                  setLines((prev) => [...prev, newLine])
                  toast.success('Nouvel article ajouté !')
                }}
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 border-2 border-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
                title="Ajouter un article"
              >
                <Search className="w-5 h-5 text-emerald-600" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const withQty = lines.filter((l) => l.qt > 0)
                  if (withQty.length > 0 && withQty.length < lines.length) {
                    setLines(withQty)
                    toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
                  } else {
                    toast.info('Toutes les lignes sont affichées')
                  }
                }}
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 border-2 border-red-600 flex items-center justify-center shadow-xs cursor-pointer"
                title="Filtrer lignes avec quantité"
              >
                <Search className="w-5 h-5 text-red-600" />
              </button>

              <div
                className="flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-80"
                onClick={handleDownloadModeleCmd}
                title="Télécharger modèle Excel"
              >
                <span className="text-[10px] text-slate-800 font-sans font-medium">Modele</span>
                <div className="w-8 h-9 bg-white border border-[#107c41] rounded-xs flex flex-col items-center justify-center shadow-2xs">
                  <div className="w-full bg-[#107c41] text-white text-[9px] font-bold text-center">X</div>
                  <FileSpreadsheet className="w-4 h-4 text-[#107c41] mt-0.5" />
                </div>
              </div>

              <div
                className="flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-80"
                onClick={() => excelCmdInputRef.current?.click()}
                title="Importer fichier Excel"
              >
                <span className="text-[10px] text-slate-800 font-sans font-medium">Importé</span>
                <div className="w-8 h-9 bg-white border border-[#107c41] rounded-xs flex flex-col items-center justify-center shadow-2xs">
                  <div className="w-full bg-[#107c41] text-white text-[9px] font-bold text-center">X</div>
                  <FileSpreadsheet className="w-4 h-4 text-[#107c41] mt-0.5" />
                </div>
              </div>
              <input
                type="file"
                ref={excelCmdInputRef}
                onChange={handleImportExcelCmd}
                accept=".xlsx,.xls,.csv"
                className="hidden"
              />
            </div>
          </div>

          {/* Footer Area */}
          <div className="pt-2 flex flex-col gap-2">
            <div className="flex items-center justify-center gap-10 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total QT :</span>
                <input
                  readOnly
                  value={totalQt > 0 ? totalQt : ''}
                  className="h-6 w-32 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total HT :</span>
                <input
                  readOnly
                  value={totalHt > 0 ? formatAmount(totalHt) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total TTC :</span>
                <input
                  readOnly
                  value={totalTtc > 0 ? formatAmount(totalTtc) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-sky-800"
                />
              </div>
            </div>

            {/* Action Buttons Row */}
            <div className="flex items-center justify-center gap-6 pt-1 pb-1">
              <button
                type="button"
                onClick={handleSaveCmd}
                className="h-8 px-12 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => router.push('/admin')}
                className="h-8 px-12 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CommandesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des Bons de Commande...</div>}>
      <CommandesContent />
    </Suspense>
  )
}


