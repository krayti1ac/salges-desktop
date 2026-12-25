'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { getAllSystemAgencies, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { safeLocalStorageGetItem, safeLocalStorageSetItem, safeLocalStorageRemoveItem } from '@/lib/safe-storage'
import {
  mergeMenuTreeWithMaster,
  resolveScreenCrudFromMenuTree,
  SALGES_MENU_PERMISSIONS_TREE,
  type MenuItemNode,
} from '@/lib/menu-permissions-tree'
import {
  getDefaultSalgesRoles,
  getCachedSalgesRoles,
  setCachedSalgesRoles,
  mergeRolesWithDefaults,
  computeEffectivePermissionsForRoles,
  inferRoleIdFromLegacyPosType,
  type SalgesRoleDefinition,
} from '@/lib/salges-roles-engine'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  getSavedSmartRole,
  setSavedSmartRole,
  getSavedWorkspaceMode,
  setSavedWorkspaceMode,
  getSavedWorkspaceDensity,
  setSavedWorkspaceDensity,
  getTelegramAlerts,
  type SmartRoleId,
  type WorkspaceUiMode,
  type WorkspaceDensity,
} from '@/lib/smart-alerts'
import type { MainSectionId } from '@/lib/admin/desktop-shell-types'
import { SECTIONS } from '@/lib/admin/desktop-shell-menus'
import { AR_MENU_LABELS } from '@/lib/admin/desktop-shell-roles'
import {
  sectionContainsHref,
  resolveSectionFromPath,
  filterMenuSections,
  filterMenuTreeBySearch,
  resolveVisibleTopRoles,
} from '@/lib/admin/desktop-shell-utils'

