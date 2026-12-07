'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Home } from 'lucide-react'

const menuSections = [
  {
    label: 'Gestion',
    children: [
      { label: 'Tableau de Bord', href: '/admin' },
      { label: 'Utilisateurs', href: '/admin/users' },
      { label: 'Permissions', href: '/admin/permissions' },
      { label: 'Vendeurs', href: '/admin/sellers' },
      { label: 'Clients', href: '/admin/clients' },
    ],
  },
  {
    label: 'Ventes',
    children: [
      { label: 'Bons de Livraison', href: '/admin/sales' },
      { label: 'Facturations', href: '/admin/sales' },
      { label: 'Commandes', href: '/admin/orders' },
      { label: 'Retours', href: '/admin/exchanges' },
    ],
  },
  {
    label: 'Comptabilité',
    children: [
      { label: 'Clients & Dettes', href: '/admin/clients' },
      { label: 'Chèques', href: '/admin/cheques' },
      { label: 'Trésorerie', href: '/admin/finance' },
    ],
  },
  {
    label: 'Situations',
    children: [
      { label: 'Stock', href: '/admin/inventory' },
      { label: 'Rapports', href: '/admin/reports' },
      { label: 'Objectifs', href: '/admin/objectives' },
      { label: 'Commissions', href: '/admin/commissions' },
    ],
  },
  {
    label: 'Outils',
    children: [
      { label: 'Paramètres', href: '/admin/settings/agency' },
      { label: 'Catalogue', href: '/admin/products' },
      { label: 'Import Produits', href: '/admin/import' },
    ],
  },
]

export default function ClassicTopMenu() {
  const pathname = usePathname()

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  return (
    <div className="border-b border-border bg-slate-100">
      <div className="flex items-center justify-between px-4">
        <nav className="flex items-center gap-0">
          {menuSections.map((section) => (
            <div key={section.label} className="relative group">
              <button
                type="button"
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-colors"
              >
                {section.label}
              </button>
              <div className="absolute left-0 top-full z-50 hidden group-hover:block min-w-[200px] border border-border bg-white shadow-md py-1">
                {section.children.map((child) => {
                  const active = isActive(child.href)
                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      className={cn(
                        'block px-3 py-1.5 text-sm transition-colors',
                        active
                          ? 'bg-slate-100 text-slate-900 font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      {child.label}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <Link
          href="/"
          className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <Home className="h-3.5 w-3.5" />
          Retour Mobile
        </Link>
      </div>
    </div>
  )
}
