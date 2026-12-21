'use client'

import React from 'react'
import { Building2, Search, X } from 'lucide-react'

interface AgencyCheckboxCardProps {
  agency: string
  isChecked: boolean
  onToggle: (ag: string) => void
}

const AgencyCheckboxCard = React.memo(function AgencyCheckboxCard({
  agency,
  isChecked,
  onToggle,
}: AgencyCheckboxCardProps) {
  return (
    <div
      onClick={() => onToggle(agency)}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-md border cursor-pointer transition ${
        isChecked
          ? 'border-sky-300 bg-sky-50/90 text-sky-950 font-semibold shadow-2xs'
          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
      }`}
    >
      <input
        type="checkbox"
        aria-label={agency}
        checked={isChecked}
        onChange={() => onToggle(agency)}
        onClick={(e) => e.stopPropagation()}
        className="h-4 w-4 rounded border-slate-300 accent-[#0284c7] text-sky-600 cursor-pointer shrink-0"
      />
      <span className="text-[11.5px] font-mono truncate">{agency}</span>
    </div>
  )
})

export interface UserAgenciesTabProps {
  selectedUser: string
  activeAgenciesCount: number
  totalAgenciesCount: number
  agencySearchQuery: string
  onAgencySearchChange: (val: string) => void
  filteredAgenciesOptions: string[]
  authorizedAgencies: Record<string, boolean>
  onToggleAgency: (ag: string) => void
  onSelectAllAgencies: (allow: boolean) => void
}

export const UserAgenciesTab = React.memo(function UserAgenciesTab({
  selectedUser,
  activeAgenciesCount,
  totalAgenciesCount,
  agencySearchQuery,
  onAgencySearchChange,
  filteredAgenciesOptions,
  authorizedAgencies,
  onToggleAgency,
  onSelectAllAgencies,
}: UserAgenciesTabProps) {
  return (
    <div className="p-4 bg-[#f8fafc] text-xs">
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Building2 className="h-4 w-4 text-sky-600" />
            <span>Agences Autorisées pour {selectedUser}</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">
              {activeAgenciesCount}/{totalAgenciesCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px]">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={agencySearchQuery}
                onChange={(e) => onAgencySearchChange(e.target.value)}
                placeholder="Filtrer les agences..."
                className="w-full pl-8 pr-6 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-sky-500"
              />
              {agencySearchQuery && (
                <button
                  type="button"
                  onClick={() => onAgencySearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectAllAgencies(true)}
              className="px-2.5 py-1 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-bold cursor-pointer transition"
            >
              Tout cocher
            </button>
            <button
              type="button"
              onClick={() => onSelectAllAgencies(false)}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
            >
              Aucun
            </button>
          </div>
        </div>

        <div className="p-4">
          {filteredAgenciesOptions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 italic">
              Aucune agence ne correspond à &quot;{agencySearchQuery}&quot;
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {filteredAgenciesOptions.map((ag: string) => (
                <AgencyCheckboxCard
                  key={ag}
                  agency={ag}
                  isChecked={Boolean(authorizedAgencies[ag])}
                  onToggle={onToggleAgency}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
})
