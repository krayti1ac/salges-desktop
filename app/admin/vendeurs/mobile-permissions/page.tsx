'use client'

import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Smartphone,
  Search,
  X,
  Users,
} from 'lucide-react'
import {
  getAllSystemUsers,
  getUserAuthorizedAgenciesMap,
  getUserIdentifierVariants,
  getAllSystemAgencies,
  type SystemUser,
} from '@/lib/user-agencies'
import { getUsersForAdmin } from '@/lib/actions/admin'
import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

interface PermissionOptionItem {
  key: string
  label: string
  desc: string
  hasSearch?: boolean
  searchLabel?: string
  modalTarget?: string
  isRestriction?: boolean
  badge?: string
}

interface PermissionGroup {
  id: string
  title: string
  subtitle?: string
  isRestrictionGroup?: boolean
  items: PermissionOptionItem[]
}

const MOBILE_PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'mob-sales',
    title: 'عمليات البيع والمستندات',
    items: [
      {
        key: 'venteDirect',
        label: 'بيع مباشر',
        desc: 'الفوترة والتحصيل المباشر على الميدان',
      },
      {
        key: 'prevente',
        label: 'طلبية مسبقة',
        desc: 'تسجيل الطلبيات قبل الشحن',
      },
      {
        key: 'livraisonCmds',
        label: 'تسليم الطلبيات',
        desc: 'التحقق والتسليم للطلبيات المجهزة',
      },
      {
        key: 'avoir',
        label: 'إنشاء مردود / إرجاع',
        desc: 'السماح بإرجاع البضاعة والمردودات للعملاء',
      },
      {
        key: 'modifierCmds',
        label: 'تعديل الطلبيات',
        desc: 'تعديل الأسطر أو الكميات في الطلبية',
      },
    ],
  },
  {
    id: 'mob-payments',
    title: 'الدفعات، الائتمان والخصومات',
    items: [
      {
        key: 'reglement',
        label: 'تحصيل / تسوية',
        desc: 'تحصيل تسويات العملاء على الموبايل',
      },
      {
        key: 'credit',
        label: 'بيع بالتقسيط',
        desc: 'السماح بالمبيعات غير المسددة فوراً',
      },
      {
        key: 'modeReglement',
        label: 'شيك و effet تجاري',
        desc: 'قبول الدفع بالشيك أو الكمبيالة',
      },
      {
        key: 'remiseClient',
        label: 'خصم العميل',
        desc: 'تطبيق خصومات تجارية على العميل',
      },
    ],
  },
  {
    id: 'mob-clients',
    title: 'إدارة العملاء والخصوصية',
    items: [
      {
        key: 'ajClient',
        label: 'إضافة عميل',
        desc: 'إنشاء عملاء جدد من التطبيق',
      },
      {
        key: 'modifierClient',
        label: 'تعديل ملف العميل',
        desc: 'تحديث بيانات عميل قائم',
      },
      {
        key: 'cacherCA',
        label: 'إخفاء رقم المعاملات',
        desc: 'إخفاء إجمالي المبيعات المعروض على المحطة',
        isRestriction: true,
        badge: 'خصوصية',
      },
    ],
  },
  {
    id: 'mob-stock',
    title: 'المخزون، الحصص، المصاريف والإلغاء',
    items: [
      {
        key: 'affectationArticles',
        label: 'تخصيص المواد (موبايل)',
        desc: 'تحديد أو قائمة المواد المرئية على موبايل',
        hasSearch: true,
        searchLabel: 'المواد',
        modalTarget: 'usersQuotas',
      },
      {
        key: 'quotaCmds',
        label: 'حصة الطلبيات مفعلة',
        desc: 'تحديد الكميات المطلوبة لكل مادة',
        hasSearch: true,
        searchLabel: 'حصص',
        modalTarget: 'quotaCmds',
      },
      {
        key: 'changesMobile',
        label: 'استبدال / منتجات تالفة',
        desc: 'تسجيل الاستبدالات والمنتجات التالفة موبايل',
      },
      {
        key: 'saisirCharges',
        label: 'تسجيل مصاريف الطريق',
        desc: 'تسجيل البنزين والمصاريف والنفقات الميدانية',
      },
      {
        key: 'suppTicket',
        label: 'حذف تذكرة (بي 엘)',
        desc: 'إلغاء أو حذف تذكرة مصادق عليها',
        isRestriction: true,
        badge: 'حساسة',
      },
    ],
  },
]

