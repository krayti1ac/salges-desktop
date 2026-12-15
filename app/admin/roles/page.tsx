'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  User,
  Settings,
  Shield,
  Layout,
  Menu,
  ChevronDown,
  CheckCircle,
  XCircle,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'

import { useLanguage } from '@/lib/context/LanguageContext'
import { ROLE_PERMISSION_TEMPLATES, type MainSectionId } from '@/components/admin/SalgesDesktopShell'

type SectionVisibility = {
  [key: string]: boolean
}

const SIDEBAR_SECTIONS: { key: MainSectionId; label: string }[] = [
  { key: 'achats', label: isAr() ? 'الأشغال' : 'Purchases' },
  { key: 'ventes', label: isAr() ? 'المبيعات' : 'Sales' },
  { key: 'commandes', label: isAr() ? 'الطلبات' : 'Orders' },
  { key: 'stock', label: isAr() ? 'المخزون' : 'Stock' },
  { key: 'articles', label: isAr() ? 'المنتجات' : 'Articles' },
  { key: 'clients', label: isAr() ? 'الزبائن' : 'Clients' },
  { key: 'fournisseurs', label: isAr() ? 'الموردين' : 'Suppliers' },
  { key: 'vendeurs', label: isAr() ? 'الباعة' : 'Salespersons' },
  { key: 'objectifs', label: isAr() ? 'الأهداف' : 'Objectives' },
  { key: 'emballages-rendus', label: isAr() ? 'التغليف والإرجاع' : 'Packaging Returns' },
  { key: 'comptabilite', label: isAr() ? 'المحاسبة' : 'Accounting' },
  { key: 'outils', label: isAr() ? 'الأدوات' : 'Tools' },
  { key: 'situations', label: isAr() ? 'الحالات' : 'Situations' },
  { key: 'agences', label: isAr() ? 'الوكالات' : 'Agencies' },
  { key: 'utilisateurs', label: isAr() ? 'المستخدمين' : 'Users' },
]

function isAr(): boolean {
  // This will be evaluated at runtime; for now use a placeholder
  return false
}

export default function RolesManagementPage() {
  const [roles, setRoles] = useState<Record<string, SectionVisibility>>({})

  useEffect(() => {
    const initial: Record<string, SectionVisibility> = {}
    ROLE_PERMISSION_TEMPLATES.forEach((tpl) => {
      initial[tpl.id] = { ...tpl.sidebarVisibility }
    })
    setRoles(initial)
  }, [])

  const handleSectionChange = (
    roleId: string,
    sectionKey: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { checked } = event.target
    setRoles((prev) => ({
      ...prev,
      [roleId]: {
        ...prev[roleId],
        [sectionKey]: checked,
      },
    }))
  }

  const handleSave = async () => {
    try {
      // Dispatch event to update the global role state
      const roleIds = Object.keys(roles)
      roleIds.forEach((roleId) => {
        const roleTpl = ROLE_PERMISSION_TEMPLATES.find((t) => t.id === roleId)
        if (roleTpl) {
          roleTpl.sidebarVisibility = { ...roleTpl.sidebarVisibility, ...roles[roleId] }
        }
      })
      try {
        window.dispatchEvent(
          new CustomEvent('salges-role-change', {
            detail: { role: Object.keys(roles)[0] || 'admin', mode: 'smart' },
          })
        )
      } catch {}
      toast.success('إعدادات الشريط الجانبي تم حفظها بنجاح!')
    } catch (error) {
      toast.error('خطأ في حفظ الإعدادات')
      console.error(error)
    }
  }

  return (
    <div className="w-full font-sans select-none text-slate-800">
      <div className="max-w-7xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">
          {isAr() ? 'إدارة أذونات الشريط الجانبي' : 'Sidebar Permissions Management'}
        </h1>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {ROLE_PERMISSION_TEMPLATES.map((roleTpl) => (
              <div
                key={roleTpl.id}
                className={`rounded-lg border border-slate-200 bg-slate-50 p-4 hover:border-sky-300 transition`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium">
                    {roleTpl.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {roleTpl.id}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mb-3">
                  {isAr()
                    ? 'تحكم في أي أقسام تظهر في الشريط الجانبي لهذا الدور'
                    : 'Control which sections appear in the sidebar for this role'}
                </p>
                <div className="space-y-1">
                  {SIDEBAR_SECTIONS.map((section) => {
                    const isVisible = roles[roleTpl.id]?.[section.key] ?? roleTpl.sidebarVisibility[section.key]
                    return (
                      <label key={section.key} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isVisible}
                          onChange={(e) => handleSectionChange(roleTpl.id, section.key, e)}
                          className="h-4 w-4 rounded border-sky-600 text-sky-600"
                        />
                        <span className="text-sm {isAr() ? 'text-right' : 'text-left'}">
                          {section.label}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-slate-200 bg-[#f8fafc]">
            <button
              onClick={handleSave}
              className={`w-full py-2.5 px-6 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-700 transition flex items-center justify-center gap-2`}
            >
              <Save className="h-3.5 w-3.5" />
              {isAr() ? 'حفظ الإعدادات' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}