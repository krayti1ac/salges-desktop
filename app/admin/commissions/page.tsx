'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { RotateCcw, FileSpreadsheet, Trash2, Save, Plus } from 'lucide-react'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import {
  useLiveAgencies,
  useLiveArticles,
  useLiveSystemUsers,
  useLiveVendeurs,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { SellerPayrollSummaryPanel } from '@/components/admin/commissions/SellerPayrollSummaryPanel'

interface CommissionRow {
  id: string
  codeBarre: string
  reference: string
  designation: string
  gain: number
  gainPercent: number
  erreur: string
}

const DANONE_PRODUCTS = [
  { codeBarre: '6111025001010', ref: 'ART-1010', name: '1010 Salim Fraise 110g' },
  { codeBarre: '6111025001022', ref: 'ART-1022', name: '1022 Jibi Banane 110g' },
  { codeBarre: '6111025001160', ref: 'ART-1160', name: '1160 Jamila Boisson 170g' },
  { codeBarre: '6111025001230', ref: 'ART-1230', name: '1230 Activia Nature 110g' },
  { codeBarre: '6111025001290', ref: 'ART-1290', name: '1290 Danette Chocolat 90g' },
  { codeBarre: '6111025001340', ref: 'ART-1340', name: '1340 Danino Fraise x4' },
]

function UsersCommissionsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialMode = searchParams.get('mode') || 'designation'

  const [mode, setMode] = useState<'designation' | 'reference' | 'barcode' | 'payroll'>(
    initialMode === 'reference'
      ? 'reference'
      : initialMode === 'barcode'
      ? 'barcode'
      : initialMode === 'payroll'
      ? 'payroll'
      : 'designation'
  )

  const [selectedUser, setSelectedUser] = useState('088')
  const [selectedCom, setSelectedCom] = useState('')
  const [copyUtiliModel, setCopyUtiliModel] = useState('')
  const [copyComercModel, setCopyComercModel] = useState('')

  const liveAgencies = useLiveAgencies()
  const liveUsers = useLiveSystemUsers()
  const liveVendeurs = useLiveVendeurs()
  const { articles: liveArticles } = useLiveArticles()

  const userAgencyOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...liveUsers.map((u) => u.username || u.sellerCode || u.fullName),
          ...liveAgencies.allAgencies,
        ],
        getCurrentUserAgencies(),
        selectedUser
      ).filter((ag) => ag.toLowerCase() !== 'admin'),
    [liveAgencies.allAgencies, liveUsers, selectedUser]
  )

  const comercModelOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...liveVendeurs.map((v) => v.displayLabel),
          ...liveAgencies.salesTournees.map((t) => t.nom),
        ],
        ['Modèle Danone Rif A', 'Modèle Danone Rif B'],
        copyComercModel
      ),
    [liveVendeurs, liveAgencies.salesTournees, copyComercModel]
  )

  const commissionProducts = useMemo(() => {
    const byRef = new Map<string, { codeBarre: string; ref: string; name: string }>()
    DANONE_PRODUCTS.forEach((p) => byRef.set(p.ref, p))
    liveArticles.forEach((a) => {
      const normalizedRef = a.ref.startsWith('ART-') ? a.ref : `ART-${a.ref}`
      if (!byRef.has(a.ref) && !byRef.has(normalizedRef)) {
        byRef.set(normalizedRef, {
          codeBarre: a.code || normalizedRef,
          ref: normalizedRef,
          name: `${a.code} ${a.designation}`,
        })
      }
    })
    return Array.from(byRef.values())
  }, [liveArticles])

  const [rows, setRows] = useState<CommissionRow[]>([
    {
      id: '1',
      codeBarre: '6111025001010',
      reference: 'ART-1010',
      designation: '1010 Salim Fraise 110g',
      gain: 0.25,
      gainPercent: 5.0,
      erreur: 'OK (Marge Nette: +4,2%)',
    },
    {
      id: '2',
      codeBarre: '6111025001022',
      reference: 'ART-1022',
      designation: '1022 Jibi Banane 110g',
      gain: 0.30,
      gainPercent: 6.0,
      erreur: 'OK (Marge Nette: +3,8%)',
    },
    {
      id: '3',
      codeBarre: '6111025001290',
      reference: 'ART-1290',
      designation: '1290 Danette Chocolat 90g',
      gain: 0.65,
      gainPercent: 11.5,
      erreur: 'ERREUR: Commission > Marge (Prix < P.Min)',
    },
  ])

  // New row input buffer
  const [newRow, setNewRow] = useState<CommissionRow>({
    id: '',
    codeBarre: '',
    reference: '',
    designation: '',
    gain: 0,
    gainPercent: 0,
    erreur: '',
  })

  useEffect(() => {
    const qMode = searchParams.get('mode')
    if (qMode === 'reference') setMode('reference')
    else if (qMode === 'barcode') setMode('barcode')
    else if (qMode === 'payroll') setMode('payroll')
    else if (qMode === 'designation') setMode('designation')
  }, [searchParams])

  const handleProductSelect = (prodName: string) => {
    const p = commissionProducts.find((item) => item.name === prodName)
    if (p) {
      setNewRow({
        ...newRow,
        designation: p.name,
        reference: p.ref,
        codeBarre: p.codeBarre,
      })
    }
  }

  const handleRefSelect = (refCode: string) => {
    const p = commissionProducts.find((item) => item.ref === refCode)
    if (p) {
      setNewRow({
        ...newRow,
        reference: p.ref,
        designation: p.name,
        codeBarre: p.codeBarre,
      })
    } else {
      setNewRow({ ...newRow, reference: refCode })
    }
  }

  const handleBarcodeSelect = (barcode: string) => {
    const p = commissionProducts.find((item) => item.codeBarre === barcode)
    if (p) {
      setNewRow({
        ...newRow,
        codeBarre: p.codeBarre,
        reference: p.ref,
        designation: p.name,
      })
    } else {
      setNewRow({ ...newRow, codeBarre: barcode })
    }
  }

  const handleAddRow = () => {
    if (!newRow.designation && !newRow.reference && !newRow.codeBarre) {
      toast.warning('Veuillez sélectionner un article')
      return
    }
    const autoErreur =
      newRow.gainPercent > 8 || newRow.gain > 0.5
        ? 'ERREUR: Commission > Marge (Prix < P.Min)'
        : newRow.erreur || 'OK (Marge Conforme)'
    setRows([
      ...rows,
      {
        ...newRow,
        erreur: autoErreur,
        id: Date.now().toString(),
      },
    ])
    if (autoErreur.startsWith('ERREUR')) {
      toast.error(`Détecteur d'Erreur SALGES : ${autoErreur} sur ${newRow.designation}`)
    } else {
      toast.success('Ligne de commission ajoutée (Marge vérifiée)')
    }
    setNewRow({
      id: '',
      codeBarre: '',
      reference: '',
      designation: '',
      gain: 0,
      gainPercent: 0,
      erreur: '',
    })
  }

  const handleSave = () => {
    const hasError = rows.some((r) => r.erreur.startsWith('ERREUR'))
    if (hasError) {
      toast.warning(
        'Attention : Certaines lignes présentent une ERREUR de Marge / P.Min ! Vérifiez la colonne Erreur.'
      )
    }
    toast.success(`Commissions pour ${selectedUser} enregistrées avec succès`)
  }

  const handleDelete = () => {
    setRows([])
    toast.info('Toutes les lignes de commission ont été supprimées')
  }

  const handleExportExcel = () => {
    toast.success('Export du fichier Excel "Commissions_Vendeurs.xlsx" lancé')
  }

  return (
    <div className="w-full flex justify-center items-start pt-1 pb-6 font-sans select-none text-slate-800">
      {/* Desktop Window Frame */}
      <div className="w-full rounded-md border border-slate-300 bg-white shadow-md overflow-hidden flex flex-col">
        {/* Title Bar */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-4 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">Commissions Vendeurs</span>
            {/* Mode Tabs */}
            <div className="flex items-center gap-1 bg-slate-200 p-0.5 rounded text-[11px]">
              <button
                type="button"
                onClick={() => setMode('designation')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  mode === 'designation' ? 'bg-white shadow-xs text-sky-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Par désignation
              </button>
              <button
                type="button"
                onClick={() => setMode('reference')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  mode === 'reference' ? 'bg-white shadow-xs text-sky-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Par Référence
              </button>
              <button
                type="button"
                onClick={() => setMode('barcode')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  mode === 'barcode' ? 'bg-white shadow-xs text-sky-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Par Code à Barre
              </button>
              <button
                type="button"
                onClick={() => setMode('payroll')}
                className={`px-2 py-0.5 rounded font-medium transition ${
                  mode === 'payroll' ? 'bg-emerald-600 shadow-xs text-white font-bold' : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                Fiche de Paie Nette
              </button>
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

        {mode === 'payroll' ? (
          <div className="p-4 bg-white">
            <SellerPayrollSummaryPanel />
          </div>
        ) : (
        <>
        {/* Top Controls Bar */}
        <div className="p-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          {/* Left: Users, Com, Refresh */}
          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 min-w-[50px]">Users :</span>
                <select
                  value={selectedUser}
                  onChange={(e) => setSelectedUser(e.target.value)}
                  className="w-48 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
                >
                  <option value="admin">admin</option>
                  {userAgencyOptions.map(ag => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 min-w-[50px]">Com :</span>
                <select
                  value={selectedCom}
                  onChange={(e) => setSelectedCom(e.target.value)}
                  className="w-48 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
                >
                  <option value="">(Toutes commissions)</option>
                  <option value="standard">Standard</option>
                  <option value="special">Spéciale Ramadan</option>
                </select>
              </div>
            </div>

            {/* Circular Refresh Button */}
            <button
              type="button"
              onClick={() => toast.info('Actualisation des commissions...')}
              title="Actualiser"
              className="w-10 h-10 rounded-full border border-amber-300 bg-white hover:bg-amber-50 flex items-center justify-center text-slate-600 shadow-2xs transition"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>

          {/* Right: Copie Utili Model, Copie Comerc Model */}
          <div className="flex flex-col gap-1.5 min-w-[300px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Copie Utili Model :</span>
              <select
                value={copyUtiliModel}
                onChange={(e) => {
                  setCopyUtiliModel(e.target.value)
                  if (e.target.value) toast.success(`Modèle copié depuis: ${e.target.value}`)
                }}
                className="w-44 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
              >
                <option value="">(Sélectionner)</option>
                <option value="admin">admin</option>
                {userAgencyOptions.map(ag => (
                  <option key={ag} value={ag}>{ag}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Copie Comerc Model :</span>
              <select
                value={copyComercModel}
                onChange={(e) => {
                  setCopyComercModel(e.target.value)
                  if (e.target.value) toast.success(`Modèle commercial copié: ${e.target.value}`)
                }}
                className="w-44 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
              >
                <option value="">(Sélectionner)</option>
                {comercModelOptions.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* DataGrid Table matching Screenshots 32, 33, 34 */}
        <div className="p-4 bg-white flex-1 min-h-[300px] overflow-x-auto">
          <div className="border border-slate-300 rounded overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="w-8 py-2 px-2 text-center border-r border-slate-200"></th>

                  {/* Mode-specific columns */}
                  {mode === 'designation' && (
                    <th className="py-2 px-3 text-left border-r border-slate-200 min-w-[280px]">
                      ------------------Article------------------
                    </th>
                  )}

                  {mode === 'reference' && (
                    <>
                      <th className="py-2 px-3 text-left border-r border-slate-200 min-w-[140px]">
                        --Reference----
                      </th>
                      <th className="py-2 px-3 text-left border-r border-slate-200 min-w-[200px]">
                        Nom
                      </th>
                    </>
                  )}

                  {mode === 'barcode' && (
                    <>
                      <th className="py-2 px-3 text-left border-r border-slate-200 min-w-[150px]">
                        CodeBarre
                      </th>
                      <th className="py-2 px-3 text-left border-r border-slate-200 min-w-[200px]">
                        Nom
                      </th>
                    </>
                  )}

                  <th className="w-24 py-2 px-3 text-right border-r border-slate-200">
                    Gain
                  </th>
                  <th className="w-24 py-2 px-3 text-right border-r border-slate-200">
                    Gain %
                  </th>
                  <th className="py-2 px-3 text-left min-w-[160px]">
                    Erreur
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {/* Asterisk Row `*` for Adding new item */}
                <tr className="bg-sky-50/50 hover:bg-sky-50 transition border-b border-sky-100">
                  <td className="py-2 px-2 text-center font-bold text-sky-700 border-r border-slate-200">
                    *
                  </td>

                  {mode === 'designation' && (
                    <td className="py-1 px-2 border-r border-slate-200">
                      <select
                        value={newRow.designation}
                        onChange={(e) => handleProductSelect(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
                      >
                        <option value="">(Choisir un article...)</option>
                        {commissionProducts.map((p) => (
                          <option key={p.ref} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  )}

                  {mode === 'reference' && (
                    <>
                      <td className="py-1 px-2 border-r border-slate-200">
                        <select
                          value={newRow.reference}
                          onChange={(e) => handleRefSelect(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800 font-mono"
                        >
                          <option value="">(Référence...)</option>
                          {commissionProducts.map((p) => (
                            <option key={p.ref} value={p.ref}>
                              {p.ref}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1 px-3 border-r border-slate-200 text-slate-700">
                        {newRow.designation || '-'}
                      </td>
                    </>
                  )}

                  {mode === 'barcode' && (
                    <>
                      <td className="py-1 px-2 border-r border-slate-200">
                        <select
                          value={newRow.codeBarre}
                          onChange={(e) => handleBarcodeSelect(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800 font-mono"
                        >
                          <option value="">(Code barre...)</option>
                          {commissionProducts.map((p) => (
                            <option key={p.codeBarre} value={p.codeBarre}>
                              {p.codeBarre}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1 px-3 border-r border-slate-200 text-slate-700">
                        {newRow.designation || '-'}
                      </td>
                    </>
                  )}

                  <td className="py-1 px-2 border-r border-slate-200">
                    <input
                      type="number"
                      step="0.01"
                      value={newRow.gain || ''}
                      onChange={(e) => setNewRow({ ...newRow, gain: parseFloat(e.target.value) || 0 })}
                      placeholder="0.00"
                      className="w-full text-right bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-800"
                    />
                  </td>

                  <td className="py-1 px-2 border-r border-slate-200">
                    <input
                      type="number"
                      step="0.1"
                      value={newRow.gainPercent || ''}
                      onChange={(e) => setNewRow({ ...newRow, gainPercent: parseFloat(e.target.value) || 0 })}
                      placeholder="0.0%"
                      className="w-full text-right bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-800"
                    />
                  </td>

                  <td className="py-1 px-2 flex items-center gap-2">
                    <input
                      type="text"
                      value={newRow.erreur}
                      onChange={(e) => setNewRow({ ...newRow, erreur: e.target.value })}
                      placeholder="Remarque..."
                      className="flex-1 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="px-2 py-0.5 bg-sky-600 text-white rounded text-[11px] font-bold hover:bg-sky-700"
                    >
                      +
                    </button>
                  </td>
                </tr>

                {/* Existing Rows */}
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition">
                    <td className="py-2 px-2 text-center text-slate-400 border-r border-slate-200">
                      ▶
                    </td>

                    {mode === 'designation' && (
                      <td className="py-2 px-3 border-r border-slate-200 font-medium text-slate-800">
                        {row.designation}
                      </td>
                    )}

                    {mode === 'reference' && (
                      <>
                        <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-800">
                          {row.reference}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-slate-700">
                          {row.designation}
                        </td>
                      </>
                    )}

                    {mode === 'barcode' && (
                      <>
                        <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-800">
                          {row.codeBarre}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-slate-700">
                          {row.designation}
                        </td>
                      </>
                    )}

                    <td className="py-2 px-3 text-right border-r border-slate-200 font-mono">
                      {row.gain.toFixed(2)} DH
                    </td>

                    <td className="py-2 px-3 text-right border-r border-slate-200 font-mono">
                      {row.gainPercent.toFixed(1)}%
                    </td>

                    <td className="py-2 px-3 text-slate-500">
                      {row.erreur || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Action Buttons Bar */}
        <div className="border-t border-slate-200 bg-[#f8fafc] px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4 mx-auto">
            <button
              type="button"
              onClick={handleSave}
              className="min-w-[140px] px-6 py-2 border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-900 rounded shadow-xs text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-slate-600" />
              <span>Enregistrer</span>
            </button>

            <button
              type="button"
              onClick={handleDelete}
              className="min-w-[140px] px-6 py-2 border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-900 rounded shadow-xs text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
              <span>Supprimer</span>
            </button>
          </div>

          {/* Excel Export Icon matching bottom right of screenshot */}
          <button
            type="button"
            onClick={handleExportExcel}
            title="Exporter vers Excel"
            className="p-1 rounded hover:bg-emerald-50 transition"
          >
            <div className="flex items-center gap-1 border border-emerald-400 bg-emerald-50 text-emerald-800 px-2 py-1 rounded shadow-2xs text-[11px] font-bold">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>Excel</span>
            </div>
          </button>
        </div>
        </>
        )}
      </div>
    </div>
  )
}

export default function UsersCommissionsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-slate-500">Chargement Commissions...</div>}>
      <UsersCommissionsContent />
    </Suspense>
  )
}
