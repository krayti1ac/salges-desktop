'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  ArrowUp,
  ArrowDown,
  Filter,
  Check,
  X,
  Search,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react'

export interface ColumnSortState {
  columnId: string
  direction: 'asc' | 'desc'
}

export interface ExcelColumnDef {
  id: string
  label: string
  width?: number
  minWidth?: number
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  filterable?: boolean
}

interface ExcelColumnHeaderProps {
  column: ExcelColumnDef
  width: number
  onResize: (columnId: string, newWidth: number) => void
  sortState: ColumnSortState | null
  onSort: (columnId: string) => void
  distinctValues?: string[]
  valueCounts?: Record<string, number>
  selectedFilterValues?: string[] | null
  onApplyFilter?: (columnId: string, values: string[] | null) => void
  align?: 'left' | 'center' | 'right'
  className?: string
}

export function ExcelColumnHeader({
  column,
  width,
  onResize,
  sortState,
  onSort,
  distinctValues = [],
  valueCounts = {},
  selectedFilterValues = null,
  onApplyFilter,
  align = 'left',
  className = '',
}: ExcelColumnHeaderProps) {
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterSearch, setFilterSearch] = useState('')
  const [tempSelected, setTempSelected] = useState<Set<string>>(() => {
    return selectedFilterValues ? new Set(selectedFilterValues) : new Set(distinctValues)
  })

  const popoverRef = useRef<HTMLDivElement | null>(null)
  const filterBtnRef = useRef<HTMLButtonElement | null>(null)

  const isCurrentSorted = sortState?.columnId === column.id
  const sortDirection = isCurrentSorted ? sortState?.direction : null
  const hasActiveFilter = selectedFilterValues !== null

  // Update tempSelected when popover opens or distinctValues changes
  useEffect(() => {
    if (filterOpen) {
      if (selectedFilterValues !== null) {
        setTempSelected(new Set(selectedFilterValues))
      } else {
        setTempSelected(new Set(distinctValues))
      }
      setFilterSearch('')
    }
  }, [filterOpen, selectedFilterValues, distinctValues])

  // Close filter popover on outside click
  useEffect(() => {
    if (!filterOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        filterBtnRef.current &&
        !filterBtnRef.current.contains(e.target as Node)
      ) {
        setFilterOpen(false)
      }
    }
    window.addEventListener('mousedown', handleClickOutside)
    return () => window.removeEventListener('mousedown', handleClickOutside)
  }, [filterOpen])

  // Column Resizing logic
  const handleMouseDownResize = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const startX = e.clientX
    const startWidth = width

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX
      const minW = column.minWidth || 50
      const newWidth = Math.max(minW, startWidth + delta)
      onResize(column.id, newWidth)
    }

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  // Filtered distinct values based on search
  const displayedDistinctValues = useMemo(() => {
    if (!filterSearch.trim()) return distinctValues
    const q = filterSearch.toLowerCase()
    return distinctValues.filter((v) => (v || '(Vide)').toLowerCase().includes(q))
  }, [distinctValues, filterSearch])

  const isSearchActive = filterSearch.trim().length > 0

  // Handle Search Input Change
  const handleSearchChange = (newSearch: string) => {
    setFilterSearch(newSearch)
    if (newSearch.trim()) {
      const q = newSearch.toLowerCase()
      const matching = distinctValues.filter((v) => (v || '(Vide)').toLowerCase().includes(q))
      // When searching, auto-select only matching items (Excel standard behavior)
      setTempSelected(new Set(matching))
    } else {
      // If search is cleared, reset selection to all distinct values
      setTempSelected(new Set(distinctValues))
    }
  }

  const isAllDisplayedSelected =
    displayedDistinctValues.length > 0 &&
    displayedDistinctValues.every((v) => tempSelected.has(v))

  const isAllSelected = distinctValues.length > 0 && tempSelected.size === distinctValues.length

  const handleToggleAll = () => {
    if (isSearchActive) {
      if (isAllDisplayedSelected) {
        // Uncheck all displayed search results
        setTempSelected((prev) => {
          const next = new Set(prev)
          displayedDistinctValues.forEach((v) => next.delete(v))
          return next
        })
      } else {
        // Check all displayed search results
        setTempSelected((prev) => {
          const next = new Set(prev)
          displayedDistinctValues.forEach((v) => next.add(v))
          return next
        })
      }
    } else {
      if (isAllSelected) {
        setTempSelected(new Set())
      } else {
        setTempSelected(new Set(distinctValues))
      }
    }
  }

  const handleToggleValue = (val: string) => {
    setTempSelected((prev) => {
      const next = new Set(prev)
      if (next.has(val)) {
        next.delete(val)
      } else {
        next.add(val)
      }
      return next
    })
  }

  const handleApplyFilter = () => {
    if (!onApplyFilter) return
    if (!isSearchActive && tempSelected.size === distinctValues.length) {
      onApplyFilter(column.id, null) // No filter (all selected)
    } else if (tempSelected.size === 0) {
      onApplyFilter(column.id, []) // Filter matches nothing
    } else {
      onApplyFilter(column.id, Array.from(tempSelected))
    }
    setFilterOpen(false)
  }

  const handleClearFilter = () => {
    if (onApplyFilter) {
      onApplyFilter(column.id, null)
    }
    setTempSelected(new Set(distinctValues))
    setFilterSearch('')
    setFilterOpen(false)
  }

  return (
    <th
      suppressHydrationWarning
      style={{ width: `${width}px`, minWidth: `${column.minWidth || 50}px` }}
      className={`relative select-none border-r border-slate-300 bg-[#f1f5f9] hover:bg-[#e2edf7] transition-colors p-0 text-slate-700 text-xs font-semibold ${className}`}
    >
      <div className="flex items-center justify-between h-full px-2 py-1.5 gap-1">
        {/* Clickable Header for AZ / ZA Sorting */}
        <button
          type="button"
          onClick={() => onSort(column.id)}
          title={`Cliquer pour trier ${column.label} (A-Z / Z-A)`}
          className={`flex items-center gap-1.5 flex-1 min-w-0 text-left font-semibold cursor-pointer truncate ${
            align === 'center'
              ? 'justify-center'
              : align === 'right'
              ? 'justify-end'
              : 'justify-start'
          }`}
        >
          <span className="truncate">{column.label}</span>

          {/* Sort Badge / Arrow */}
          {isCurrentSorted ? (
            <span
              className={`flex items-center gap-0.5 px-1 py-0.2 rounded text-[10px] font-bold ${
                sortDirection === 'asc'
                  ? 'bg-sky-100 text-sky-800'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              {sortDirection === 'asc' ? (
                <>
                  <ArrowUp className="w-3 h-3 shrink-0" />
                  <span className="text-[9px]">A-Z</span>
                </>
              ) : (
                <>
                  <ArrowDown className="w-3 h-3 shrink-0" />
                  <span className="text-[9px]">Z-A</span>
                </>
              )}
            </span>
          ) : (
            <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-40 text-slate-400 shrink-0" />
          )}
        </button>

        {/* Excel Filter Dropdown Button */}
        {column.filterable !== false && onApplyFilter && (
          <div className="relative shrink-0">
            <button
              ref={filterBtnRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setFilterOpen(!filterOpen)
              }}
              title={`Filtre Excel: ${column.label}`}
              className={`p-1 rounded transition cursor-pointer flex items-center justify-center ${
                hasActiveFilter
                  ? 'bg-amber-400 text-black shadow-xs font-bold'
                  : filterOpen
                  ? 'bg-slate-300 text-slate-900'
                  : 'text-slate-400 hover:text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Filter className={`w-3 h-3 ${hasActiveFilter ? 'fill-black' : ''}`} />
            </button>

            {/* Excel-Style Floating Filter Popover */}
            {filterOpen && (
              <div
                ref={popoverRef}
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 mt-1 w-64 rounded-md border border-slate-300 bg-white p-2 text-slate-800 shadow-xl z-50 font-sans text-xs text-left"
              >
                {/* Popover Header */}
                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200 font-bold text-slate-800">
                  <span className="truncate">Filtre Excel: {column.label}</span>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Sort Buttons inside Popover */}
                <div className="space-y-0.5 pb-1.5 mb-1.5 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortState?.columnId !== column.id || sortState.direction !== 'asc') {
                        onSort(column.id)
                      }
                      setFilterOpen(false)
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-100 text-[11px] font-medium"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-sky-600" />
                    <span>Trier de A à Z (Croissant)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (sortState?.columnId !== column.id || sortState.direction !== 'desc') {
                        onSort(column.id)
                        if (sortState?.direction !== 'asc') onSort(column.id)
                      }
                      setFilterOpen(false)
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-100 text-[11px] font-medium"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Trier de Z à A (Décroissant)</span>
                  </button>
                </div>

                {/* Search in values */}
                <div className="relative mb-1.5">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Rechercher..."
                    value={filterSearch}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleApplyFilter()
                      }
                    }}
                    className="w-full rounded border border-slate-300 bg-slate-50 pl-7 pr-2 py-1 text-[11px] outline-none focus:border-sky-500 focus:bg-white"
                  />
                </div>

                {/* Values Checkbox List */}
                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded p-1 space-y-1 bg-slate-50/50">
                  <label className="flex items-center gap-2 px-1 py-0.5 rounded hover:bg-slate-100 cursor-pointer font-bold text-[11px]">
                    <input
                      type="checkbox"
                      checked={isSearchActive ? isAllDisplayedSelected : isAllSelected}
                      onChange={handleToggleAll}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span>{isSearchActive ? '(Sélectionner tous les résultats)' : '(Sélectionner tout)'}</span>
                  </label>

                  {displayedDistinctValues.length === 0 ? (
                    <div className="p-2 text-center text-slate-400 text-[10px] italic">
                      Aucune valeur correspondante
                    </div>
                  ) : (
                    displayedDistinctValues.map((val) => {
                      const displayStr = val || '(Vide)'
                      const isChecked = tempSelected.has(val)
                      const count = valueCounts[val] || 0

                      return (
                        <label
                          key={val}
                          className="flex items-center justify-between gap-2 px-1 py-0.5 rounded hover:bg-slate-100 cursor-pointer text-[11px]"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleValue(val)}
                              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                            />
                            <span className="truncate">{displayStr}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {count}
                          </span>
                        </label>
                      )
                    })
                  )}
                </div>

                {/* Popover Action Buttons */}
                <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={handleClearFilter}
                    className="text-[10px] font-bold text-red-600 hover:underline"
                  >
                    Effacer filtre
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-100 text-[11px]"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyFilter}
                      className="px-2.5 py-0.5 rounded bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] shadow-2xs"
                    >
                      OK
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Draggable Resizer Handle */}
      <div
        onMouseDown={handleMouseDownResize}
        title="Glisser pour modifier la largeur de la colonne"
        className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-sky-500 active:bg-sky-600 z-20 group"
      >
        <div className="w-[1px] h-full bg-slate-300 mx-auto group-hover:bg-sky-500" />
      </div>
    </th>
  )
}