function getSavedMobilePerms(user: string): Record<string, boolean> {
  const defaults: Record<string, boolean> = {
    suppTicket: true,
    credit: true,
    prevente: true,
    venteDirect: true,
    avoir: true,
    reglement: true,
    livraisonCmds: true,
    ajClient: true,
    modeReglement: true,
    remiseClient: true,
    cacherCA: true,
    modifierClient: true,
    affectationArticles: true,
    changesMobile: false,
    modifierCmds: true,
    saisirCharges: true,
    quotaCmds: false,
  }
  try {
    const variants = getUserIdentifierVariants(user)
    for (const v of variants) {
      const raw = safeLocalStorageGetItem('salges_user_mobile_perms_' + v)
      if (raw) {
        try {
          const parsed = JSON.parse(raw)
          if (parsed && typeof parsed === 'object') {
            return { ...defaults, ...parsed }
          }
        } catch {}
      }
    }
  } catch {}
  return defaults
}

export default function MobilePermissionsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [usersList, setUsersList] = useState<SystemUser[]>(getAllSystemUsers())
  const [selectedUser, setSelectedUser] = useState<string>(
    searchParams.get('user') || '088'
  )
  const [mobilePerms, setMobilePerms] = useState<Record<string, boolean>>(
    getSavedMobilePerms(selectedUser)
  )
  const [permSearchQuery, setPermSearchQuery] = useState('')
  const [mobileTab, setMobileTab] = useState<string>('all')
  const [selectedAgencyAuth, setSelectedAgencyAuth] = useState<string>(
    'جميع الوكالات'
  )
  const [authorizedAgencies, setAuthorizedAgencies] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getUsersForAdmin().then((dbUsers) => {
      if (dbUsers && dbUsers.length > 0) {
        setUsersList((prev) => {
          const names = new Set(prev.map((u) => u.username.toLowerCase()))
          const updated = [...prev]
          for (const d of dbUsers) {
            const code = d.seller_code || d.full_name
            if (code && !names.has(code.toLowerCase())) {
              updated.push({
                username: code,
                fullName: d.full_name,
                type: d.role === 'admin' ? 'ADMIN' : d.role === 'seller' ? 'VENDEUR' : 'OPERATEUR',
                defaultAgency: d.agency_name || (d.agency_code ? `${d.agency_code}:${d.agency_name}` : '027:ABDELAILAH BOUKATCHA'),
                role: d.role,
                sellerCode: d.seller_code || undefined,
                phone: d.phone || undefined,
              })
              names.add(code.toLowerCase())
            }
          }
          return updated
        })
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    try {
      const last = localStorage.getItem('salges_last_edited_user')
      if (last && !searchParams.get('user')) {
        setSelectedUser(last)
      }
    } catch {}
  }, [searchParams])

  useEffect(() => {
    const agMap = getUserAuthorizedAgenciesMap(selectedUser)
    setAuthorizedAgencies(agMap)
    setMobilePerms(getSavedMobilePerms(selectedUser))
    const validList = getAllSystemAgencies().filter((ag: string) => Boolean(agMap[ag]))
    if (validList.length === getAllSystemAgencies().length) {
      setSelectedAgencyAuth('جميع الوكالات')
    } else {
      setSelectedAgencyAuth(validList[0] || '027:ABDELAILAH BOUKATCHA')
    }
    fetch(`/api/sync-permissions?user=${encodeURIComponent(selectedUser)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const perms = json?.mobilePerms
        if (perms && typeof perms === 'object') {
          setMobilePerms((prev) => ({ ...prev, ...perms }))
          try {
            const variants = getUserIdentifierVariants(selectedUser)
            variants.forEach((v) => safeLocalStorageSetItem('salges_user_mobile_perms_' + v, JSON.stringify(perms)))
          } catch {}
        }
      })
      .catch(() => {})
  }, [selectedUser])

  const toggleMobile = useCallback((key: string) => {
    setMobilePerms((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const handleSetAllMobilePerms = useCallback((allow: boolean) => {
    setMobilePerms((prev) => {
      const next = { ...prev }
      Object.keys(next).forEach((k) => {
        next[k] = allow
      })
      return next
    })
  }, [])

  const handleToggleMobileGroup = useCallback((keys: string[]) => {
    setMobilePerms((prev) => {
      const allActive = keys.every((k) => Boolean(prev[k]))
      const next = { ...prev }
      keys.forEach((k) => {
        next[k] = !allActive
      })
      return next
    })
  }, [])

  const normalizedPermQuery = permSearchQuery.trim().toLowerCase()

  const totalMobileCount = Object.keys(mobilePerms).length
  const activeMobileCount = Object.values(mobilePerms).filter(Boolean).length

  const filterPermissionGroup = (group: PermissionGroup) => {
    if (!normalizedPermQuery) return group.items
    if (group.title.toLowerCase().includes(normalizedPermQuery)) return group.items
    return group.items.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedPermQuery) ||
        item.desc.toLowerCase().includes(normalizedPermQuery) ||
        item.key.toLowerCase().includes(normalizedPermQuery)
    )
  }

  const filteredMobileGroups = MOBILE_PERMISSION_GROUPS.map((group) => ({
    ...group,
    items: filterPermissionGroup(group),
  })).filter((group) => group.items.length > 0)

  const visibleMobileGroups =
    normalizedPermQuery || mobileTab === 'all'
      ? filteredMobileGroups
      : filteredMobileGroups.filter((g) => g.id === mobileTab)

  const authorizedAgenciesList = getAllSystemAgencies().filter((ag: string) => Boolean(authorizedAgencies[ag]))

  const renderPermissionRow = (
    item: PermissionOptionItem,
    isChecked: boolean,
    onToggle: (key: string) => void,
    isRestrictionGroup?: boolean
  ) => {
    const isWarn = Boolean(item.isRestriction || isRestrictionGroup)
    const rowTone = isChecked
      ? isWarn
        ? 'border-amber-300 bg-amber-50/90 text-amber-950 shadow-2xs'
        : 'border-sky-300 bg-sky-50/80 text-slate-900 shadow-2xs'
      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80'

    return (
      <div
        key={item.key}
        onClick={() => onToggle(item.key)}
        className={`flex items-start justify-between gap-2 rounded-md border px-2.5 py-2 cursor-pointer transition ${rowTone}`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <input
            type="checkbox"
            id={`mobile-${item.key}`}
            aria-label={item.label}
            checked={isChecked}
            onChange={() => onToggle(item.key)}
            onClick={(e) => e.stopPropagation()}
            className={`mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 cursor-pointer ${
              isWarn
                ? 'accent-amber-600 text-amber-600 focus:ring-amber-500'
                : 'accent-[#0284c7] text-sky-600 focus:ring-sky-500'
            }`}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] font-bold leading-snug">{item.label}</span>
              {item.badge && (
                <span
                  className={`inline-flex items-center rounded px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wide ${
                    item.badge === 'حساسة'
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </div>
            <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">{item.desc}</p>
          </div>
        </div>
        {item.hasSearch && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toast.info(`تكوين: ${item.searchLabel || item.label}`)
            }}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10px] font-bold shadow-2xs transition cursor-pointer active:scale-95"
            title={`تكوين ${item.searchLabel || item.label}`}
          >
            <Search className="h-3 w-3 stroke-[2.5]" />
            <span>{item.searchLabel || 'تكوين'}</span>
          </button>
        )}
      </div>
    )
  }

  const handleSave = async () => {
    setSaving(true)

    const variants = new Set(getUserIdentifierVariants(selectedUser))

    variants.forEach((v) => {
      try {
        safeLocalStorageSetItem('salges_user_agencies_' + v, JSON.stringify(authorizedAgencies))
        safeLocalStorageSetItem('salges_user_mobile_perms_' + v, JSON.stringify(mobilePerms))
      } catch {}
    })

    try {
      safeLocalStorageSetItem('salges_last_edited_user', selectedUser)
    } catch {}

    const syncMobilePermsPayload: Record<string, Record<string, boolean>> = {}
    variants.forEach((v) => {
      syncMobilePermsPayload[v] = mobilePerms
    })
    if (selectedUser) {
      syncMobilePermsPayload[selectedUser] = mobilePerms
    }

    try {
      await fetch('/api/sync-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobilePermissions: syncMobilePermsPayload,
          updatedBy: selectedUser,
        }),
      })
      window.dispatchEvent(
        new CustomEvent('salges_permissions_updated', {
          detail: { user: selectedUser, mobilePerms },
        })
      )
      toast.success(`تم حفظ أذواق الموبايل للمستخدم "${selectedUser}" بنجاح`)
    } catch {
      toast.error('خطأ في الشبكة أثناء حفظ الأذواق')
    }

    setSaving(false)
  }

  const sortedUsersList = useMemo(() => {
    return usersList.slice().sort((a, b) => {
      if (a.username.toLowerCase() === 'admin') return -1
      if (b.username.toLowerCase() === 'admin') return 1
      return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [usersList])

  return (
    <div className="w-full max-w-4xl mx-auto p-4 bg-[#f8fafc] text-slate-800">
      <div className="flex items-center gap-2 mb-3">
        <Link href="/admin" className="text-[11px] text-slate-500 hover:text-sky-600 underline underline-offset-2">
          {/* t: Back */}
          الرئيسية
        </Link>
        <span className="text-[10px] text-slate-400">/</span>
        <span className="text-xs font-bold text-slate-700">أذواق تطبيق الموبايل</span>
      </div>

      <div className="rounded-lg border border-slate-300 bg-white shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-sky-600" />
            <h2 className="text-xs font-extrabold text-slate-900">أذواق تطبيق الموبايل</h2>
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">
              {activeMobileCount}/{totalMobileCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={permSearchQuery}
                onChange={(e) => setPermSearchQuery(e.target.value)}
                placeholder="البحث عن صلاحية موبايل..."
                className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-sky-500"
              />
              {permSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPermSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={selectedAgencyAuth}
              onChange={(e) => setSelectedAgencyAuth(e.target.value)}
              className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs text-slate-800"
              title="الوكالة المستهدفة"
            >
              <option value="جميع الوكالات">جميع الوكالات</option>
              {authorizedAgenciesList.map((ag: string) => (
                <option key={ag} value={ag}>{ag}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleSetAllMobilePerms(true)}
              disabled={saving}
              className="px-2.5 py-1 rounded border border-sky-200 bg-white hover:bg-sky-100 text-sky-800 text-[11px] font-bold cursor-pointer transition disabled:opacity-50"
            >
              تحديد الكل
            </button>
            <button
              type="button"
              onClick={() => handleSetAllMobilePerms(false)}
              disabled={saving}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition disabled:opacity-50"
            >
              لا شيء
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileTab('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                mobileTab === 'all'
                  ? 'bg-[#0284c7] text-white border-[#0284c7]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
              }`}
            >
              الكل ({activeMobileCount}/{totalMobileCount})
            </button>
            {MOBILE_PERMISSION_GROUPS.map((g) => {
              const activeInG = g.items.filter((it) => Boolean(mobilePerms[it.key])).length
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setMobileTab(g.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                    mobileTab === g.id
                      ? 'bg-[#0284c7] text-white border-[#0284c7]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                  }`}
                >
                  {g.title} ({activeInG}/{g.items.length})
                </button>
              )
            })}
          </div>

          {visibleMobileGroups.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 italic">
              لا توجد أذواق موبايل עבור "{permSearchQuery}"
            </div>
          ) : (
            visibleMobileGroups.map((group) => {
              const groupKeys = group.items.map((it) => it.key)
              const activeInGroup = groupKeys.filter((k) => Boolean(mobilePerms[k])).length
              const allInGroupChecked = groupKeys.every((k) => Boolean(mobilePerms[k]))
              return (
                <div key={group.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                      {group.title} ({activeInGroup}/{group.items.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleMobileGroup(groupKeys)}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline cursor-pointer"
                    >
                      {allInGroupChecked ? 'إلغاء الكل' : 'تحديد الكل'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {group.items.map((item) =>
                      renderPermissionRow(
                        item,
                        Boolean(mobilePerms[item.key]),
                        toggleMobile,
                        group.isRestrictionGroup
                      )
                    )}
                  </div>
                </div>
              )
            })
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={router.push.bind(router, '/admin')}
              className="px-3 py-1.5 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-1.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ أذواق الموبايل'}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-2 text-[11px] text-slate-500">
        <Users className="h-3 w-3" />
        <span>مستخدم:</span>
        <select
          value={selectedUser}
          onChange={(e) => {
            setSelectedUser(e.target.value)
            router.push(`/admin/vendeurs/mobile-permissions?user=${encodeURIComponent(e.target.value)}`)
          }}
          className="bg-sky-50/50 border border-slate-300 rounded px-2 py-0.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 min-w-[180px]"
        >
          {sortedUsersList.map((u) => (
            <option key={u.username} value={u.username}>
              {u.username}{u.fullName && u.fullName !== u.username ? ` : ${u.fullName}` : ''} ({u.type})
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
