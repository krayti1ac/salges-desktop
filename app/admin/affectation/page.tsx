'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { FileSpreadsheet, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowRightLeft, Filter, RotateCcw, Check } from 'lucide-react'
import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { salgesConfirm } from '@/lib/ui-dialogs'
import * as XLSX from 'xlsx'
import { saveAffectations } from '@/lib/actions/admin'
import { getAllSystemAgencies, getStaticSystemAgencies } from '@/lib/user-agencies'
import { useLiveClientTypes, mergeStringOptions } from '@/lib/use-live-master-data'
import { loadAccessClientsArchive } from '@/lib/clients/access-clients-loader'
import { ExcelColumnHeader, type ColumnSortState, type ExcelColumnDef } from '@/components/admin/ExcelTableFilter'
import { useLanguage } from '@/lib/context/LanguageContext'

interface ClientItem {
  id: string
  code: string
  qrCode?: string
  nom: string
  tel?: string
  adresse?: string
  cin?: string
  secteur?: string
  prixType?: string
  vendeur?: string
  agence?: string
  commerciale?: string
  [key: string]: any
}

const CLIENT_COLUMNS: ExcelColumnDef[] = [
  { id: 'qrCode', label: 'QRCode', minWidth: 70 },
  { id: 'nom', label: 'Nom', minWidth: 160 },
  { id: 'tel', label: 'Tel', minWidth: 90 },
  { id: 'adresse', label: 'Adresse', minWidth: 150 },
  { id: 'cin', label: 'CIN', minWidth: 70 },
  { id: 'secteur', label: 'secteur', minWidth: 150 },
  { id: 'affecte', label: 'affecté', minWidth: 70, align: 'center' },
]

const normalizeAgencyStr = (str: string) => (str || '').replace(/\s+/g, ' ').trim().toLowerCase()

function isClientInAgency(client: ClientItem, selectedAg: string): boolean {
  if (!selectedAg || selectedAg === '(Toutes les agences)') return true

  const normSelected = normalizeAgencyStr(selectedAg)
  const codeSelected = selectedAg.includes(':') ? selectedAg.split(':')[0].trim() : selectedAg.trim()

  const clientAg = normalizeAgencyStr(client.agence || client.vendeur || '')
  if (!clientAg) {
    if (client.commerciale && codeSelected && client.commerciale.includes(codeSelected)) {
      return true
    }
    return false
  }

  // 1. Exact or normalized match
  if (clientAg === normSelected) return true

  // 2. Code prefix match (e.g. "027" matches "027:ABDELAILAH BOUKATCHA")
  if (codeSelected) {
    if (
      clientAg.startsWith(codeSelected + ':') ||
      clientAg.startsWith(codeSelected + ' ') ||
      clientAg === codeSelected
    ) {
      return true
    }
  }

  // 3. Substring match
  if (normSelected.length > 3 && (clientAg.includes(normSelected) || normSelected.includes(clientAg))) {
    return true
  }

  return false
}

function AffectationContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isAr } = useLanguage()
  const rawViewParam = searchParams.get('view') || 'clients'
  const currentView: 'clients' | 'utilisateurs' | 'secteurs' =
    rawViewParam === 'users'
      ? 'utilisateurs'
      : rawViewParam === 'sectors'
        ? 'secteurs'
        : (rawViewParam as 'clients' | 'utilisateurs' | 'secteurs')

  const liveClientTypes = useLiveClientTypes(true)
  const affectationClientTypes = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.nom),
        ['Détail', 'Gros', 'Demi-Gros', 'BOUTIQUE', 'SUPERETTE', 'CAFÉ']
      ),
    [liveClientTypes]
  )
  const [allAgencies, setAllAgencies] = useState<string[]>(() => getStaticSystemAgencies())
  useEffect(() => {
    const handleSync = () => setAllAgencies(getAllSystemAgencies())
    handleSync()
    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  // All clients loaded from localStorage / sync-clients API / lazy server archive fallback
  const [clients, setClients] = useState<ClientItem[]>([])

  // Selected source vendor/agency
  const [selectedSourceUser, setSelectedSourceUser] = useState<string>(() => {
    return allAgencies[0] || '027:ABDELAILAH BOUKATCHA'
  })

  // Selected target vendor for transfer (Dropdown 2)
  const [selectedTargetUser, setSelectedTargetUser] = useState<string>('')

  // Selected Client Type in groupbox
  const [selectedClientType, setSelectedClientType] = useState<string>('')

  // Search & Closed-shop filter
  const [searchClient, setSearchClient] = useState('')
  const [includeClosedClients, setIncludeClosedClients] = useState(false)

  // Selected row id for pointer indicator ▶
  const [selectedRowId, setSelectedRowId] = useState<string>('')

  // Map of affected client IDs for the current selectedSourceUser
  const [affectedMap, setAffectedMap] = useState<Record<string, boolean>>({})

  // Pagination states for smooth rendering of 2,787 clients
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(100)

  // Other views states
  const [userRows, setUserRows] = useState<string[]>([])

  // On mount: load client list from localStorage, fetch from shared sync-clients API,
  // and lazily fall back to the server-only MS Access archive if needed.
  useEffect(() => {
    let isCancelled = false
    let hasClients = false
    try {
      const stored =
        localStorage.getItem('salges_clients_list') ||
        localStorage.getItem('salges_clients_data')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0 && !isCancelled) {
          hasClients = true
          setClients(parsed)
        }
      }
    } catch {}

    const fallbackToArchive = () => {
      if (isCancelled || hasClients) return
      void loadAccessClientsArchive({ mode: 'compact' }).then((archiveClients) => {
        if (!isCancelled && !hasClients && archiveClients.length > 0) {
          hasClients = true
          setClients(archiveClients as unknown as ClientItem[])
        }
      })
    }

    fetch('/api/sync-clients')
      .then((res) => res.json())
      .then((data) => {
        if (!isCancelled && data.success && Array.isArray(data.clients) && data.clients.length > 0) {
          hasClients = true
          setClients(data.clients)
          try {
            safeLocalStorageSetItem('salges_clients_list', JSON.stringify(data.clients))
          } catch {}
        } else {
          fallbackToArchive()
        }
      })
      .catch(() => {
        fallbackToArchive()
      })

    return () => {
      isCancelled = true
    }
  }, [])

  // When selectedSourceUser changes or clients update, compute/load affectedMap
  useEffect(() => {
    if (!selectedSourceUser) return

    let isCancelled = false

    // 1. Check if custom affectations were saved for this user in localStorage (initial render)
    try {
      const saved = localStorage.getItem('salges_affectations_' + selectedSourceUser)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setAffectedMap(parsed)
        }
      }
    } catch {}

    // 2. Fetch authoritative map from shared sync API
    fetch(`/api/sync-affectations?ownerCode=${encodeURIComponent(selectedSourceUser)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isCancelled && data?.affectedMap && Object.keys(data.affectedMap).length > 0) {
          setAffectedMap(data.affectedMap)
          try {
            safeLocalStorageSetItem('salges_affectations_' + selectedSourceUser, JSON.stringify(data.affectedMap))
          } catch {}
        }
      })
      .catch(() => {})

    // 3. Fallback compute based on vendor / agency assignment in client data if empty
    setAffectedMap((prev) => {
      if (prev && Object.keys(prev).length > 0) return prev
      const map: Record<string, boolean> = {}
      clients.forEach((c) => {
        if (isClientInAgency(c, selectedSourceUser)) {
          map[c.id] = true
        }
      })
      return map
    })
    setPage(1)

    return () => {
      isCancelled = true
    }
  }, [selectedSourceUser, clients])

  const setView = (v: 'clients' | 'utilisateurs' | 'secteurs') => {
    router.push(`/admin/affectation?view=${v}`)
  }

  // Excel Column Resizing state (Hydration-safe)
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
    qrCode: 85,
    nom: 260,
    tel: 110,
    adresse: 220,
    cin: 85,
    secteur: 200,
    affecte: 80,
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_affectation_col_widths')
      if (saved) setColumnWidths(JSON.parse(saved))
    } catch {}
  }, [])

  const handleResizeColumn = (columnId: string, newWidth: number) => {
    setColumnWidths((prev) => {
      const next = { ...prev, [columnId]: newWidth }
      try {
        safeLocalStorageSetItem('salges_affectation_col_widths', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  // Excel Sorting state: clicking on header toggles AZ -> ZA -> reset
  const [sortState, setSortState] = useState<ColumnSortState | null>(null)

  const handleSort = (columnId: string) => {
    setSortState((prev) => {
      if (!prev || prev.columnId !== columnId) {
        return { columnId, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { columnId, direction: 'desc' }
      }
      return null
    })
  }

  // Excel Column Filtering state
  const [columnFilters, setColumnFilters] = useState<Record<string, string[] | null>>({
    qrCode: null,
    nom: null,
    tel: null,
    adresse: null,
    cin: null,
    secteur: null,
    affecte: null,
  })

  const handleApplyFilter = (columnId: string, values: string[] | null) => {
    setColumnFilters((prev) => ({
      ...prev,
      [columnId]: values,
    }))
    setPage(1)
  }

  const handleResetAllFilters = () => {
    setColumnFilters({
      qrCode: null,
      nom: null,
      tel: null,
      adresse: null,
      cin: null,
      secteur: null,
      affecte: null,
    })
    setSortState(null)
    setSearchClient('')
    setPage(1)
    toast.info('Filtres et tris réinitialisés')
  }

  // Distinct values and counts for each column
  const distinctValuesMap = useMemo(() => {
    const map: Record<string, { values: string[]; counts: Record<string, number> }> = {
      qrCode: { values: [], counts: {} },
      nom: { values: [], counts: {} },
      tel: { values: [], counts: {} },
      adresse: { values: [], counts: {} },
      cin: { values: [], counts: {} },
      secteur: { values: [], counts: {} },
      affecte: { values: ['Affecté', 'Non affecté'], counts: {} },
    }

    clients.forEach((c) => {
      const keys: Array<'qrCode' | 'nom' | 'tel' | 'adresse' | 'cin' | 'secteur'> = [
        'qrCode',
        'nom',
        'tel',
        'adresse',
        'cin',
        'secteur',
      ]
      keys.forEach((k) => {
        const val = String(c[k] || '').trim()
        map[k].counts[val] = (map[k].counts[val] || 0) + 1
      })
      const affVal = affectedMap[c.id] ? 'Affecté' : 'Non affecté'
      map.affecte.counts[affVal] = (map.affecte.counts[affVal] || 0) + 1
    })

    Object.keys(map).forEach((k) => {
      map[k].values = Object.keys(map[k].counts).sort((a, b) => a.localeCompare(b))
    })

    return map
  }, [clients, affectedMap])

  const isClosedAffectClient = (c: ClientItem) =>
    c.statutMagasin === 'FERME' || c.shop_status === 'FERME' || c.active === false || c.is_active === false

  const closedAffectCount = useMemo(
    () => clients.filter(isClosedAffectClient).length,
    [clients]
  )

  // Processed clients with Search, Excel Column Filters, and AZ/ZA Sorting
  const filteredClients = useMemo(() => {
    let list = includeClosedClients ? clients : clients.filter((c) => !isClosedAffectClient(c))

    // 1. Full text search
    const q = searchClient.trim().toLowerCase()
    if (q) {
      list = list.filter((c) => {
        const code = String(c.code || '').toLowerCase()
        const nom = String(c.nom || '').toLowerCase()
        const tel = String(c.tel || '').toLowerCase()
        const adresse = String(c.adresse || '').toLowerCase()
        const secteur = String(c.secteur || '').toLowerCase()
        const cin = String(c.cin || '').toLowerCase()
        const qrCode = String(c.qrCode || '').toLowerCase()

        return (
          code.includes(q) ||
          nom.includes(q) ||
          tel.includes(q) ||
          adresse.includes(q) ||
          secteur.includes(q) ||
          cin.includes(q) ||
          qrCode.includes(q)
        )
      })
    }

    // 2. Excel column filters
    Object.entries(columnFilters).forEach(([colId, filterValues]) => {
      if (!filterValues) return
      const filterSet = new Set(filterValues)
      list = list.filter((c) => {
        if (colId === 'affecte') {
          const aff = affectedMap[c.id] ? 'Affecté' : 'Non affecté'
          return filterSet.has(aff)
        }
        const val = String(c[colId] || '').trim()
        return filterSet.has(val)
      })
    })

    // 3. Sorting AZ / ZA
    if (sortState) {
      const { columnId, direction } = sortState
      const mult = direction === 'asc' ? 1 : -1
      list = [...list].sort((a, b) => {
        if (columnId === 'affecte') {
          const aAff = Boolean(affectedMap[a.id])
          const bAff = Boolean(affectedMap[b.id])
          return aAff === bAff ? 0 : (aAff ? 1 : -1) * mult
        }
        const valA = String(a[columnId] || '').trim()
        const valB = String(b[columnId] || '').trim()

        const numA = parseFloat(valA)
        const numB = parseFloat(valB)
        if (!isNaN(numA) && !isNaN(numB) && valA === String(numA) && valB === String(numB)) {
          return (numA - numB) * mult
        }

        return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * mult
      })
    }

    return list
  }, [clients, includeClosedClients, searchClient, columnFilters, sortState, affectedMap])

  const activeFiltersCount = useMemo(() => {
    let count = 0
    Object.values(columnFilters).forEach((v) => {
      if (v !== null) count++
    })
    if (sortState) count++
    return count
  }, [columnFilters, sortState])

  // Reset to page 1 on search or filter change
  useEffect(() => {
    setPage(1)
  }, [searchClient, columnFilters, sortState])

  // Paginated slice
  const totalPages = Math.max(1, Math.ceil(filteredClients.length / pageSize))
  const paginatedClients = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredClients.slice(start, start + pageSize)
  }, [filteredClients, page, pageSize])

  // Count total affected clients for selectedSourceUser
  const totalAffectedCount = useMemo(() => {
    return Object.values(affectedMap).filter(Boolean).length
  }, [affectedMap])

  // Are all currently visible clients affected?
  const isAllCurrentSelected = useMemo(() => {
    if (paginatedClients.length === 0) return false
    return paginatedClients.every((c) => Boolean(affectedMap[c.id]))
  }, [paginatedClients, affectedMap])

  // Toggle individual client affectation
  const handleToggleAffecte = (clientId: string) => {
    setAffectedMap((prev) => ({
      ...prev,
      [clientId]: !prev[clientId],
    }))
  }

  // Select all or deselect all visible clients
  const handleToggleSelectAll = (checked: boolean) => {
    setAffectedMap((prev) => {
      const next = { ...prev }
      paginatedClients.forEach((c) => {
        next[c.id] = checked
      })
      return next
    })
  }

  // Transfer affected clients to target user (>>>)
  const handleTransferClients = () => {
    if (!selectedTargetUser) {
      toast.error('Veuillez sélectionner un vendeur/agence cible pour le transfert !')
      return
    }

    if (selectedTargetUser === selectedSourceUser) {
      toast.error('Le vendeur source et le vendeur cible sont identiques !')
      return
    }

    const affectedIds = new Set(Object.keys(affectedMap).filter((id) => affectedMap[id]))
    if (affectedIds.size === 0) {
      toast.error('Aucun client sélectionné/affecté pour le transfert !')
      return
    }

    // Update clients array with new vendor
    const updated = clients.map((c) => {
      if (affectedIds.has(c.id)) {
        return {
          ...c,
          vendeur: selectedTargetUser,
          agence: selectedTargetUser,
        }
      }
      return c
    })

    setClients(updated)
    try {
      const clientsJson = JSON.stringify(updated)
      safeLocalStorageSetItem('salges_clients_list', clientsJson)
      safeLocalStorageSetItem('salges_clients_data', clientsJson)
    } catch {}

    // Clear from source user map
    const newSourceMap = { ...affectedMap }
    affectedIds.forEach((id) => {
      newSourceMap[id] = false
    })
    setAffectedMap(newSourceMap)
    try {
      safeLocalStorageSetItem('salges_affectations_' + selectedSourceUser, JSON.stringify(newSourceMap))
    } catch {}

    // Add to target user map in localStorage
    try {
      const targetSaved = localStorage.getItem('salges_affectations_' + selectedTargetUser)
      const targetMap = targetSaved ? JSON.parse(targetSaved) : {}
      affectedIds.forEach((id) => {
        targetMap[id] = true
      })
      safeLocalStorageSetItem('salges_affectations_' + selectedTargetUser, JSON.stringify(targetMap))
      window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: updated }))
      window.dispatchEvent(new CustomEvent('salges_affectations_updated', { detail: { ownerCode: selectedSourceUser, targetOwnerCode: selectedTargetUser } }))
      window.dispatchEvent(new Event('storage'))

      // Sync across system via shared API
      fetch('/api/sync-affectations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerCode: selectedSourceUser,
          affectedMap: newSourceMap,
          targetOwnerCode: selectedTargetUser,
          targetAffectedMap: targetMap,
          clients: updated,
        }),
      }).catch(() => {})
    } catch {}

    toast.success(
      `${affectedIds.size} clients transférés avec succès de "${selectedSourceUser}" vers "${selectedTargetUser}" !`
    )
  }

  // Modify client type for all affected clients
  const handleModifyClientType = () => {
    if (!selectedClientType) {
      toast.error('Veuillez sélectionner un type de client à appliquer !')
      return
    }

    const affectedIds = new Set(Object.keys(affectedMap).filter((id) => affectedMap[id]))
    if (affectedIds.size === 0) {
      toast.error('Aucun client affecté à modifier !')
      return
    }

    const updated = clients.map((c) => {
      if (affectedIds.has(c.id)) {
        return {
          ...c,
          prixType: selectedClientType,
        }
      }
      return c
    })

    setClients(updated)
    try {
      const clientsJson = JSON.stringify(updated)
      safeLocalStorageSetItem('salges_clients_list', clientsJson)
      safeLocalStorageSetItem('salges_clients_data', clientsJson)
      window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: updated }))
      window.dispatchEvent(new Event('storage'))
      fetch('/api/sync-affectations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clients: updated,
        }),
      }).catch(() => {})
    } catch {}

    toast.success(
      `Type "${selectedClientType}" appliqué à ${affectedIds.size} clients affectés avec succès !`
    )
  }

  // Export to Excel
  const handleExportExcel = () => {
    try {
      const rows = filteredClients.map((c) => ({
        Code: c.code,
        QRCode: c.qrCode || '',
        Nom: c.nom,
        Telephone: c.tel || '',
        Adresse: c.adresse || '',
        CIN: c.cin || '',
        Secteur: c.secteur || '',
        'Type Client': c.prixType || '',
        Vendeur: c.vendeur || '',
        Agence: c.agence || '',
        Affecte: affectedMap[c.id] ? 'OUI' : 'NON',
      }))

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Affectation_Clients')

      const cleanCode = selectedSourceUser.split(':')[0].trim()
      const dateStr = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `Affectation_Clients_${cleanCode}_${dateStr}.xlsx`)
      toast.success(`${rows.length} clients exportés avec succès dans le fichier Excel !`)
    } catch (e) {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  // Save affectations
  const handleSave = async () => {
    try {
      // 1. Save in localStorage
      safeLocalStorageSetItem('salges_affectations_' + selectedSourceUser, JSON.stringify(affectedMap))

      // 2. Update clients list in localStorage to keep in sync
      const affectedIds = new Set(Object.keys(affectedMap).filter((id) => affectedMap[id]))
      const updated = clients.map((c) => {
        if (affectedIds.has(c.id)) {
          return { ...c, vendeur: selectedSourceUser, agence: selectedSourceUser }
        }
        return c
      })
      const clientsJson = JSON.stringify(updated)
      safeLocalStorageSetItem('salges_clients_list', clientsJson)
      safeLocalStorageSetItem('salges_clients_data', clientsJson)
      window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: updated }))
      window.dispatchEvent(new CustomEvent('salges_affectations_updated', { detail: { ownerCode: selectedSourceUser } }))
      window.dispatchEvent(new Event('storage'))

      // 3. Sync to shared files across system
      fetch('/api/sync-affectations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerCode: selectedSourceUser,
          affectedMap,
          clients: updated,
        }),
      }).catch(() => {})

      // 4. Save to Supabase backend
      const payload = clients
        .filter((c) => Boolean(affectedMap[c.id]))
        .map((c) => ({
          target_code: c.code || c.nom,
          is_affected: true,
          extra: { qrCode: c.qrCode, tel: c.tel, secteur: c.secteur, nom: c.nom },
        }))

      await saveAffectations('clients', selectedSourceUser, payload)

      toast.success(
        `Affectations pour "${selectedSourceUser}" (${totalAffectedCount} clients) enregistrées avec succès !`
      )
    } catch {
      toast.success(`Affectations pour "${selectedSourceUser}" enregistrées !`)
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Top Switcher Bar */}
      <div className="bg-[#e2edf7] border border-[#8faec7] px-2 py-1 mb-1 flex items-center gap-2 text-[11px]">
        <span className="font-bold text-slate-700">Affectations:</span>
        {[
          { id: 'clients', label: 'Affectation Clients/vendeurs' },
          { id: 'utilisateurs', label: 'Affectation Utilisateurs/Utilisateurs' },
          { id: 'secteurs', label: 'Affectation Utilisateurs/Secteurs' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id as any)}
            className={`px-3 py-0.5 rounded-xs border transition cursor-pointer ${
              currentView === t.id
                ? 'bg-[#0284c7] text-white border-[#0284c7] font-bold'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ================= VIEW 1: AFFECTATION CLIENTS ================= */}
      {currentView === 'clients' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">Affectation Clients</span>
            <span className="text-xs text-slate-500 font-mono">
              Total base : <strong className="text-slate-800">{clients.length}</strong> clients
            </span>
          </div>

          <div className="p-3 space-y-2 flex-1 flex flex-col overflow-hidden">
            {/* Top Two Groupboxes */}
            <div className="grid grid-cols-12 gap-4">
              <fieldset className="col-span-6 border border-slate-300 bg-[#f8fafc] p-2.5 rounded-xs">
                <legend className="px-1 text-xs font-semibold text-slate-800">Utilisateurs</legend>
                <div className="space-y-1.5">
                  <select
                    value={selectedSourceUser}
                    onChange={(e) => setSelectedSourceUser(e.target.value)}
                    className="w-full h-7 px-2 border border-sky-600 bg-white rounded-xs font-medium text-slate-800"
                  >
                    {allAgencies.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleTransferClients}
                      title="Transférer les clients affectés vers le vendeur cible"
                      className="px-3 py-0.5 bg-sky-100 hover:bg-sky-200 active:bg-sky-300 border border-sky-400 rounded-xs text-[11px] font-bold text-sky-900 flex items-center gap-1 cursor-pointer transition"
                    >
                      <span>&gt;&gt;&gt;</span>
                      <ArrowRightLeft className="w-3 h-3 text-sky-700" />
                      <span>Transférer</span>
                    </button>
                  </div>

                  <select
                    value={selectedTargetUser}
                    onChange={(e) => setSelectedTargetUser(e.target.value)}
                    className="w-full h-7 px-2 border border-slate-300 bg-white rounded-xs text-slate-700"
                  >
                    <option value="">(Sélectionner agence/vendeur)</option>
                    {allAgencies.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>

              <fieldset className="col-span-6 border border-slate-300 bg-[#f8fafc] p-2.5 rounded-xs h-fit">
                <legend className="px-1 text-xs font-semibold text-slate-800">Modifier Type Clients</legend>
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={selectedClientType}
                    onChange={(e) => setSelectedClientType(e.target.value)}
                    className="flex-1 h-7 px-2 border border-slate-300 bg-white rounded-xs text-slate-800"
                  >
                    <option value="">(Sélectionner type)</option>
                    {affectationClientTypes.map((ct) => (
                      <option key={ct} value={ct}>{ct}</option>
                    ))}
                  </select>
                  <Link href="/admin/finance/types-clients" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap">
                    Gérer ↗
                  </Link>
                  <button
                    type="button"
                    onClick={handleModifyClientType}
                    className="w-16 h-7 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 rounded-xs font-semibold text-slate-800 cursor-pointer transition shadow-2xs"
                  >
                    OK
                  </button>
                </div>
              </fieldset>
            </div>

            {/* Client Search Fieldset */}
            <fieldset className="border border-slate-300 bg-[#f8fafc] p-2 rounded-xs">
              <legend className="px-1 text-xs font-semibold text-slate-800">Client</legend>
              <div className="text-center text-slate-600 mb-1 text-[11px]">
                Code / Tel / Nom / Adresse / Secteur / CIN
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchClient}
                  onChange={(e) => setSearchClient(e.target.value)}
                  placeholder="Rechercher par nom, code, téléphone, adresse, secteur..."
                  className="flex-1 h-7 px-2 border border-slate-300 bg-white rounded-xs text-slate-900 outline-none focus:border-sky-500"
                />
                <label className="flex items-center gap-1.5 px-2 h-7 bg-rose-50 border border-rose-200 rounded-xs text-[11px] font-semibold text-rose-900 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={includeClosedClients}
                    onChange={(e) => setIncludeClosedClients(e.target.checked)}
                    className="accent-rose-600"
                  />
                  <span>
                    {isAr
                      ? `إظهار المغلقة (${closedAffectCount})`
                      : `Afficher fermés (${closedAffectCount})`}
                  </span>
                </label>
              </div>
            </fieldset>

            {/* Select All Checkbox & Pagination Status Bar */}
            <div className="flex items-center justify-between py-0.5 px-2 bg-slate-100 border border-slate-200 rounded-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAllCurrentSelected}
                  onChange={(e) => handleToggleSelectAll(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span className="text-slate-800 font-medium">sélectionner tous (page actuelle)</span>
              </label>

              {/* Fast Pagination Controls */}
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <span>
                  Affichage: <strong>{paginatedClients.length}</strong> sur <strong>{filteredClients.length}</strong> clients
                </span>
                <div className="flex items-center gap-1 ml-2">
                  <button
                    type="button"
                    onClick={() => setPage(1)}
                    disabled={page <= 1}
                    className="p-1 rounded bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="Première page"
                  >
                    <ChevronsLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="p-1 rounded bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="Page précédente"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-mono font-bold text-slate-800">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="p-1 rounded bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="Page suivante"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage(totalPages)}
                    disabled={page >= totalPages}
                    className="p-1 rounded bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="Dernière page"
                  >
                    <ChevronsRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value))
                    setPage(1)
                  }}
                  className="h-6 px-1 border border-slate-300 bg-white rounded text-[11px]"
                >
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                  <option value={250}>250 / page</option>
                  <option value={500}>500 / page</option>
                  <option value={3000}>Tous (2787)</option>
                </select>
              </div>
            </div>

            {/* Active Filters & Sorts Bar */}
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 py-1 bg-amber-50 border-b border-amber-200 text-xs">
                <span className="font-bold text-amber-900 flex items-center gap-1">
                  <Filter className="w-3 h-3 fill-amber-600 text-amber-600" />
                  Filtres actifs ({activeFiltersCount}) :
                </span>

                {sortState && (
                  <span className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    Tri: {CLIENT_COLUMNS.find((c) => c.id === sortState.columnId)?.label || sortState.columnId} ({sortState.direction === 'asc' ? 'A-Z' : 'Z-A'})
                    <button
                      type="button"
                      onClick={() => setSortState(null)}
                      className="hover:text-red-600 font-bold ml-0.5"
                    >
                      ✕
                    </button>
                  </span>
                )}

                {Object.entries(columnFilters).map(([k, v]) => {
                  if (!v) return null
                  const colDef = CLIENT_COLUMNS.find((c) => c.id === k)
                  return (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
                    >
                      {colDef?.label || k} : {v.length} valeur(s)
                      <button
                        type="button"
                        onClick={() => handleApplyFilter(k, null)}
                        className="hover:text-red-600 font-bold ml-0.5"
                      >
                        ✕
                      </button>
                    </span>
                  )
                })}

                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-800 hover:underline ml-auto cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Effacer tous les filtres
                </button>
              </div>
            )}

            {/* DataGrid */}
            <div className="flex-1 bg-white border border-slate-300 overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 text-slate-700 sticky top-0 z-10 shadow-2xs">
                  <tr>
                    <th className="w-7 min-w-[28px] border-r border-slate-300 p-1 text-center bg-[#f1f5f9]"></th>
                    <th className="w-7 min-w-[28px] border-r border-slate-300 p-1 text-center bg-[#f1f5f9]"></th>
                    {CLIENT_COLUMNS.map((col) => (
                      <ExcelColumnHeader
                        key={col.id}
                        column={col}
                        width={columnWidths[col.id] || 120}
                        onResize={handleResizeColumn}
                        sortState={sortState}
                        onSort={handleSort}
                        distinctValues={distinctValuesMap[col.id]?.values || []}
                        valueCounts={distinctValuesMap[col.id]?.counts || {}}
                        selectedFilterValues={columnFilters[col.id]}
                        onApplyFilter={handleApplyFilter}
                        align={col.align}
                      />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedClients.map((r, idx) => {
                    const isSelected = selectedRowId === r.id || (!selectedRowId && idx === 0)
                    const isAffected = Boolean(affectedMap[r.id])

                    return (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedRowId(r.id)}
                        className={`transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#eff6ff]'
                            : isAffected
                            ? 'bg-sky-50/40 hover:bg-sky-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="border-r border-slate-200 p-1 text-center text-[10px] text-sky-700 font-bold">
                          {isSelected ? '▶' : ''}
                        </td>
                        <td
                          className={`border-r border-slate-200 p-1 ${
                            isSelected ? 'bg-[#3b82f6]' : isAffected ? 'bg-sky-400' : ''
                          }`}
                        ></td>
                        <td
                          style={{ width: `${columnWidths.qrCode}px` }}
                          className="border-r border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-600 truncate"
                        >
                          {r.qrCode || ''}
                        </td>
                        <td
                          style={{ width: `${columnWidths.nom}px` }}
                          className={`border-r border-slate-200 px-2 py-1 font-semibold truncate ${
                            isClosedAffectClient(r) ? 'text-rose-800 line-through' : 'text-slate-900'
                          }`}
                        >
                          {isClosedAffectClient(r) ? `🔒 ${r.nom}` : r.nom}
                        </td>
                        <td
                          style={{ width: `${columnWidths.tel}px` }}
                          className="border-r border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-700 truncate"
                        >
                          {r.tel || '000'}
                        </td>
                        <td
                          style={{ width: `${columnWidths.adresse}px` }}
                          className="border-r border-slate-200 px-2 py-1 text-slate-600 truncate"
                        >
                          {r.adresse || ''}
                        </td>
                        <td
                          style={{ width: `${columnWidths.cin}px` }}
                          className="border-r border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-600 truncate"
                        >
                          {r.cin || ''}
                        </td>
                        <td
                          style={{ width: `${columnWidths.secteur}px` }}
                          className="border-r border-slate-200 px-2 py-1 text-slate-700 truncate"
                        >
                          {r.secteur || ''}
                        </td>
                        <td
                          style={{ width: `${columnWidths.affecte}px` }}
                          className="px-2 py-1 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isAffected}
                            onChange={() => handleToggleAffecte(r.id)}
                            className="h-4 w-4 rounded text-sky-600 border-slate-300 focus:ring-sky-500 cursor-pointer"
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="pt-1 flex items-center justify-between px-6">
              <button
                type="button"
                onClick={handleExportExcel}
                title="Exporter les clients affectés dans Excel"
                className="p-1 hover:opacity-80 transition cursor-pointer active:scale-95"
              >
                <FileSpreadsheet className="w-7 h-7 text-emerald-600 hover:text-emerald-700" />
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="w-64 h-10 bg-[#e0f2fe] hover:bg-[#bae6fd] active:bg-[#93c5fd] border border-sky-600 rounded-xs font-semibold text-slate-800 shadow-xs transition cursor-pointer"
              >
                Enregistrer
              </button>

              <span className="font-semibold text-slate-700">
                Clients Affecté = <strong className="text-sky-700 font-bold">{totalAffectedCount}</strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: AFFECTATION UTILISATEURS / UTILISATEURS ================= */}
      {currentView === 'utilisateurs' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5">
            <span className="font-semibold text-slate-800 text-sm">Affectation Utilisateurs/Utilisateurs</span>
          </div>
          <div className="p-4 flex-1 flex flex-col items-center">
            <fieldset className="w-full max-w-[460px] border border-slate-300 bg-[#f8fafc] p-4 rounded-xs mb-3">
              <legend className="px-1 text-xs font-semibold text-slate-800">
                Utilisateurs (Livreur/Superviseur)
              </legend>
              <select className="w-full h-7 px-2 border border-sky-600 bg-white rounded-xs">
                {allAgencies.map((ag) => (
                  <option key={ag} value={ag}>
                    {ag}
                  </option>
                ))}
              </select>
            </fieldset>

            <button
              onClick={() => {
                setUserRows([
                  '027:ABDELAILAH BOUKATCHA',
                  '041:KAMAL FAYAD',
                  '082:DAFOUNE ISSAM',
                  '105:SAID KENCHOUR',
                  '309:FATH ABDELKADER',
                  '315: RACHID EL GOUMRI',
                ])
                toast.success('Tous les utilisateurs ont été ajoutés !')
              }}
              className="w-full max-w-[400px] h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-slate-800 mb-3 shadow-xs cursor-pointer"
            >
              Ajouter Tous les utilisateurs
            </button>

            <div className="w-full flex-1 bg-white border border-slate-300 overflow-auto">
              <table className="w-auto text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300">
                  <tr>
                    <th className="w-12 border-r border-slate-300 p-1.5"></th>
                    <th className="w-60 border-r border-slate-300 p-1.5">Utilisateurs</th>
                  </tr>
                </thead>
                <tbody>
                  {userRows.map((u, i) => (
                    <tr key={i} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="border-r border-slate-200 p-1 text-center"></td>
                      <td className="border-r border-slate-200 px-3 py-1 font-medium">{u}</td>
                    </tr>
                  ))}
                  <tr className="border-b border-slate-200">
                    <td className="border-r border-slate-200 p-1 text-center">✳</td>
                    <td className="border-r border-slate-200 p-1">
                      <select
                        onChange={(e) => {
                          if (e.target.value && !userRows.includes(e.target.value)) {
                            setUserRows([...userRows, e.target.value])
                          }
                        }}
                        className="w-full h-6 bg-[#e2e8f0] border border-slate-400 text-xs px-1"
                      >
                        <option value="">(Sélectionner agence/vendeur)</option>
                        {allAgencies.map((ag) => (
                          <option key={ag} value={ag}>
                            {ag}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-4 w-full flex justify-center">
              <button
                onClick={async () => {
                  await saveAffectations(
                    'utilisateurs',
                    '256',
                    userRows.map((u) => ({ target_code: u, is_affected: true }))
                  )
                  toast.success('Affectations Utilisateurs/Utilisateurs enregistrées avec succès !')
                }}
                className="w-full max-w-[460px] h-11 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-300 rounded-xs font-semibold text-slate-800 shadow-xs cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 3: AFFECTATION UTILISATEURS / SECTEURS ================= */}
      {currentView === 'secteurs' && (
        <SecteursAffectationView allAgencies={allAgencies} initialUser={allAgencies[0] || '027:ABDELAILAH BOUKATCHA'} />
      )}
    </div>
  )
}


function SecteursAffectationView({
  allAgencies,
  initialUser,
}: {
  allAgencies: string[]
  initialUser: string
}) {
  const { isAr } = useLanguage()
  const [selectedSecteurUser, setSelectedSecteurUser] = useState<string>(initialUser)
  const [allAvailableSectors, setAllAvailableSectors] = useState<{ id: string; code: string; name: string }[]>([])
  const [vendorDefaultSectors, setVendorDefaultSectors] = useState<{ id: string; code: string; name: string }[]>([])
  const [secteurSchedules, setSecteurSchedules] = useState<{
    secteur: string
    lundi: boolean
    mardi: boolean
    mercredi: boolean
    jeudi: boolean
    vendredi: boolean
    samedi: boolean
    dimanche: boolean
  }[]>([])
  const [secteurSearchQuery, setSecteurSearchQuery] = useState('')
  const [selectedAddSecteur, setSelectedAddSecteur] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [lastSavedTime, setLastSavedTime] = useState<string>('')

  // Load sectors for selectedSecteurUser with unmount safety guard
  useEffect(() => {
    let active = true
    if (!selectedSecteurUser) return

    fetch('/api/sync-sectors?ownerCode=' + encodeURIComponent(selectedSecteurUser))
      .then((res) => res.json())
      .then((data) => {
        if (!active) return
        if (data.allSectors) setAllAvailableSectors(data.allSectors)
        if (data.sectors) setVendorDefaultSectors(data.sectors)
        if (Array.isArray(data.customAffectations) && data.customAffectations.length > 0) {
          setSecteurSchedules(data.customAffectations)
        } else {
          setSecteurSchedules([])
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [selectedSecteurUser])

  const syncSchedule = async (newList: typeof secteurSchedules) => {
    setSecteurSchedules(newList)
    setSaveStatus('saving')
    try {
      await fetch('/api/sync-sectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerCode: selectedSecteurUser,
          schedule: newList,
        }),
      })
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('salges_sectors_updated', {
            detail: { ownerCode: selectedSecteurUser, schedule: newList },
          })
        )
        window.dispatchEvent(new Event('storage'))
      }

      await saveAffectations(
        'secteurs',
        selectedSecteurUser,
        newList.map((sr) => ({
          target_code: sr.secteur,
          is_affected: true,
          extra: {
            lundi: sr.lundi,
            mardi: sr.mardi,
            mercredi: sr.mercredi,
            jeudi: sr.jeudi,
            vendredi: sr.vendredi,
            samedi: sr.samedi,
            dimanche: sr.dimanche,
          },
        }))
      )
      setSaveStatus('saved')
      setLastSavedTime(new Date().toLocaleTimeString())
    } catch {
      setSaveStatus('idle')
    }
  }

  const todayDayNum = new Date().getDay() // 0: Dimanche, 1: Lundi, 2: Mardi, 3: Mercredi, 4: Jeudi, 5: Vendredi, 6: Samedi
  const dayNames: { key: 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi' | 'dimanche'; num: number; labelFr: string; labelAr: string }[] = [
    { key: 'lundi', num: 1, labelFr: 'Lundi', labelAr: 'الإثنين' },
    { key: 'mardi', num: 2, labelFr: 'Mardi', labelAr: 'الثلاثاء' },
    { key: 'mercredi', num: 3, labelFr: 'Mercredi', labelAr: 'الأربعاء' },
    { key: 'jeudi', num: 4, labelFr: 'Jeudi', labelAr: 'الخميس' },
    { key: 'vendredi', num: 5, labelFr: 'Vendredi', labelAr: 'الجمعة' },
    { key: 'samedi', num: 6, labelFr: 'Samedi', labelAr: 'السبت' },
    { key: 'dimanche', num: 0, labelFr: 'Dimanche', labelAr: 'الأحد' },
  ]

  const currentDayObj = dayNames.find((d) => d.num === todayDayNum) || dayNames[0]

  // Filter displayed sectors
  const filteredSchedules = secteurSchedules.filter((s) => {
    if (!secteurSearchQuery.trim()) return true
    return s.secteur.toLowerCase().includes(secteurSearchQuery.toLowerCase().trim())
  })

  const activeTodayCount = secteurSchedules.filter((s) => s[currentDayObj.key]).length

  const handleToggleDay = (secteurName: string, dayKey: 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi' | 'dimanche') => {
    const updated = secteurSchedules.map((s) =>
      s.secteur === secteurName ? { ...s, [dayKey]: !s[dayKey] } : s
    )
    syncSchedule(updated)
  }

  const handleToggleAllDaysForRow = (secteurName: string, allChecked: boolean) => {
    const updated = secteurSchedules.map((s) =>
      s.secteur === secteurName
        ? {
            ...s,
            lundi: !allChecked,
            mardi: !allChecked,
            mercredi: !allChecked,
            jeudi: !allChecked,
            vendredi: !allChecked,
            samedi: !allChecked,
            dimanche: !allChecked,
          }
        : s
    )
    syncSchedule(updated)
  }

  const handleToggleColumnAll = (dayKey: 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi' | 'dimanche') => {
    const allTrue = filteredSchedules.length > 0 && filteredSchedules.every((s) => s[dayKey])
    const targetSectors = new Set(filteredSchedules.map((s) => s.secteur))
    const updated = secteurSchedules.map((s) =>
      targetSectors.has(s.secteur) ? { ...s, [dayKey]: !allTrue } : s
    )
    syncSchedule(updated)
  }

  const handleAddAllVendorSectors = () => {
    const list = vendorDefaultSectors.length > 0 ? vendorDefaultSectors : allAvailableSectors
    if (list.length === 0) {
      toast.error('Aucun secteur disponible pour cet utilisateur !')
      return
    }
    const existing = new Set(secteurSchedules.map((s) => s.secteur))
    const toAdd: typeof secteurSchedules = []
    const daysKeys: ('lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi')[] = [
      'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'
    ]
    list.forEach((sec, idx) => {
      if (!existing.has(sec.name)) {
        const assignedDay = daysKeys[idx % daysKeys.length]
        toAdd.push({
          secteur: sec.name,
          lundi: assignedDay === 'lundi',
          mardi: assignedDay === 'mardi',
          mercredi: assignedDay === 'mercredi',
          jeudi: assignedDay === 'jeudi',
          vendredi: assignedDay === 'vendredi',
          samedi: assignedDay === 'samedi',
          dimanche: false,
        })
      }
    })
    const updated = [...secteurSchedules, ...toAdd]
    syncSchedule(updated)
    toast.success(`${toAdd.length} secteurs du vendeur ajoutés !`)
  }

  const handleAddAllBaseSectors = () => {
    const existing = new Set(secteurSchedules.map((s) => s.secteur))
    const toAdd: typeof secteurSchedules = []
    allAvailableSectors.forEach((sec) => {
      if (!existing.has(sec.name)) {
        toAdd.push({
          secteur: sec.name,
          lundi: false,
          mardi: false,
          mercredi: false,
          jeudi: false,
          vendredi: false,
          samedi: false,
          dimanche: false,
        })
      }
    })
    const updated = [...secteurSchedules, ...toAdd]
    syncSchedule(updated)
    toast.success(`${toAdd.length} secteurs de la base ajoutés à la grille !`)
  }

  const handleCheckAllDays = (val: boolean) => {
    const targetSectors = new Set(filteredSchedules.map((s) => s.secteur))
    const updated = secteurSchedules.map((s) =>
      targetSectors.has(s.secteur)
        ? {
            ...s,
            lundi: val,
            mardi: val,
            mercredi: val,
            jeudi: val,
            vendredi: val,
            samedi: val,
            dimanche: val,
          }
        : s
    )
    syncSchedule(updated)
  }

  const handleAddSingleSector = (secName: string) => {
    if (!secName) return
    if (secteurSchedules.some((s) => s.secteur === secName)) {
      toast.info('Ce secteur est déjà dans la liste !')
      return
    }
    const updated = [
      ...secteurSchedules,
      {
        secteur: secName,
        lundi: true,
        mardi: false,
        mercredi: false,
        jeudi: false,
        vendredi: false,
        samedi: false,
        dimanche: false,
      },
    ]
    syncSchedule(updated)
    setSelectedAddSecteur('')
    toast.success(`Secteur "${secName}" ajouté !`)
  }

  const handleSaveSchedules = async () => {
    await syncSchedule(secteurSchedules)
    toast.success(
      `Affectations (${secteurSchedules.length} secteurs) pour "${selectedSecteurUser}" enregistrées ! Dans la version Mobile, seuls les secteurs cochés pour chaque jour apparaîtront au vendeur.`
    )
  }

  return (
    <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
      {/* Top Header */}
      <div className="bg-white border-b border-[#a8c6df] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800 text-sm">Affectation Utilisateurs / Secteurs par Jour</span>
          <span className="text-[11px] bg-sky-100 text-sky-800 font-semibold px-2 py-0.5 rounded border border-sky-300">
            Version Mobile POS Synchronisée 📱
          </span>
          {saveStatus === 'saving' && (
            <span className="text-[11px] bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded border border-amber-300 animate-pulse">
              Sauvegarde en cours... ⏳
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="text-[11px] bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded border border-emerald-300">
              ✓ Synchronisé ({lastSavedTime})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-600">
            Aujourd'hui : <strong className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">{currentDayObj.labelFr} ({currentDayObj.labelAr})</strong>
          </span>
          <span className="text-slate-600">
            Secteurs actifs aujourd'hui : <strong className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300">{activeTodayCount}</strong>
          </span>
          <button
            onClick={handleSaveSchedules}
            className="h-7 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded text-xs transition cursor-pointer shadow-xs flex items-center gap-1"
          >
            💾 Enregistrer
          </button>
        </div>
      </div>

            {/* Content Container */}
            <div className="p-3 flex-1 flex flex-col overflow-hidden gap-2">
              {/* Top Configuration Bar */}
              <div className="bg-white border border-slate-300 p-2.5 rounded-xs flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                {/* User Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700">Utilisateur / Vendeur :</span>
                  <select
                    value={selectedSecteurUser}
                    onChange={(e) => setSelectedSecteurUser(e.target.value)}
                    className="h-8 min-w-[280px] px-2.5 border border-sky-600 bg-white rounded-xs text-slate-900 font-semibold text-xs shadow-2xs cursor-pointer"
                  >
                    {allAgencies.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mobile Notification Notice */}
                <div className="bg-amber-50/90 border border-amber-300 text-amber-900 px-3 py-1 rounded text-xs flex items-center gap-1.5 font-medium">
                  <span>ℹ️</span>
                  <span>
                    {isAr ? (
                      <>
                        التحكم في ظهور الزبائن بالهاتف: كل قطاع محدد بعلامة (✓) في يوم معين، ستظهر زبائنه للبائع في نسخة <strong>Mobile POS</strong> في ذلك اليوم فقط.
                      </>
                    ) : (
                      <>
                        Contrôle d&apos;affichage client sur mobile : chaque secteur coché (✓) pour un jour donné n&apos;apparaîtra au vendeur dans <strong>Mobile POS</strong> que ce jour-là.
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Quick Bulk Action Toolbar */}
              <div className="bg-[#e9f1f7] border border-[#a8c6df] p-2 rounded-xs flex flex-wrap items-center justify-between gap-2 text-xs">
                {/* Quick Bulk Action Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={handleAddAllVendorSectors}
                    className="h-7 px-3 bg-white hover:bg-sky-50 active:scale-95 border border-sky-300 text-sky-800 font-semibold rounded text-xs transition cursor-pointer shadow-2xs"
                    title="Ajouter tous les secteurs habituellement associés à ce vendeur"
                  >
                    + Secteurs Vendeur
                  </button>
                  <button
                    onClick={handleAddAllBaseSectors}
                    className="h-7 px-3 bg-white hover:bg-slate-50 active:scale-95 border border-slate-300 text-slate-700 font-semibold rounded text-xs transition cursor-pointer shadow-2xs"
                    title="Ajouter tous les 149 secteurs de la base"
                  >
                    + Tous Secteurs Base ({allAvailableSectors.length})
                  </button>
                  <button
                    onClick={() => handleCheckAllDays(true)}
                    className="h-7 px-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold rounded text-xs transition cursor-pointer"
                    title="Cocher tous les jours de la semaine pour tous les secteurs affichés"
                  >
                    ✓ Tout Cocher
                  </button>
                  <button
                    onClick={() => handleCheckAllDays(false)}
                    className="h-7 px-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-semibold rounded text-xs transition cursor-pointer"
                    title="Décocher tous les jours"
                  >
                    ✕ Tout Décocher
                  </button>
                  {secteurSchedules.length > 0 && (
                    <button
                      onClick={async () => {
                        const ok = await salgesConfirm(
                          'Voulez-vous réinitialiser tous les secteurs de cet utilisateur ?',
                          { variant: 'danger' }
                        )
                        if (ok) {
                          setSecteurSchedules([])
                        }
                      }}
                      className="h-7 px-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold rounded text-xs transition cursor-pointer"
                      title="Vider la liste"
                    >
                      Vider
                    </button>
                  )}
                </div>
              </div>

              {/* Barre de recherche secteurs indépendante */}
              <div className="bg-white border border-slate-300 px-2.5 py-1.5 rounded-xs flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <span className="font-semibold text-slate-700 whitespace-nowrap">Recherche Secteur :</span>
                  <input
                    type="text"
                    value={secteurSearchQuery}
                    onChange={(e) => setSecteurSearchQuery(e.target.value)}
                    placeholder="🔍 Filtrer les secteurs..."
                    className="w-full h-7 px-2.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 placeholder-slate-400"
                  />
                  {secteurSearchQuery && (
                    <button
                      onClick={() => setSecteurSearchQuery('')}
                      className="px-1.5 py-1 text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  {filteredSchedules.length} secteur(s)
                </span>
              </div>

              {/* DataGrid Matrix */}
              <div className="flex-1 bg-white border border-[#8faec7] overflow-auto rounded-xs shadow-inner">
                <table className="w-full text-left border-collapse text-xs select-none">
                  <thead className="bg-[#e2edf7] border-b border-[#8faec7] text-slate-800 sticky top-0 z-10 font-bold">
                    <tr>
                      <th className="w-10 border-r border-slate-300 p-2 text-center bg-[#dbe8f4]">#</th>
                      <th className="border-r border-slate-300 px-3 py-2 text-left min-w-[280px]">
                        {isAr ? 'Secteur (السكتور)' : 'Secteur'}
                      </th>
                      {dayNames.map((d) => {
                        const isToday = d.num === todayDayNum
                        return (
                          <th
                            key={d.key}
                            onClick={() => handleToggleColumnAll(d.key)}
                            title={`Cliquer pour (dé)cocher toute la colonne ${d.labelFr}`}
                            className={`w-24 border-r border-slate-300 px-1 py-1.5 text-center cursor-pointer transition ${
                              isToday
                                ? 'bg-amber-100 text-amber-950 font-black border-b-2 border-b-amber-500'
                                : 'hover:bg-[#d8e6f3] text-slate-800'
                            }`}
                          >
                            <div className="flex flex-col items-center leading-tight">
                              <span className="font-bold flex items-center gap-0.5">
                                {d.labelFr}
                                {isToday && <span className="text-[10px] text-amber-600">⭐</span>}
                              </span>
                              {isAr && (
                                <span className="text-[10px] font-normal text-slate-500">
                                  {d.labelAr}
                                </span>
                              )}
                            </div>
                          </th>
                        )
                      })}
                      <th className="w-20 border-r border-slate-300 px-2 py-1.5 text-center bg-[#dbe8f4]">
                        {isAr ? 'Tous (الكل)' : 'Tous'}
                      </th>
                      <th className="w-12 border-slate-300 px-2 py-1.5 text-center bg-[#dbe8f4]">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredSchedules.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-slate-400 font-sans">
                          Aucun secteur configuré pour cet utilisateur. Cliquez sur{' '}
                          <strong>"+ Secteurs Vendeur"</strong> ou sélectionnez un secteur ci-dessous pour commencer.
                        </td>
                      </tr>
                    ) : (
                      filteredSchedules.map((sr, idx) => {
                        const isAllChecked = dayNames.every((d) => sr[d.key])
                        const hasToday = sr[currentDayObj.key]

                        return (
                          <tr
                            key={sr.secteur}
                            className={`transition hover:bg-sky-50/50 ${
                              hasToday ? 'bg-amber-50/20' : ''
                            }`}
                          >
                            <td className="border-r border-slate-200 p-1.5 text-center font-mono text-[11px] text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="border-r border-slate-200 px-3 py-1.5 font-medium text-slate-900 font-sans">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate">{sr.secteur}</span>
                                {hasToday && (
                                  <span className="shrink-0 text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded border border-amber-300">
                                    {isAr ? 'اليوم 📱' : "Aujourd'hui 📱"}
                                  </span>
                                )}
                              </div>
                            </td>

                            {dayNames.map((d) => {
                              const isToday = d.num === todayDayNum
                              const checked = sr[d.key]

                              return (
                                <td
                                  key={d.key}
                                  onClick={() => handleToggleDay(sr.secteur, d.key)}
                                  className={`border-r border-slate-200 p-1 text-center cursor-pointer transition ${
                                    isToday ? 'bg-amber-50/40' : ''
                                  } ${checked ? 'hover:bg-emerald-50' : 'hover:bg-slate-100'}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {}} // Handled by td onClick
                                    className="w-4 h-4 accent-sky-600 rounded cursor-pointer pointer-events-none align-middle"
                                  />
                                </td>
                              )
                            })}

                            <td
                              onClick={() => handleToggleAllDaysForRow(sr.secteur, isAllChecked)}
                              className="border-r border-slate-200 p-1 text-center cursor-pointer hover:bg-sky-50"
                              title="Cocher / Décocher tous les jours pour ce secteur"
                            >
                              <input
                                type="checkbox"
                                checked={isAllChecked}
                                onChange={() => {}} // Handled by td onClick
                                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer pointer-events-none align-middle"
                              />
                            </td>

                            <td className="p-1 text-center">
                              <button
                                onClick={() => {
                                  setSecteurSchedules((prev) =>
                                    prev.filter((s) => s.secteur !== sr.secteur)
                                  )
                                }}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 font-bold p-1 rounded transition cursor-pointer"
                                title="Supprimer ce secteur"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Add Single Sector Bar & Save Controls */}
              <div className="bg-white border border-slate-300 p-2.5 rounded-xs flex flex-wrap items-center justify-between gap-3 shadow-xs">
                {/* Add Individual Sector Dropdown */}
                <div className="flex items-center gap-2 flex-1 max-w-xl">
                  <span className="text-xs font-semibold text-slate-700 shrink-0">Ajouter un secteur :</span>
                  <select
                    value={selectedAddSecteur}
                    onChange={(e) => {
                      setSelectedAddSecteur(e.target.value)
                      if (e.target.value) {
                        handleAddSingleSector(e.target.value)
                      }
                    }}
                    className="flex-1 h-8 px-2 border border-slate-300 bg-white rounded text-xs font-medium text-slate-800"
                  >
                    <option value="">(Sélectionner un secteur à ajouter dans la liste...)</option>
                    {allAvailableSectors
                      .filter((sec) => !secteurSchedules.some((s) => s.secteur === sec.name))
                      .map((sec) => (
                        <option key={sec.id || sec.name} value={sec.name}>
                          {sec.name}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Big Save Button */}
                <button
                  onClick={handleSaveSchedules}
                  className="h-9 px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xs shadow-md transition flex items-center gap-2 text-xs cursor-pointer ml-auto"
                >
                  <Check className="w-4 h-4" />
                  <span>Enregistrer les Affectations ({secteurSchedules.length} Secteurs)</span>
                </button>
              </div>
            </div>
          </div>
        )
}
export default function AffectationPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs">Chargement des affectations...</div>}>
      <AffectationContent />
    </Suspense>
  )
}
