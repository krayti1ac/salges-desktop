'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { X, Trash2 } from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useLiveClientTypes, useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'

export interface FicheTarifRow {
  id: string
  typeClient: string
  qte: string
  pu: string
  remise: string
  articlePromo: string
  qtePromo: string
  expiration: string
  nonSeul: boolean
  erreur: string
}

const CLIENT_TYPE_LABELS: Array<{ value: string; legacy?: string[]; fr: string; ar: string }> = [
  { value: 'Clients Camion +', legacy: ['زبناء الشاحنة+'], fr: 'Clients Camion +', ar: 'زبناء الشاحنة+' },
  { value: 'BOUCHERIE', legacy: ['BOUCHERIE مجزرة'], fr: 'BOUCHERIE', ar: 'BOUCHERIE مجزرة' },
  { value: 'BOUTIQUE', legacy: ['BOUTIQUE حانوت'], fr: 'BOUTIQUE', ar: 'BOUTIQUE حانوت' },
  { value: 'CAFÉ', legacy: ['CAFEE مقهى'], fr: 'CAFÉ', ar: 'CAFEE مقهى' },
  { value: 'Diver', fr: 'Diver', ar: 'Diver' },
  { value: 'GROSSISTE', legacy: ['GROSSISTE بائع الجملة'], fr: 'GROSSISTE', ar: 'GROSSISTE بائع الجملة' },
  { value: 'LAITIER', legacy: ['LAITIER محلبة'], fr: 'LAITIER', ar: 'LAITIER محلبة' },
  { value: 'LIBRE SERVICE', legacy: ['LIVRE SERVICE'], fr: 'LIBRE SERVICE', ar: 'LIVRE SERVICE' },
  { value: 'MARKET', legacy: ['MARKET ماركت'], fr: 'MARKET', ar: 'MARKET ماركت' },
  { value: 'MDF (Frigo Danone)', legacy: ['MDF ثلاجة دانون'], fr: 'MDF (Frigo Danone)', ar: 'MDF ثلاجة دانون' },
  { value: 'PÂTISSERIE', legacy: ['PATESSERIE مخبزة'], fr: 'PÂTISSERIE', ar: 'PATESSERIE مخبزة' },
  { value: "Perdu (Refus d'achat)", legacy: ['Perdu يرفض الشراء'], fr: "Perdu (Refus d'achat)", ar: 'Perdu يرفض الشراء' },
  { value: 'PETITE BOUTIQUE', fr: 'PETITE BOUTIQUE', ar: 'PETITE BOUTIQUE' },
  { value: 'KIOSQUE', legacy: ['QUESQUE'], fr: 'KIOSQUE', ar: 'QUESQUE' },
  { value: 'REMISE 1%', fr: 'REMISE 1%', ar: 'REMISE 1%' },
  { value: 'REMISE 1.5%', fr: 'REMISE 1.5%', ar: 'REMISE 1.5%' },
  { value: 'REMISE 2%', fr: 'REMISE 2%', ar: 'REMISE 2%' },
  { value: 'SAKA (Tabac)', legacy: ['SAKA بائع الدخان'], fr: 'SAKA (Tabac)', ar: 'SAKA بائع الدخان' },
  { value: 'STATION GASOIL', legacy: ['STATION GAZOIL محطة وقود'], fr: 'STATION GASOIL', ar: 'STATION GAZOIL محطة وقود' },
  { value: 'Faible vente', legacy: ['بيع ضعيف'], fr: 'Faible vente', ar: 'بيع ضعيف' },
  { value: 'Clients Camion', legacy: ['زبناء الشاحنة'], fr: 'Clients Camion', ar: 'زبناء الشاحنة' },
  { value: 'Clients Salim uniquement', legacy: ['زبناء سليم فقط'], fr: 'Clients Salim uniquement', ar: 'زبناء سليم فقط' },
  { value: 'Tous', fr: 'Tous', ar: 'الكل (Tous)' },
]

export const CLIENT_TYPES = CLIENT_TYPE_LABELS.map((item) => item.value)

function normalizeClientTypeValue(val: string): string {
  const found = CLIENT_TYPE_LABELS.find((item) => item.value === val || item.legacy?.includes(val))
  return found ? found.value : val
}

function formatTarifClientType(val: string, isAr: boolean): string {
  const found = CLIENT_TYPE_LABELS.find((item) => item.value === val || item.legacy?.includes(val))
  if (!found) return val
  return isAr ? found.ar : found.fr
}

interface FicheTarifsModalProps {
  isOpen: boolean
  onClose: () => void
  articleRef: string
  articleNom: string
  prixVente: string
  articlesList?: Array<{ ref: string; nom: string }>
  onSave?: (tarifs: FicheTarifRow[]) => void
}