export function useDesktopShellController() {
  const pathname = usePathname()
  const router = useRouter()
  const mainRef = useRef<HTMLDivElement>(null)
  const { language, setLanguage } = useLanguage()
  const isAr = language === 'ar'

  const [currentQuery, setCurrentQuery] = useState<string>('')
  const [activeSectionId, setActiveSectionId] = useState<MainSectionId>(() => resolveSectionFromPath(pathname))
  const [secondaryCollapsed, setSecondaryCollapsed] = useState<boolean>(false)
  const [searchScreenText, setSearchScreenText] = useState<string>('')
  const [currentTime, setCurrentTime] = useState<string>('')
  const [formattedToday, setFormattedToday] = useState<string>('')
  const [currentAgency, setCurrentAgency] = useState<string>('027:ABDELAILAH BOUKATCHA')
  const [changeAgencyModalOpen, setChangeAgencyModalOpen] = useState(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [tempAgencySelect, setTempAgencySelect] = useState('027:ABDELAILAH BOUKATCHA')
  const [availableAgenciesList, setAvailableAgenciesList] = useState<string[]>(ALL_SALGES_AGENCIES)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [activeSmartRole, setActiveSmartRole] = useState<SmartRoleId>('admin')
  const [definedRoles, setDefinedRoles] = useState<SalgesRoleDefinition[]>(() => getDefaultSalgesRoles())
  const [activeRoleId, setActiveRoleId] = useState<string>('admin')
  const [userAssignedRoles, setUserAssignedRoles] = useState<string[]>(['admin'])
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceUiMode>('classic')
  const [density, setDensity] = useState<WorkspaceDensity>('compact')
  const [focusMode, setFocusMode] = useState<boolean>(false)
  const [telegramAlertCount, setTelegramAlertCount] = useState<number>(4)
  const [activeUsername, setActiveUsername] = useState<string>('admin')
  const [activeUserCode, setActiveUserCode] = useState<string>('')
  const [userCardOpen, setUserCardOpen] = useState<boolean>(false)
  const [userMenuPermissions, setUserMenuPermissions] = useState<MenuItemNode[] | null>(null)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'v-direct-depot-hub': true,
    'pos-terminal-ventes-hub': true,
    'cmd-chargement-hub': true,
    'c-cloture-vendeur': true,
    'stk-inventaire-hub': true,
    'art-catalogue-hub': true,
  })

  useEffect(() => {
    setActiveSectionId((prev) => {
      const explicitResolved = resolveSectionFromPath(pathname, currentQuery)
      if (explicitResolved === 'pos') return 'pos'
      if (sectionContainsHref(SECTIONS, prev, pathname, currentQuery)) return prev
      return explicitResolved
    })
    setUserCardOpen(false)
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSecondaryCollapsed(true)
    }
  }, [pathname, currentQuery])

  useEffect(() => {
    if (typeof window === 'undefined') return
    let wasDesktop = window.innerWidth >= 1024
    const onResize = () => {
      const isNowDesktop = window.innerWidth >= 1024
      if (wasDesktop && !isNowDesktop) {
        setSecondaryCollapsed(true)
      }
      wasDesktop = isNowDesktop
    }
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        setSecondaryCollapsed(true)
      }
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onEscape)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onEscape)
    }
  }, [])

  useEffect(() => {
    const classClassic = 'ms-access-classic-shell'
    const classModern = 'ms-access-modern-shell'
    document.body.classList.remove(classClassic, classModern)
    document.body.classList.add(workspaceMode === 'classic' ? classClassic : classModern)
    return () => {
      document.body.classList.remove(classClassic, classModern)
    }
  }, [workspaceMode])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSecondaryCollapsed(true)
    }
    const savedAgency = safeLocalStorageGetItem('salges_active_agency_v1')
    if (savedAgency) {
      setCurrentAgency(savedAgency)
      setTempAgencySelect(savedAgency)
    }

    const loadPermissionsForActiveUser = async () => {
      const currentUser =
        (
          safeLocalStorageGetItem('salges_active_user') ||
          safeLocalStorageGetItem('salges_logged_user') ||
          'admin'
        ).trim() || 'admin'
      setActiveUsername(currentUser)

      try {
        const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('seller_session') : null
        if (stored) {
          const parsed = JSON.parse(stored)
          const seller = parsed?.seller
          if (seller?.seller_code) setActiveUserCode(String(seller.seller_code))
          else if (seller?.id) setActiveUserCode(String(seller.id))
        }
      } catch {}

      if (currentUser.toLowerCase() === 'admin') {
        setUserAssignedRoles(['admin'])
        setUserMenuPermissions(null)
        return
      }
      let resolvedRoleIds: string[] | null = null
      try {
        const [permRes, credRes] = await Promise.all([
          fetch(`/api/sync-permissions?user=${encodeURIComponent(currentUser)}`, { cache: 'no-store' }),
          fetch(`/api/sync-user-credentials?user=${encodeURIComponent(currentUser)}`, { cache: 'no-store' }),
        ])
        const permJson = permRes.ok ? await permRes.json() : null
        const credJson = credRes.ok ? await credRes.json() : null
        const credUser = credJson?.user
        const permSet = permJson?.settings
        if (Array.isArray(credUser?.assignedRoles) && credUser.assignedRoles.length > 0) {
          resolvedRoleIds = credUser.assignedRoles
        } else if (Array.isArray(permSet?.assignedRoles) && permSet.assignedRoles.length > 0) {
          resolvedRoleIds = permSet.assignedRoles
        } else if (credUser?.roleId) {
          resolvedRoleIds = [credUser.roleId]
        } else if (permSet?.roleId) {
          resolvedRoleIds = [permSet.roleId]
        } else {
          resolvedRoleIds = [inferRoleIdFromLegacyPosType(credUser?.type || permSet?.posType, credUser?.role)]
        }

        if (resolvedRoleIds && resolvedRoleIds.length > 0) {
          setUserAssignedRoles(resolvedRoleIds)
          try {
            safeLocalStorageSetItem('salges_user_roles_' + currentUser, JSON.stringify(resolvedRoleIds))
          } catch {}
        }

        if (Array.isArray(permJson?.menuTree)) {
          setUserMenuPermissions(mergeMenuTreeWithMaster(permJson.menuTree, SALGES_MENU_PERMISSIONS_TREE))
          return
        }
      } catch {}
      try {
        const localRoles = safeLocalStorageGetItem('salges_user_roles_' + currentUser)
        if (localRoles) {
          const parsedRoles = JSON.parse(localRoles)
          if (Array.isArray(parsedRoles) && parsedRoles.length > 0) setUserAssignedRoles(parsedRoles)
        }
        const localTree = safeLocalStorageGetItem('salges_user_menutree_' + currentUser)
        if (localTree) {
          const parsed = JSON.parse(localTree)
          if (Array.isArray(parsed)) {
            setUserMenuPermissions(mergeMenuTreeWithMaster(parsed, SALGES_MENU_PERMISSIONS_TREE))
            return
          }
        }
      } catch {}
      setUserMenuPermissions(null)
    }

    const loadDefinedRoles = async () => {
      setDefinedRoles(getCachedSalgesRoles())
      try {
        const res = await fetch('/api/sync-roles', { cache: 'no-store' })
        if (res.ok) {
          const json = await res.json()
          if (Array.isArray(json?.roles) && json.roles.length > 0) {
            const merged = mergeRolesWithDefaults(json.roles)
            setDefinedRoles(merged)
            setCachedSalgesRoles(merged, { silent: true })
          }
        }
      } catch {}
    }

    void loadDefinedRoles()
    void loadPermissionsForActiveUser()
    const syncAgenciesList = () => setAvailableAgenciesList(getAllSystemAgencies())
    const syncActiveAgency = () => {
      const latestAgency = safeLocalStorageGetItem('salges_active_agency_v1')
      if (latestAgency) {
        setCurrentAgency(latestAgency)
        setTempAgencySelect(latestAgency)
      }
    }
    syncAgenciesList()

    const onPermOrUserChange = () => {
      void loadPermissionsForActiveUser()
      syncAgenciesList()
    }
    const onStorageSync = () => {
      syncAgenciesList()
      syncActiveAgency()
      void loadPermissionsForActiveUser()
    }
    const onRolesUpdated = () => {
      setDefinedRoles(getCachedSalgesRoles())
    }
    window.addEventListener('salges_roles_updated', onRolesUpdated)
    window.addEventListener('salges_permissions_updated', onPermOrUserChange)
    window.addEventListener('salges-user-change', onPermOrUserChange)
    window.addEventListener('salges_users_updated', onPermOrUserChange)
    window.addEventListener('salges_agences_updated', syncAgenciesList)
    window.addEventListener('salges_user_agencies_updated', syncAgenciesList)
    window.addEventListener('salges-agency-change', syncActiveAgency)
    window.addEventListener('storage', onStorageSync)
    return () => {
      window.removeEventListener('salges_roles_updated', onRolesUpdated)
      window.removeEventListener('salges_permissions_updated', onPermOrUserChange)
      window.removeEventListener('salges-user-change', onPermOrUserChange)
      window.removeEventListener('salges_users_updated', onPermOrUserChange)
      window.removeEventListener('salges_agences_updated', syncAgenciesList)
      window.removeEventListener('salges_user_agencies_updated', syncAgenciesList)
      window.removeEventListener('salges-agency-change', syncActiveAgency)
      window.removeEventListener('storage', onStorageSync)
    }
  }, [])

  useEffect(() => {
    const now = new Date()
    setFormattedToday(
      now.toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    )
  }, [isAr])

  useEffect(() => {
    setActiveSmartRole(getSavedSmartRole())
    setWorkspaceMode(getSavedWorkspaceMode())
    setDensity(getSavedWorkspaceDensity())
    setTelegramAlertCount(getTelegramAlerts().length)

    const onRoleChange = (e: Event) => {
      const custom = e as CustomEvent<{ role?: SmartRoleId; mode?: WorkspaceUiMode }>
      if (custom.detail?.role) setActiveSmartRole(custom.detail.role)
      if (custom.detail?.mode) setWorkspaceMode(custom.detail.mode)
    }
    const onDensityChange = (e: Event) => {
      const custom = e as CustomEvent<{ density?: WorkspaceDensity }>
      if (custom.detail?.density) setDensity(custom.detail.density)
    }
    const onTelegramAlert = () => setTelegramAlertCount(getTelegramAlerts().length)
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((prev) => !prev)
      } else if (e.altKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault()
        setFocusMode((prev) => {
          const next = !prev
          if (next) setSecondaryCollapsed(true)
          return next
        })
      }
    }

    window.addEventListener('salges-role-change', onRoleChange)
    window.addEventListener('salges-density-change', onDensityChange)
    window.addEventListener('salges-telegram-alert', onTelegramAlert)
    window.addEventListener('keydown', onGlobalKeyDown)

    const updateTime = () => {
      const now = new Date()
      setCurrentTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
    }
    updateTime()
    const timer = setInterval(updateTime, 10000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('salges-role-change', onRoleChange)
      window.removeEventListener('salges-density-change', onDensityChange)
      window.removeEventListener('salges-telegram-alert', onTelegramAlert)
      window.removeEventListener('keydown', onGlobalKeyDown)
    }
  }, [])

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => (prev[id] ? {} : { [id]: true }))
  }, [])

  const handleAction = useCallback((actionName: string) => {
    if (actionName === 'openChangeAgency') {
      setTempAgencySelect(currentAgency)
      setChangeAgencyModalOpen(true)
    }
  }, [currentAgency])

  const handleConfirmChangeAgency = useCallback(() => {
    setCurrentAgency(tempAgencySelect)
    safeLocalStorageSetItem('salges_active_agency_v1', tempAgencySelect)
    window.dispatchEvent(new CustomEvent('salges-agency-change', { detail: { agency: tempAgencySelect } }))
    setChangeAgencyModalOpen(false)
    toast.success(isAr ? `تم تغيير وكالة SALGES : ${tempAgencySelect}` : `Agence SALGES changée avec succès : ${tempAgencySelect}`)
  }, [tempAgencySelect, isAr])

  const handleToggleWorkspaceMode = useCallback(() => {
    const next: WorkspaceUiMode = workspaceMode === 'smart' ? 'classic' : 'smart'
    setWorkspaceMode(next)
    setSavedWorkspaceMode(next)
    toast.info(
      next === 'smart'
        ? isAr ? 'SALGES — تم تفعيل الواجهة العصرية الحديثة (Style Moderne)' : 'SALGES — Style Moderne activé (Interface épurée & dynamique)'
        : isAr ? 'SALGES — تم تفعيل النمط المكتبي الكلاسيكي' : 'SALGES — Mode Desktop Classique activé (Interface dense multi-fenêtres)'
    )
  }, [workspaceMode, isAr])

  const handleToggleDensity = useCallback(() => {
    const next: WorkspaceDensity = density === 'compact' ? 'comfortable' : 'compact'
    setDensity(next)
    setSavedWorkspaceDensity(next)
  }, [density])

  const handleToggleFocusMode = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev
      if (next) setSecondaryCollapsed(true)
      return next
    })
  }, [])

  const handleCloseProgram = useCallback(() => {
    try {
      safeLocalStorageRemoveItem('salges_active_user')
      safeLocalStorageRemoveItem('salges_logged_user')
      safeLocalStorageRemoveItem('salges_active_agency_v1')
      safeLocalStorageRemoveItem('salges_user_menutree_' + activeUsername)
    } catch {}
    try { window.close() } catch {}
    try { router.push('/admin/login') } catch {}
  }, [activeUsername, router])

  const handleConfirmLogout = useCallback(async () => {
    setIsLoggingOut(true)
    try {
      safeLocalStorageRemoveItem('salges_active_user')
      safeLocalStorageRemoveItem('salges_logged_user')
      safeLocalStorageRemoveItem('salges_active_agency_v1')
      safeLocalStorageRemoveItem('salges_user_menutree_' + activeUsername)
      safeLocalStorageRemoveItem('seller_session')
    } catch {}
    setLogoutConfirmOpen(false)
    setIsLoggingOut(false)
    try { router.replace('/admin/login') } catch {}
  }, [activeUsername, router])

  const isAdminAccount = useMemo(
    () => activeUsername.trim().toLowerCase() === 'admin' || userAssignedRoles.includes('admin'),
    [activeUsername, userAssignedRoles]
  )

  const visibleTopRoles = useMemo(
    () => resolveVisibleTopRoles(definedRoles, isAdminAccount, userAssignedRoles),
    [definedRoles, isAdminAccount, userAssignedRoles]
  )

  useEffect(() => {
    if (!visibleTopRoles.length) return
    const currentVisible = visibleTopRoles.find((r) => r.id === activeRoleId)
    if (!currentVisible) {
      const first = visibleTopRoles[0]
      setActiveRoleId(first.id)
      setActiveSmartRole(first.workspaceCockpit)
    }
  }, [visibleTopRoles, activeRoleId])

  const activeRoleDef = useMemo(() => {
    const fallback = isAdminAccount
      ? definedRoles[0]
      : definedRoles.find((r) => r.id === 'magasinier') || definedRoles.find((r) => r.id !== 'admin') || definedRoles[0]
    return definedRoles.find((r) => r.id === activeRoleId) || visibleTopRoles[0] || fallback
  }, [definedRoles, activeRoleId, visibleTopRoles, isAdminAccount])

  const effectiveUserRoleResult = useMemo(() => {
    if (isAdminAccount && activeRoleDef) {
      return computeEffectivePermissionsForRoles([activeRoleDef.id], definedRoles)
    }
    return computeEffectivePermissionsForRoles(userAssignedRoles, definedRoles)
  }, [isAdminAccount, activeRoleDef, userAssignedRoles, definedRoles])

  const effectiveMenuTree = useMemo(() => {
    if (isAdminAccount && activeRoleDef) return activeRoleDef.menuTree
    if (userMenuPermissions && userMenuPermissions.length > 0) return userMenuPermissions
    return effectiveUserRoleResult.menuTree
  }, [isAdminAccount, activeRoleDef, userMenuPermissions, effectiveUserRoleResult])

  const currentScreenCrud = useMemo(() => {
    const effectiveUserForGuard = isAdminAccount && activeRoleDef?.id === 'admin' ? 'admin' : activeUsername
    return resolveScreenCrudFromMenuTree(effectiveMenuTree, pathname, currentQuery, effectiveUserForGuard)
  }, [isAdminAccount, activeRoleDef, activeUsername, effectiveMenuTree, pathname, currentQuery])

  const activeRoleDisplayLabel = useMemo(() => {
    if (!activeRoleDef) return 'SALGES Admin'
    return isAr ? activeRoleDef.nameAr || activeRoleDef.name : activeRoleDef.name
  }, [activeRoleDef, isAr])

  const handleSelectSalgesRole = useCallback((roleDef: SalgesRoleDefinition) => {
    if (roleDef.id === 'vendeur_pda') {
      router.push('/sales/new')
      return
    }
    setActiveRoleId(roleDef.id)
    setActiveSmartRole(roleDef.workspaceCockpit)
    setWorkspaceMode('smart')
    setSavedWorkspaceMode('smart')
    setSavedSmartRole(roleDef.workspaceCockpit)
    if (pathname !== '/admin') router.push('/admin')
  }, [pathname, router])

  const localizedSections = useMemo(
    () =>
      filterMenuSections({
        sections: SECTIONS,
        allowedSections: effectiveUserRoleResult.allowedSections || [],
        menuTree: effectiveMenuTree,
        isBypassAdmin: isAdminAccount && activeRoleDef?.id === 'admin',
        activeUsername,
        isAr,
        arLabels: AR_MENU_LABELS,
      }),
    [isAr, effectiveUserRoleResult, effectiveMenuTree, isAdminAccount, activeRoleDef, activeUsername]
  )

  const currentSection = useMemo(
    () => localizedSections.find((s) => s.id === activeSectionId) || localizedSections[0] || undefined,
    [activeSectionId, localizedSections]
  )

  const filteredItems = useMemo(
    () => filterMenuTreeBySearch(currentSection?.items || [], searchScreenText),
    [currentSection, searchScreenText]
  )

  return {
    pathname,
    mainRef,
    isAr,
    setLanguage,
    currentQuery,
    setCurrentQuery,
    activeSectionId,
    setActiveSectionId,
    secondaryCollapsed,
    setSecondaryCollapsed,
    searchScreenText,
    setSearchScreenText,
    currentTime,
    formattedToday,
    currentAgency,
    setCurrentAgency,
    changeAgencyModalOpen,
    setChangeAgencyModalOpen,
    logoutConfirmOpen,
    setLogoutConfirmOpen,
    isLoggingOut,
    setIsLoggingOut,
    tempAgencySelect,
    setTempAgencySelect,
    availableAgenciesList,
    commandPaletteOpen,
    setCommandPaletteOpen,
    activeSmartRole,
    visibleTopRoles,
    activeRoleDef,
    workspaceMode,
    density,
    focusMode,
    telegramAlertCount,
    activeUsername,
    activeUserCode,
    userCardOpen,
    setUserCardOpen,
    expandedIds,
    localizedSections,
    currentSection,
    filteredItems,
    currentScreenCrud,
    activeRoleDisplayLabel,
    toggleExpand,
    handleAction,
    handleConfirmChangeAgency,
    handleToggleWorkspaceMode,
    handleToggleDensity,
    handleToggleFocusMode,
    handleCloseProgram,
    handleConfirmLogout,
    handleSelectSalgesRole,
  }
}
