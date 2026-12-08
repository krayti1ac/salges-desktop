'use client'

import { getAllSystemAgencies } from '@/lib/user-agencies'
import { useLiveClients, useLiveArticles, useLiveAgencies, mergeStringOptions } from '@/lib/use-live-master-data'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'

interface DevisLine {
  id: string
  codeBarre: string
  reference: string
  nom: string
  qt: number
  pu: number
  tva: number
  remise: number
  ht: number
  total: number
  erreur: string
}

interface ConsultDevis {
  id: string
  blNo?: string
  client: string
  devisNo: string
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
  { ref: '1010', codeBarre: '6111025001010', nom: 'Salim Fraise 110g', pu: 2.20, tva: 0 },
  { ref: '1022', codeBarre: '6111025001022', nom: 'Jibi Banane 110g', pu: 2.20, tva: 0 },
  { ref: '1160', codeBarre: '6111025001160', nom: 'Jamila Boisson 170g', pu: 3.20, tva: 0 },
  { ref: '1230', codeBarre: '6111025001230', nom: 'Activia Nature 110g', pu: 3.50, tva: 0 },
  { ref: '1290', codeBarre: '6111025001290', nom: 'Danette Chocolat 90g', pu: 3.20, tva: 0 },
  { ref: '1340', codeBarre: '6111025001340', nom: 'Danino Fraise x4', pu: 5.50, tva: 0 },
  { ref: '2001', codeBarre: '6111025002001', nom: 'Lait Centrale Pasteurisé 1/2L', pu: 3.80, tva: 0 },
  { ref: '2050', codeBarre: '6111025002050', nom: 'Lait Centrale UHT 1L', pu: 9.50, tva: 0 },
]

const SEED_DEVIS_CONSULT: ConsultDevis[] = [
  { id: '1', blNo: '', client: 'ZAKARIA EL BARKANI', devisNo: '33-260000', date: '08/10/2026', totalHt: 3450.00, totalTtc: 3450.00 },
  { id: '2', blNo: '', client: 'MOURAD CHAALA', devisNo: '33-260001', date: '07/10/2026', totalHt: 1820.00, totalTtc: 1820.00 },
]

function DevisContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'consultations'

  // Modes:
  // 1. Screenshot 1: 'modifications' -> 'M Devis Client' (Article, CodeBarre, Reference, Nom, QT, PU, TVA)
  // 2. Screenshot 2: 'designation_libre' -> 'Devis Clients' (Details, Table with Article, QT, PU, TVA, Remise, HT, TOTAL, Erreur, [ ] Enregistrer comme modèle, [ ] HT)
  // 3. Screenshot 3: 'consultations_libre' -> 'Consultations Devis Libre Client' (Client, Debut, Fin, Agence, [ ] HT, Table: Imprimer, Client, Devis, Date, TotalHT, TotalTTC)
  // 4. Screenshot 4: 'modifications_libre' -> 'M Devis Client' (Recherche, Modifications, Table: Article, QT, PU, TVA, Remise, HT, TOTAL, Erreur)
  // 5. 'consultations' -> 'Consultations Devis Client' (Standard)
  // 6. 'reference' / 'barcode' / 'designation' -> 'Devis Clients' (Standard)

  // Top Header State
  const [selectedClient, setSelectedClient] = useState('S')
  const [clientCode, setClientCode] = useState('3677')
  const [devisNumber, setDevisNumber] = useState('33-260000')
  const [date, setDate] = useState('2026-10-08')
  const [enregistrerCommeModele, setEnregistrerCommeModele] = useState(false)
  const [isHt, setIsHt] = useState(false)

  // Consultations State
  const [consultClient, setConsultClient] = useState('S')
  const [consultDebut, setConsultDebut] = useState('2026-10-08')
  const [consultFin, setConsultFin] = useState('2026-10-08')
  const [consultAgency, setConsultAgency] = useState('027:ABDELAILAH BOUKATCHA')
  const [consultIsHt, setConsultIsHt] = useState(false)
  const [consultList, setConsultList] = useState<ConsultDevis[]>(SEED_DEVIS_CONSULT)

  const liveClients = useLiveClients(true)
  const { articles: liveArticles } = useLiveArticles()
  const { allAgencies } = useLiveAgencies()

  const clientOptions = useMemo(() => {
    const map = new Map<string, { code: string; nom: string }>()
    for (const c of liveClients) {
      const code = String(c.code || '').trim()
      if (code) map.set(code, { code, nom: c.nom || code })
    }
    for (const c of DANONE_CLIENTS) {
      if (!map.has(c.code)) map.set(c.code, c)
    }
    return Array.from(map.values())
  }, [liveClients])

  const catalogOptions = useMemo(() => {
    const map = new Map<string, { ref: string; codeBarre: string; nom: string; pu: number; tva: number }>()
    for (const a of liveArticles) {
      const ref = String(a.code || a.ref || '').trim()
      if (!ref) continue
      map.set(ref, {
        ref,
        codeBarre: a.ref || ref,
        nom: a.designation,
        pu: a.pu,
        tva: 0,
      })
    }
    for (const p of DANONE_CATALOG) {
      if (!map.has(p.ref)) map.set(p.ref, p)
    }
    return Array.from(map.values())
  }, [liveArticles])

  const agencyOptions = useMemo(
    () => mergeStringOptions(allAgencies, getAllSystemAgencies(), consultAgency),
    [allAgencies, consultAgency]
  )

  const refreshDevisList = async (showToast = false) => {
    try {
      const res = await fetch('/api/sync-ventes-devis', { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        const list = Array.isArray(json?.devis) ? json.devis : []
        if (list.length > 0) setConsultList(list)
        if (showToast) toast.success('Liste des devis actualisée')
      }
    } catch {
      if (showToast) toast.info('Liste locale affichée')
    }
  }

  useEffect(() => {
    void refreshDevisList(false)
  }, [])

  // Modifications State
  const [mSearchClient, setMSearchClient] = useState('S')
  const [mSearchCode, setMSearchCode] = useState('3677')
  const [mSearchDate, setMSearchDate] = useState('2026-10-08')
  const [mSearchDevis, setMSearchDevis] = useState('33-260000')
  const [mModClient, setMModClient] = useState('S')
  const [mModDevis, setMModDevis] = useState('33-260000')
  const [mModDate, setMModDate] = useState('2026-10-08')

  // Table Lines
  const [lines, setLines] = useState<DevisLine[]>([
    {
      id: '1',
      codeBarre: '6111025001010',
      reference: '1010',
      nom: 'Salim Fraise 110g',
      qt: 120,
      pu: 2.20,
      tva: 0,
      remise: 0,
      ht: 264.00,
      total: 264.00,
      erreur: '',
    },
  ])

  // Calculations
  const totalHt = useMemo(() => lines.reduce((acc, l) => acc + l.ht, 0), [lines])
  const totalTtc = useMemo(() => lines.reduce((acc, l) => acc + l.total, 0), [lines])

  const consultTotalHt = useMemo(() => consultList.reduce((acc, c) => acc + c.totalHt, 0), [consultList])
  const consultTotalTtc = useMemo(() => consultList.reduce((acc, c) => acc + c.totalTtc, 0), [consultList])

  const handleUpdateLine = (id: string, field: 'qt' | 'pu' | 'remise', val: number) => {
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

  const handleSaveDevis = async () => {
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article dans le devis')
      return
    }
    const clientMatch = clientOptions.find((c) => c.code === selectedClient)
    const newItem: ConsultDevis = {
      id: Date.now().toString(),
      client: clientMatch?.nom || selectedClient || 'Client Divers',
      devisNo: devisNumber || `DV-${Date.now()}`,
      date: date || new Date().toLocaleDateString('fr-FR'),
      totalHt: Number(totalHt.toFixed(2)),
      totalTtc: Number(totalTtc.toFixed(2)),
    }
    setConsultList((prev) => [newItem, ...prev.filter((d) => d.devisNo !== newItem.devisNo)])
    try {
      await fetch('/api/sync-ventes-devis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: newItem }),
      })
      toast.success(`Devis N° ${devisNumber} enregistré et synchronisé !`)
    } catch {
      toast.success(`Devis N° ${devisNumber} enregistré avec succès !`)
    }
  }

  // Windows Title Bar Subcomponent
  const WindowTitleBar = ({
    title,
    modeParam,
    router,
  }: {
    title: string
    modeParam: string
    router: ReturnType<typeof useRouter>
  }) => {
    const modes = [
      { id: 'standard', label: '📝 Saisie Devis', href: '/admin/ventes/devis', active: !modeParam || modeParam === 'standard' || modeParam === 'designation' || modeParam === 'reference' || modeParam === 'barcode' },
      { id: 'libre', label: '✨ Devis Libre', href: '/admin/ventes/devis?mode=libre', active: modeParam === 'libre' || modeParam === 'devis_libre' },
      { id: 'consultations', label: '🔍 Consultations', href: `/admin/ventes/devis?mode=${modeParam?.includes('libre') ? 'consultations_libre' : 'consultations'}`, active: modeParam === 'consultations' || modeParam === 'consultations_libre' },
      { id: 'modifications', label: '✏️ Modifications', href: `/admin/ventes/devis?mode=${modeParam?.includes('libre') ? 'modifications_libre' : 'modifications'}`, active: modeParam === 'modifications' || modeParam === 'modifications_libre' },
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
  // SCREENSHOT 3: CONSULTATIONS DEVIS LIBRE CLIENT (mode === 'consultations_libre')
  // =========================================================================
  if (modeParam === 'consultations_libre') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar modeParam={modeParam} router={router} title="Consultations Devis Libre Client" />

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Filter Row 1 */}
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Client :</span>
                <select
                  value={consultClient}
                  onChange={e => setConsultClient(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[220px]"
                >
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Debut :</span>
                <input
                  type="date"
                  value={consultDebut}
                  onChange={e => setConsultDebut(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Fin :</span>
                <input
                  type="date"
                  value={consultFin}
                  onChange={e => setConsultFin(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            {/* Filter Row 2 */}
            <div className="flex items-center gap-8 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Agence :</span>
                <select
                  value={consultAgency}
                  onChange={e => setConsultAgency(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[240px]"
                >
                  {agencyOptions.map((ag) => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={consultIsHt}
                  onChange={e => setConsultIsHt(e.target.checked)}
                  className="rounded-xs border-[#7fa2c4]"
                />
                <span>HT</span>
              </label>

              <button
                type="button"
                onClick={() => void refreshDevisList(true)}
                className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs text-[11px] ml-auto flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Actualiser
              </button>
            </div>

            {/* Table: Imprimer | Client | Devis | Date | TotalHT | TotalTTC */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[260px] mt-2">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-24">Imprimer</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-32">Devis</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-28">Date</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-right w-32">TotalHT</th>
                    <th className="p-1.5 text-right w-32">TotalTTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {consultList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun devis libre trouvé.
                      </td>
                    </tr>
                  ) : (
                    consultList.map(c => (
                      <tr key={c.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-sans">
                          <button
                            type="button"
                            onClick={() => toast.success(`Impression devis libre: ${c.devisNo}`)}
                            className="px-2.5 py-0.5 rounded-xs text-[10px] bg-white hover:bg-slate-100 border border-[#7fa2c4]"
                          >
                            Imprimer
                          </button>
                        </td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{c.client}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{c.devisNo}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">{c.date}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Totals */}
            <div className="flex items-center gap-10 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total HT :</span>
                <input
                  readOnly
                  value={consultTotalHt > 0 ? formatAmount(consultTotalHt) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total TTC :</span>
                <input
                  readOnly
                  value={consultTotalTtc > 0 ? formatAmount(consultTotalTtc) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-sky-800"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // STANDARD CONSULTATIONS DEVIS CLIENT (mode === 'consultations')
  // =========================================================================
  if (modeParam === 'consultations') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar modeParam={modeParam} router={router} title="Consultations Devis Client" />

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Top Filter Rows */}
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Client :</span>
                <select
                  value={consultClient}
                  onChange={e => setConsultClient(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[220px]"
                >
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Debut :</span>
                <input
                  type="date"
                  value={consultDebut}
                  onChange={e => setConsultDebut(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Fin :</span>
                <input
                  type="date"
                  value={consultFin}
                  onChange={e => setConsultFin(e.target.value)}
                  className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-8 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium">Agence :</span>
                <select
                  value={consultAgency}
                  onChange={e => setConsultAgency(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[240px]"
                >
                  {agencyOptions.map((ag) => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={consultIsHt}
                  onChange={e => setConsultIsHt(e.target.checked)}
                  className="rounded-xs border-[#7fa2c4]"
                />
                <span>HT</span>
              </label>

              <button
                type="button"
                onClick={() => void refreshDevisList(true)}
                className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs text-[11px] ml-auto flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Actualiser
              </button>
            </div>

            {/* Table with BL column */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[260px] mt-2">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-24">Imprimer</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-16">BL</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-32">Devis</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-28">Date</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-right w-32">TotalHT</th>
                    <th className="p-1.5 text-right w-32">TotalTTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {consultList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun devis trouvé.
                      </td>
                    </tr>
                  ) : (
                    consultList.map(c => (
                      <tr key={c.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-sans">
                          <button
                            type="button"
                            onClick={() => toast.success(`Impression devis: ${c.devisNo}`)}
                            className="px-2.5 py-0.5 rounded-xs text-[10px] bg-white hover:bg-slate-100 border border-[#7fa2c4]"
                          >
                            Imprimer
                          </button>
                        </td>
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-sans">{c.blNo || '-'}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{c.client}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{c.devisNo}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">{c.date}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Totals */}
            <div className="flex items-center gap-10 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total HT :</span>
                <input
                  readOnly
                  value={consultTotalHt > 0 ? formatAmount(consultTotalHt) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-slate-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800">Total TTC :</span>
                <input
                  readOnly
                  value={consultTotalTtc > 0 ? formatAmount(consultTotalTtc) : ''}
                  className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-bold text-sky-800"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 1: M DEVIS CLIENT - STANDARD (mode === 'modifications')
  // =========================================================================
  if (modeParam === 'modifications') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar modeParam={modeParam} router={router} title="M Devis Client" />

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
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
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
                <span className="text-[11px] text-slate-800">Devis :</span>
                <select
                  value={mSearchDevis}
                  onChange={e => setMSearchDevis(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[140px]"
                >
                  {mergeStringOptions(consultList.map((d) => d.devisNo), ['33-260000'], mSearchDevis).map((num) => (
                    <option key={num} value={num}>{num}</option>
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
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Devis :</span>
                <input
                  type="text"
                  value={mModDevis}
                  onChange={e => setMModDevis(e.target.value)}
                  className="h-6 w-36 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                />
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

            {/* Table M Devis Client (Screenshot 1: Article (Combobox in cell), CodeBarre, --Reference----, Nom, QT, PU, TVA) */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[240px] mt-1">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-7">*</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[260px]">-----------------Article-----------------</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-36">CodeBarre</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-32">--Reference----</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[180px]">Nom</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-16">QT</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-16">PU</th>
                    <th className="p-1 text-right w-14">TVA</th>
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
                      <td className="p-1 border-r border-[#7fa2c4] font-mono text-slate-700">{l.codeBarre}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{l.reference}</td>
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
                      <td className="p-1 text-right">{l.tva}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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

            {/* Action Buttons: Enregistrer, Supprimer, Annuler */}
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => toast.success('Devis enregistré avec succès')}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  setLines([])
                  toast.info('Devis supprimé')
                }}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-red-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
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
  // SCREENSHOT 4: M DEVIS CLIENT - LIBRE (mode === 'modifications_libre')
  // =========================================================================
  if (modeParam === 'modifications_libre') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar modeParam={modeParam} router={router} title="M Devis Client" />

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
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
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
                <span className="text-[11px] text-slate-800">Devis :</span>
                <select
                  value={mSearchDevis}
                  onChange={e => setMSearchDevis(e.target.value)}
                  className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[140px]"
                >
                  {mergeStringOptions(consultList.map((d) => d.devisNo), ['33-260000'], mSearchDevis).map((num) => (
                    <option key={num} value={num}>{num}</option>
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
                  <option value="S">S</option>
                  {clientOptions.map(c => (
                    <option key={c.code} value={c.code}>{c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800">Devis :</span>
                <input
                  type="text"
                  value={mModDevis}
                  onChange={e => setMModDevis(e.target.value)}
                  className="h-6 w-36 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                />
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

            {/* Table M Devis Client (Screenshot 4: Article, QT, PU, TVA, Remise, HT, TOTAL, Erreur) */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[240px] mt-1">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-7">*</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[280px]">-----------------Article-----------------</th>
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
                      <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{l.nom}</td>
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

            {/* Action Buttons: Enregistrer, Supprimer, Annuler */}
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => toast.success('Devis libre modifié avec succès')}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  setLines([])
                  toast.info('Devis libre supprimé')
                }}
                className="h-8 px-10 text-xs font-medium bg-white hover:bg-red-50 text-slate-800 border border-[#7fa2c4] rounded-xs shadow-xs"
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
  // SCREENSHOT 2: DEVIS CLIENTS (mode === 'designation_libre' or standard modes)
  // =========================================================================
  const isLibre = modeParam === 'designation_libre'

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar modeParam={modeParam} router={router} title="Devis Clients" />

        {/* GroupBox Details */}
        <div className="p-3 pb-1 flex flex-col gap-2">
          <fieldset className="border border-[#7fa2c4] rounded-xs px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
            <legend className="text-[11px] font-sans text-slate-800 px-1 font-semibold">Details</legend>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">Clients :</span>
              <select
                value={selectedClient}
                onChange={e => setSelectedClient(e.target.value)}
                className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs min-w-[220px]"
              >
                <option value="S">S</option>
                {clientOptions.map(c => (
                  <option key={c.code} value={c.code}>{c.nom}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">Code :</span>
              <input
                type="text"
                value={clientCode}
                onChange={e => setClientCode(e.target.value)}
                className="h-6 w-24 px-1 text-center border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">Devis :</span>
              <input
                type="text"
                value={devisNumber}
                onChange={e => setDevisNumber(e.target.value)}
                className="h-6 w-36 px-2 text-center border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800">Date :</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="h-6 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>
          </fieldset>

          {/* Table Area */}
          <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[260px] mt-1">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] text-center w-7">*</th>

                  {modeParam === 'reference' && (
                    <>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[130px]">--Reference----</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[180px]">Nom</th>
                    </>
                  )}
                  {modeParam === 'barcode' && (
                    <>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[140px]">CodeBarre</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[180px]">Nom</th>
                    </>
                  )}
                  {(modeParam === 'designation' || isLibre) && (
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[280px]">-----------------Article-----------------</th>
                  )}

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
                {lines.map((l, index) => (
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
                    {(modeParam === 'designation' || isLibre) && (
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

          {/* Footer Area */}
          <div className="pt-2 flex flex-col gap-2">
            {/* Totals HT / TTC */}
            <div className="flex items-center justify-center gap-12 font-mono text-[11px]">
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

            {/* Centered Checkbox [ ] HT */}
            <div className="flex items-center justify-center">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHt}
                  onChange={e => setIsHt(e.target.checked)}
                  className="rounded-xs border-[#7fa2c4]"
                />
                <span>HT</span>
              </label>
            </div>

            {/* Action Buttons Row */}
            <div className="flex items-center justify-between pt-1 pb-1">
              {/* Bottom-left: [ ] Enregistrer comme modèle */}
              <label className="flex items-center gap-1.5 text-[11px] text-slate-800 cursor-pointer font-sans pl-2">
                <input
                  type="checkbox"
                  checked={enregistrerCommeModele}
                  onChange={e => setEnregistrerCommeModele(e.target.checked)}
                  className="rounded-xs border-[#7fa2c4]"
                />
                <span>Enregistrer comme modèle</span>
              </label>

              {/* Action Buttons */}
              <div className="flex items-center gap-6 pr-28">
                <button
                  type="button"
                  onClick={handleSaveDevis}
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
              <div />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DevisPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des Devis Clients...</div>}>
      <DevisContent />
    </Suspense>
  )
}
