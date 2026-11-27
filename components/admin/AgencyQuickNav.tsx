'use client'

import Link from 'next/link'
import { Building2, Building, Shield, Settings } from 'lucide-react'

interface AgencyQuickNavProps {
  active: 'list' | 'details' | 'bl' | 'security'
}

const AGENCY_TABS = [
  {
    id: 'list' as const,
    label: 'Répertoire Agences & Dépôts',
    href: '/admin/finance/agences',
    icon: Building2,
  },
  {
    id: 'details' as const,
    label: 'Détails, Logos & Cachets',
    href: '/admin/agencies/details',
    icon: Building,
  },
  {
    id: 'bl' as const,
    label: 'En-têtes & Paramètres BL',
    href: '/admin/settings/agency',
    icon: Settings,
  },
  {
    id: 'security' as const,
    label: 'Paramètres Sécurité Agences',
    href: '/admin/settings/agences',
    icon: Shield,
  },
]

export default function AgencyQuickNav({ active }: AgencyQuickNavProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100/90 p-1.5 shadow-2xs print:hidden">
      {AGENCY_TABS.map((tab) => {
        const Icon = tab.icon
        const isActive = tab.id === active
        return (
          <Link
            key={tab.id}
            href={tab.href}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
              isActive
                ? 'bg-[#0284c7] text-white shadow-2xs'
                : 'bg-white text-slate-700 hover:bg-sky-50 hover:text-sky-800 border border-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </div>
  )
}