export default function FicheTarifsModal({
  isOpen,
  onClose,
  articleRef,
  articleNom,
  prixVente,
  articlesList = [],
  onSave,
}: FicheTarifsModalProps) {
  const { isAr } = useLanguage()
  const liveClientTypes = useLiveClientTypes(true)
  const { articles: liveArticles } = useLiveArticles()
  const effectiveClientTypes = React.useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.nom),
        CLIENT_TYPES
      ),
    [liveClientTypes]
  )
  const effectiveArticlesList = React.useMemo(() => {
    if (articlesList.length > 0) return articlesList
    return liveArticles.map((a) => ({ ref: a.ref, nom: a.designation }))
  }, [articlesList, liveArticles])
  const [pvInput, setPvInput] = useState(prixVente || '3.7')
  const [rows, setRows] = useState<FicheTarifRow[]>([])
  const [activeRowId, setActiveRowId] = useState<string | null>(null)

  // New row input buffer for the '*' row
  const [newTypeClient, setNewTypeClient] = useState('')
  const [newQte, setNewQte] = useState('')
  const [newPu, setNewPu] = useState('')
  const [newRemise, setNewRemise] = useState('')
  const [newArticlePromo, setNewArticlePromo] = useState('')
  const [newQtePromo, setNewQtePromo] = useState('')
  const [newExpiration, setNewExpiration] = useState('')
  const [newNonSeul, setNewNonSeul] = useState(false)

  // Default expiration date (today + 1 year)
  const defaultExpDate = React.useMemo(() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() + 1)
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const yyyy = d.getFullYear()
    return `${dd}/${mm}/${yyyy}`
  }, [])

  // Initialize data when modal opens or article changes
  useEffect(() => {
    if (!isOpen) return

    setPvInput(prixVente || '3.7')
    setNewPu(prixVente || '3.7')
    setNewExpiration(defaultExpDate)

    const storageKey = `salges_fiche_tarifs_${articleRef || 'default'}`
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((r: FicheTarifRow) => ({
            ...r,
            typeClient: r.typeClient ? normalizeClientTypeValue(r.typeClient) : r.typeClient,
          }))
          setRows(normalized)
          setActiveRowId(normalized[0].id)
          return
        }
      }
    } catch {}

    // Default initial row matching the YOCOM screenshot
    const initialRows: FicheTarifRow[] = [
      {
        id: 'row-1',
        typeClient: '',
        qte: '',
        pu: prixVente || '3.7',
        remise: '',
        articlePromo: '',
        qtePromo: '',
        expiration: defaultExpDate,
        nonSeul: false,
        erreur: '',
      },
    ]
    setRows(initialRows)
    setActiveRowId('row-1')
  }, [isOpen, articleRef, prixVente, defaultExpDate])

  if (!isOpen) return null

  // Apply P.Vente to all existing rows
  const handleApplyPvToAll = () => {
    const val = pvInput.trim()
    if (!val) {
      toast.warning('Veuillez saisir un P.Vente valide')
      return
    }
    setRows((prev) => prev.map((r) => ({ ...r, pu: val })))
    setNewPu(val)
    toast.success(`P.U (${val}) appliqué à toutes les lignes !`)
  }

  // Update existing row field
  const handleUpdateRow = (id: string, field: keyof FicheTarifRow, value: any) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    )
  }

  // Delete row
  const handleDeleteRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id))
    toast.info('Ligne tarifaire supprimée')
  }

  // Add a new row from the '*' line
  const handleCommitNewRow = () => {
    if (!newTypeClient && !newQte && !newPu) return

    const newRow: FicheTarifRow = {
      id: `row-${Date.now()}`,
      typeClient: newTypeClient || 'Tous',
      qte: newQte,
      pu: newPu || pvInput || '3.7',
      remise: newRemise,
      articlePromo: newArticlePromo,
      qtePromo: newQtePromo,
      expiration: newExpiration || defaultExpDate,
      nonSeul: newNonSeul,
      erreur: '',
    }

    setRows((prev) => [...prev, newRow])
    setActiveRowId(newRow.id)

    // Reset buffer
    setNewTypeClient('')
    setNewQte('')
    setNewPu(pvInput || '3.7')
    setNewRemise('')
    setNewArticlePromo('')
    setNewQtePromo('')
    setNewExpiration(defaultExpDate)
    setNewNonSeul(false)
  }

  // Save all tariffs
  const handleEnregistrer = () => {
    // If the buffer has content, commit it first
    let currentRows = [...rows]
    if (newTypeClient || newQte) {
      currentRows.push({
        id: `row-${Date.now()}`,
        typeClient: newTypeClient || 'Tous',
        qte: newQte,
        pu: newPu || pvInput || '3.7',
        remise: newRemise,
        articlePromo: newArticlePromo,
        qtePromo: newQtePromo,
        expiration: newExpiration || defaultExpDate,
        nonSeul: newNonSeul,
        erreur: '',
      })
    }

    const storageKey = `salges_fiche_tarifs_${articleRef || 'default'}`
    try {
      safeLocalStorageSetItem(storageKey, JSON.stringify(currentRows))
    } catch {}

    if (onSave) {
      onSave(currentRows)
    }

    toast.success(
      `Fiche de tarifs pour "${articleNom || articleRef}" enregistrée avec succès !`
    )
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      {/* Classic WinForms Dialog Frame */}
      <div className="w-[840px] max-w-[96vw] bg-[#edf2f7] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar with Windows 7 Controls */}
        <div className="bg-gradient-to-r from-[#d9e6f3] to-[#c7daf0] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-[12px]">
            Mise A jour Fiche de Tarifs
          </span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-slate-300 text-slate-700 text-[10px] rounded-xs cursor-pointer"
            >
              _
            </button>
            <button
              type="button"
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-slate-300 text-slate-700 text-[10px] rounded-xs cursor-pointer"
            >
              □
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-red-500 hover:text-white text-slate-700 text-[11px] rounded-xs transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Top Controls: Article & P.Vente */}
        <div className="p-3 bg-[#edf2f7] border-b border-[#cbd5e1] space-y-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 w-16">Article :</span>
            <span className="font-bold text-slate-900 text-sm">
              {articleNom || '1010 LP SALIM ELO 47CL'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700 w-16">P.Vente :</span>
              <input
                type="text"
                value={pvInput}
                onChange={(e) => setPvInput(e.target.value)}
                className="w-24 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs text-slate-900 font-bold font-mono focus:border-[#0284c7] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleApplyPvToAll}
              className="bg-[#7cb342] hover:bg-[#689f38] text-white px-3 py-1 rounded-xs font-semibold text-xs shadow-xs transition-colors cursor-pointer"
            >
              Appliquer ce P.U a toutes les lignes
            </button>
          </div>
        </div>

        {/* DataGridView Table */}
        <div className="p-2.5 bg-white flex-1 min-h-[280px] max-h-[420px] overflow-auto">
          <table className="w-full border-collapse border border-[#c7d5e2] text-xs">
            <thead>
              <tr className="bg-[#f2f6fa] text-slate-700 font-semibold text-[11px] border-b border-[#c7d5e2]">
                <th className="w-7 border-r border-[#c7d5e2] py-1 px-0.5 text-center bg-[#e4ecf4]"></th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-left w-48">
                  <div className="flex items-center justify-between gap-1">
                    <span>Type Client <span className="text-[9px]">▲</span></span>
                    <Link
                      href="/admin/finance/types-clients"
                      target="_blank"
                      className="text-[10px] font-semibold text-sky-700 hover:underline"
                    >
                      Gérer ↗
                    </Link>
                  </div>
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-16">
                  Qte
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-20">
                  P.U
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-16">
                  Remise
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-left w-36">
                  Article Promo <span className="text-[9px]">▼</span>
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-20">
                  Qte Promo
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-24">
                  Expiration
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-16">
                  Non Seul
                </th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-center w-16">
                  Erreur
                </th>
                <th className="py-1 px-1 w-8 text-center"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const isSelected = activeRowId === row.id
                return (
                  <tr
                    key={row.id}
                    onClick={() => setActiveRowId(row.id)}
                    className={`border-b border-[#e2e8f0] transition-colors ${
                      isSelected ? 'bg-[#e0f2fe]' : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Row Indicator */}
                    <td className="border-r border-[#c7d5e2] text-center font-bold text-slate-700 bg-[#edf2f7] text-[10px]">
                      {isSelected ? '▶' : ''}
                    </td>

                    {/* Type Client */}
                    <td className="border-r border-[#c7d5e2] p-0.5">
                      <select
                        value={row.typeClient}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'typeClient', e.target.value)
                        }
                        className="w-full h-6 px-1 bg-transparent border-0 text-slate-800 font-medium focus:ring-0 focus:outline-none"
                      >
                        <option value="">(Sélectionner...)</option>
                        {effectiveClientTypes.map((t) => (
                          <option key={t} value={t}>
                            {formatTarifClientType(t, isAr)}
                          </option>
                        ))}
                        {row.typeClient && !effectiveClientTypes.includes(row.typeClient) && (
                          <option value={row.typeClient}>{row.typeClient}</option>
                        )}
                      </select>
                    </td>

                    {/* Qte */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="text"
                        value={row.qte}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'qte', e.target.value)
                        }
                        className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                        placeholder="1"
                      />
                    </td>

                    {/* P.U */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="text"
                        value={row.pu}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'pu', e.target.value)
                        }
                        className="w-full h-6 px-1 text-center bg-transparent border-0 font-bold font-mono text-slate-900 focus:ring-0 focus:outline-none"
                      />
                    </td>

                    {/* Remise */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="text"
                        value={row.remise}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'remise', e.target.value)
                        }
                        className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                        placeholder="0"
                      />
                    </td>

                    {/* Article Promo */}
                    <td className="border-r border-[#c7d5e2] p-0.5">
                      <select
                        value={row.articlePromo}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'articlePromo', e.target.value)
                        }
                        className="w-full h-6 px-1 bg-transparent border-0 text-slate-800 text-[11px] focus:ring-0 focus:outline-none"
                      >
                        <option value="">(Aucun)</option>
                        {effectiveArticlesList.slice(0, 120).map((a) => (
                          <option key={a.ref} value={a.ref}>
                            {a.ref} - {a.nom}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Qte Promo */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="text"
                        value={row.qtePromo}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'qtePromo', e.target.value)
                        }
                        className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                        placeholder="0"
                      />
                    </td>

                    {/* Expiration */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="text"
                        value={row.expiration}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'expiration', e.target.value)
                        }
                        className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono text-slate-700 text-[11px] focus:ring-0 focus:outline-none"
                      />
                    </td>

                    {/* Non Seul */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                      <input
                        type="checkbox"
                        checked={row.nonSeul}
                        onChange={(e) =>
                          handleUpdateRow(row.id, 'nonSeul', e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#0284c7] cursor-pointer"
                      />
                    </td>

                    {/* Erreur */}
                    <td className="border-r border-[#c7d5e2] p-0.5 text-center text-slate-400">
                      {row.erreur || ''}
                    </td>

                    {/* Delete action */}
                    <td className="p-0.5 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteRow(row.id)
                        }}
                        className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                        title="Supprimer cette ligne"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                )
              })}

              {/* Bottom New Row Indicator '*' */}
              <tr className="bg-[#f8fafc] border-b border-[#cbd5e1]">
                <td className="border-r border-[#c7d5e2] text-center font-bold text-slate-500 bg-[#edf2f7] text-xs">
                  *
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5">
                  <select
                    value={newTypeClient}
                    onChange={(e) => setNewTypeClient(e.target.value)}
                    onBlur={handleCommitNewRow}
                    className="w-full h-6 px-1 bg-transparent border-0 text-slate-600 focus:ring-0 focus:outline-none"
                  >
                    <option value="">(Nouveau Type Client...)</option>
                    {effectiveClientTypes.map((t) => (
                      <option key={t} value={t}>
                        {formatTarifClientType(t, isAr)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="text"
                    value={newQte}
                    onChange={(e) => setNewQte(e.target.value)}
                    onBlur={handleCommitNewRow}
                    placeholder="Qte"
                    className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                  />
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="text"
                    value={newPu}
                    onChange={(e) => setNewPu(e.target.value)}
                    onBlur={handleCommitNewRow}
                    placeholder={pvInput}
                    className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none font-bold"
                  />
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="text"
                    value={newRemise}
                    onChange={(e) => setNewRemise(e.target.value)}
                    onBlur={handleCommitNewRow}
                    placeholder="0"
                    className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                  />
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5">
                  <select
                    value={newArticlePromo}
                    onChange={(e) => setNewArticlePromo(e.target.value)}
                    onBlur={handleCommitNewRow}
                    className="w-full h-6 px-1 bg-transparent border-0 text-slate-600 text-[11px] focus:ring-0 focus:outline-none"
                  >
                    <option value="">(Aucun)</option>
                    {effectiveArticlesList.slice(0, 120).map((a) => (
                      <option key={a.ref} value={a.ref}>
                        {a.ref} - {a.nom}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="text"
                    value={newQtePromo}
                    onChange={(e) => setNewQtePromo(e.target.value)}
                    onBlur={handleCommitNewRow}
                    placeholder="0"
                    className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono focus:ring-0 focus:outline-none"
                  />
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="text"
                    value={newExpiration}
                    onChange={(e) => setNewExpiration(e.target.value)}
                    onBlur={handleCommitNewRow}
                    className="w-full h-6 px-1 text-center bg-transparent border-0 font-mono text-slate-600 text-[11px] focus:ring-0 focus:outline-none"
                  />
                </td>
                <td className="border-r border-[#c7d5e2] p-0.5 text-center">
                  <input
                    type="checkbox"
                    checked={newNonSeul}
                    onChange={(e) => setNewNonSeul(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0284c7] cursor-pointer"
                  />
                </td>
                <td className="border-r border-[#c7d5e2]"></td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Footer with Green Enregistrer Button */}
        <div className="p-3 bg-[#edf2f7] border-t border-[#cbd5e1] flex justify-end">
          <button
            type="button"
            onClick={handleEnregistrer}
            className="bg-[#7cb342] hover:bg-[#689f38] text-white px-6 py-1.5 rounded-xs font-bold text-xs shadow-sm transition-colors cursor-pointer"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  )
}

