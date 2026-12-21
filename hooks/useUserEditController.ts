'use client'

import { useState, useMemo, useEffect, useCallback, useDeferredValue } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

import {
  getUserAuthorizedAgenciesMap,
  saveUserAuthorizedAgencies,
  getUserIdentifierVariants,
  getAllSystemAgencies,
  getAllSystemUsers,
  type SystemUser,
} from '@/lib/user-agencies'
import { getUsersForAdmin } from '@/lib/actions/admin'
import {
  type MenuItemNode,
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  mergeMenuTreeWithMaster,
  toggleNodeCrud,
  setAllMenuPermissions,
  applyRoleMenuTemplate,
  type CrudPermAction,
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
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import {
  useLiveAgencies,
  useLiveArticles,
  useLiveClientTypes,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  USERS_STORAGE_KEY,
  FALLBACK_CLIENT_TYPE_OPTIONS,
  FALLBACK_FAMILY_OPTIONS,
  DEFAULT_MOBILE_PERMS,
  DEFAULT_DESKTOP_PERMS,
  DEFAULT_QUOTA_ARTICLES,
  DEFAULT_CLIENT_TYPES,
  DEFAULT_BANQUES,
  DEFAULT_CAISSES,
  MOBILE_PERMISSION_GROUPS,
  DESKTOP_PERMISSION_GROUPS,
  resolveInitialUsersHubTab,
  validatePasswordPair,
  resolveLeastPrivilegeRoleIds,
  resolveAccountSystemRole,
  normalizeAgencySelection,
  setAllAgenciesSelection,
  setAllPermissionsFlag,
  togglePermissionGroupFlags,
  filterPermissionGroups,
  sortUsersForAdmin,
  filterUsersTable,
  findUserDuplicates,
  buildQuotaCommandesFromArticles,
  recomputeQuotaCommandeRow,
  getRoleTemplatePreset,
  type UsersHubTab,
  type RoleTemplateId,
  type PermissionModalTarget,
  type CaisseAuthItem,
  type BanqueAuthItem,
  type ClientTypeAuthItem,
  type QuotaCommandeItem,
  type QuotaArticleItem,
} from '@/lib/users/user-edit-utils'

export function useUserEditController() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isAr } = useLanguage()

  const initialTab = searchParams.get('tab')
  const [activeHubTab, setActiveHubTab] = useState<UsersHubTab>(() =>
    resolveInitialUsersHubTab(initialTab)
  )
  const [showUsersListView, setShowUsersListView] = useState<boolean>(
    searchParams.get('mode') === 'liste'
  )
  const [usersTableSearch, setUsersTableSearch] = useState<string>('')
  const deferredUsersTableSearch = useDeferredValue(usersTableSearch)
  const [usersRoleFilter, setUsersRoleFilter] = useState<string>('ALL')

  const [usersList, setUsersList] = useState<SystemUser[]>(() => getAllSystemUsers())
  const liveAgencies = useLiveAgencies()
  const { families: liveFamilies } = useLiveArticles()
  const liveClientTypes = useLiveClientTypes(true)

  const systemAgencies = useMemo(
    () => getAllSystemAgencies(),
    // Re-evaluate when live agencies change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveAgencies.allAgencies]
  )

  const liveClientTypeOptions = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.code || ct.nom),
        FALLBACK_CLIENT_TYPE_OPTIONS
      ),
    [liveClientTypes]
  )

  const liveAgenciesOptions = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, systemAgencies),
    [liveAgencies.allAgencies, systemAgencies]
  )

  const liveFamilyOptions = useMemo(
    () => mergeStringOptions(liveFamilies, FALLBACK_FAMILY_OPTIONS),
    [liveFamilies]
  )

  // Hydrate users from localStorage + Supabase admin action
  useEffect(() => {
    setUsersList(getAllSystemUsers())
    getUsersForAdmin()
      .then((dbUsers) => {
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
                  type:
                    d.role === 'admin'
                      ? 'ADMIN'
                      : d.role === 'seller'
                      ? 'VENDEUR'
                      : 'OPERATEUR',
                  defaultAgency:
                    d.agency_name ||
                    (d.agency_code ? `${d.agency_code}:${d.agency_name}` : '027:ABDELAILAH BOUKATCHA'),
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
      })
      .catch(() => {})
  }, [])

  const initialUserFromUrl = searchParams.get('user')
  const [selectedUser, setSelectedUser] = useState<string>(initialUserFromUrl || '088')
  const [username, setUsername] = useState<string>(initialUserFromUrl || '088')

  useEffect(() => {
    if (!initialUserFromUrl) {
      try {
        const last = localStorage.getItem('salges_last_edited_user')
        if (last) {
          setSelectedUser(last)
          setUsername(last)
        }
      } catch {}
    }
  }, [initialUserFromUrl])

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [hasSavedPassword, setHasSavedPassword] = useState(false)
  const [clientTypeDefault, setClientTypeDefault] = useState('')
  const [agencyCmds, setAgencyCmds] = useState('')
  const [transferLimit, setTransferLimit] = useState('-1')
  const [quotaChangeLimit, setQuotaChangeLimit] = useState('350')
  const [activeTemplate, setActiveTemplate] = useState<string>('ADMIN')
  const [definedRoles, setDefinedRoles] = useState<SalgesRoleDefinition[]>(() =>
    getDefaultSalgesRoles()
  )
  const [assignedRoles, setAssignedRoles] = useState<string[]>(['admin'])
  const [usersRoleMap, setUsersRoleMap] = useState<Record<string, string[]>>({})
  const [rfid, setRfid] = useState('')
  const [posType, setPosType] = useState('VENDEUR')
  const [prixType, setPrixType] = useState('-1')
  const [selectedAgencyAuth, setSelectedAgencyAuth] = useState('Toutes les agences')

  // Search & sub-tab states
  const [permSearchQuery, setPermSearchQuery] = useState('')
  const deferredPermSearchQuery = useDeferredValue(permSearchQuery)
  const [mobileTab, setMobileTab] = useState<string>('all')
  const [desktopTab, setDesktopTab] = useState<string>('all')
  const [agencySearchQuery, setAgencySearchQuery] = useState('')
  const deferredAgencySearchQuery = useDeferredValue(agencySearchQuery)

  // Menu Tree state
  const [menuTree, setMenuTree] = useState<MenuItemNode[]>(() =>
    cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE)
  )
  const [selectedL1, setSelectedL1] = useState<string>('gestion')
  const [selectedL2, setSelectedL2] = useState<string>('g-cockpit')
  const [allowAllMenus, setAllowAllMenus] = useState(true)

  // Authorized Agencies state
  const [authorizedAgencies, setAuthorizedAgencies] = useState<Record<string, boolean>>(() =>
    getUserAuthorizedAgenciesMap(selectedUser)
  )

  // Mobile & Desktop Permissions state
  const [mobilePerms, setMobilePerms] = useState<Record<string, boolean>>(() => ({
    ...DEFAULT_MOBILE_PERMS,
  }))
  const [desktopPerms, setDesktopPerms] = useState<Record<string, boolean>>(() => ({
    ...DEFAULT_DESKTOP_PERMS,
  }))
  const [saving, setSaving] = useState(false)

  // Load dynamic SALGES roles defined in /admin/roles (anti-loop: silent cache update + no refetch in event handler)
  useEffect(() => {
    setDefinedRoles(getCachedSalgesRoles())
    const fetchRoles = () => {
      fetch('/api/sync-roles', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (Array.isArray(json?.roles) && json.roles.length > 0) {
            const merged = mergeRolesWithDefaults(json.roles)
            setDefinedRoles(merged)
            setCachedSalgesRoles(merged, { silent: true })
          }
        })
        .catch(() => {})
    }
    fetchRoles()
    const onRolesUpdated = () => {
      setDefinedRoles(getCachedSalgesRoles())
    }
    window.addEventListener('salges_roles_updated', onRolesUpdated)
    return () => window.removeEventListener('salges_roles_updated', onRolesUpdated)
  }, [])

  // Sync user list, assigned SALGES roles & saved password indicator from shared server/Blob store
  useEffect(() => {
    setPassword('')
    setConfirmPassword('')
    let cancelled = false
    Promise.all([
      fetch(`/api/sync-user-credentials?user=${encodeURIComponent(selectedUser)}`, {
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch(`/api/sync-permissions?user=${encodeURIComponent(selectedUser)}`, {
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([json, permsJson]) => {
        if (cancelled) return
        if (json) {
          setHasSavedPassword(Boolean(json?.user?.hasPassword))
          if (json?.users && typeof json.users === 'object') {
            const cloudUsers = Object.values(json.users) as Array<{
              username: string
              fullName?: string
              sellerCode?: string
              role?: 'admin' | 'seller' | 'operator'
              type?: string
              roleId?: string
              assignedRoles?: string[]
              defaultAgency?: string
              phone?: string | null
            }>
            const nextRoleMap: Record<string, string[]> = {}
            for (const cu of cloudUsers) {
              if (!cu?.username) continue
              const permSet = permsJson?.userSettings?.[cu.username]
              const rIds =
                Array.isArray(cu.assignedRoles) && cu.assignedRoles.length > 0
                  ? cu.assignedRoles
                  : Array.isArray(permSet?.assignedRoles) && permSet.assignedRoles.length > 0
                  ? permSet.assignedRoles
                  : cu.roleId
                  ? [cu.roleId]
                  : permSet?.roleId
                  ? [permSet.roleId]
                  : [inferRoleIdFromLegacyPosType(cu.type, cu.role)]
              nextRoleMap[cu.username.toLowerCase()] = rIds
            }
            setUsersRoleMap((prev) => ({ ...prev, ...nextRoleMap }))

            if (cloudUsers.length > 0) {
              setUsersList((prev) => {
                const names = new Set(prev.map((u) => u.username.toLowerCase()))
                const updated = [...prev]
                for (const cu of cloudUsers) {
                  if (cu?.username && !names.has(cu.username.toLowerCase())) {
                    updated.push({
                      username: cu.username,
                      fullName: cu.fullName || cu.username,
                      type:
                        cu.type ||
                        (cu.role === 'admin'
                          ? 'ADMIN'
                          : cu.role === 'seller'
                          ? 'VENDEUR'
                          : 'OPERATEUR'),
                      defaultAgency: cu.defaultAgency || '027:ABDELAILAH BOUKATCHA',
                      role: cu.role || 'seller',
                      sellerCode: cu.sellerCode,
                      phone: cu.phone || undefined,
                    })
                    names.add(cu.username.toLowerCase())
                  }
                }
                return updated
              })
            }
          }
        }

        // Resolve assigned SALGES roles for selectedUser
        const credUser = json?.user
        const permSetting = permsJson?.settings
        let resolvedRoles: string[] | null = null
        if (Array.isArray(credUser?.assignedRoles) && credUser.assignedRoles.length > 0) {
          resolvedRoles = credUser.assignedRoles
        } else if (
          Array.isArray(permSetting?.assignedRoles) &&
          permSetting.assignedRoles.length > 0
        ) {
          resolvedRoles = permSetting.assignedRoles
        } else if (credUser?.roleId) {
          resolvedRoles = [credUser.roleId]
        } else if (permSetting?.roleId) {
          resolvedRoles = [permSetting.roleId]
        } else {
          try {
            const localRoles = localStorage.getItem('salges_user_roles_' + selectedUser)
            if (localRoles) {
              const parsed = JSON.parse(localRoles)
              if (Array.isArray(parsed) && parsed.length > 0) resolvedRoles = parsed
            }
          } catch {}
        }

        if (!resolvedRoles || resolvedRoles.length === 0) {
          const matched = usersList.find((usr) =>
            getUserIdentifierVariants(usr.username).includes(selectedUser.toLowerCase())
          )
          resolvedRoles = [
            inferRoleIdFromLegacyPosType(
              credUser?.type || permSetting?.posType || matched?.type,
              credUser?.role || matched?.role
            ),
          ]
        }
        setAssignedRoles(resolvedRoles)
        if (Array.isArray(permsJson?.menuTree)) {
          setMenuTree(mergeMenuTreeWithMaster(permsJson.menuTree, SALGES_MENU_PERMISSIONS_TREE))
        }
        if (permsJson?.mobilePerms && typeof permsJson.mobilePerms === 'object') {
          setMobilePerms((prev) => ({ ...prev, ...permsJson.mobilePerms }))
        }
        if (permSetting?.desktopPerms && typeof permSetting.desktopPerms === 'object') {
          setDesktopPerms((prev) => ({ ...prev, ...permSetting.desktopPerms }))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser])

  // ================= MODALS STATE =================
  // 1. Quota Commandes Modal
  const [showQuotaCommandesModal, setShowQuotaCommandesModal] = useState<boolean>(false)
  const [quotaCmdsList, setQuotaCmdsList] = useState<QuotaCommandeItem[]>([])
  const [selectedCmdsFamily, setSelectedCmdsFamily] = useState<string>('')
  const [selectedCmdRowIdx, setSelectedCmdRowIdx] = useState<number>(0)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_quota_commandes_' + selectedUser)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setQuotaCmdsList(parsed)
          return
        }
      }
    } catch {}
    setQuotaCmdsList([])
  }, [selectedUser])

  const handleLoadAllCmdArticles = useCallback(() => {
    setSelectedCmdsFamily('')
    setQuotaCmdsList(buildQuotaCommandesFromArticles(DEFAULT_QUOTA_ARTICLES))
    toast.info('Tous les 101 articles ont été chargés pour la saisie des quotas.')
  }, [])

  const handleLoadCmdFamily = useCallback(() => {
    if (!selectedCmdsFamily) {
      toast.error('Veuillez sélectionner une famille')
      return
    }
    const filtered = buildQuotaCommandesFromArticles(DEFAULT_QUOTA_ARTICLES, selectedCmdsFamily)
    setQuotaCmdsList(filtered)
    setSelectedCmdRowIdx(0)
    toast.success(`${filtered.length} articles chargés pour la famille "${selectedCmdsFamily}".`)
  }, [selectedCmdsFamily])

  const handleUpdateQuotaCommandeRow = useCallback((idx: number, nextQuota: string) => {
    setQuotaCmdsList((prev) =>
      prev.map((item, i) => (i === idx ? recomputeQuotaCommandeRow(item, nextQuota) : item))
    )
  }, [])

  const handleSaveQuotaCommandes = useCallback(() => {
    try {
      safeLocalStorageSetItem(
        'salges_quota_commandes_' + selectedUser,
        JSON.stringify(quotaCmdsList)
      )
    } catch {}
    setShowQuotaCommandesModal(false)
    toast.success(`Quotas des commandes pour "${selectedUser}" enregistrés avec succès !`)
  }, [selectedUser, quotaCmdsList])

  const handleResetQuotaCommandes = useCallback(() => {
    setQuotaCmdsList([])
    try {
      localStorage.removeItem('salges_quota_commandes_' + selectedUser)
    } catch {}
    toast.info('Quotas de commandes réinitialisés.')
  }, [selectedUser])

  // 2. UsersQuotas (Affectation Articles Mobile) Modal
  const [showUsersQuotasModal, setShowUsersQuotasModal] = useState<boolean>(false)
  const [quotaArticles, setQuotaArticles] = useState<QuotaArticleItem[]>(DEFAULT_QUOTA_ARTICLES)
  const [selectedQuotaFamily, setSelectedQuotaFamily] = useState<string>('')
  const [selectedQuotaArticleIdx, setSelectedQuotaArticleIdx] = useState<number>(0)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_user_quotas_' + selectedUser)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setQuotaArticles(parsed)
        }
      }
    } catch {}
  }, [selectedUser])

  const handleLoadAllArticles = useCallback(() => {
    setSelectedQuotaFamily('')
    setQuotaArticles(DEFAULT_QUOTA_ARTICLES)
    toast.info('Tous les 101 articles ont été chargés.')
  }, [])

  const handleLoadFamily = useCallback(() => {
    if (!selectedQuotaFamily) {
      toast.error('Veuillez sélectionner une famille')
      return
    }
    const filtered = DEFAULT_QUOTA_ARTICLES.filter((a) => a.famille === selectedQuotaFamily)
    setQuotaArticles(filtered)
    setSelectedQuotaArticleIdx(0)
    toast.success(`${filtered.length} articles chargés pour la famille "${selectedQuotaFamily}".`)
  }, [selectedQuotaFamily])

  const handleSaveUsersQuotas = useCallback(() => {
    try {
      safeLocalStorageSetItem('salges_user_quotas_' + selectedUser, JSON.stringify(quotaArticles))
    } catch {}
    setShowUsersQuotasModal(false)
    toast.success(`Affectation des articles pour "${selectedUser}" enregistrée avec succès !`)
  }, [selectedUser, quotaArticles])

  // 3. UsersClientsTypes Modal
  const [showUsersClientTypesModal, setShowUsersClientTypesModal] = useState<boolean>(false)
  const [usersClientTypes, setUsersClientTypes] =
    useState<ClientTypeAuthItem[]>(DEFAULT_CLIENT_TYPES)
  const [selectedClientTypeIdx, setSelectedClientTypeIdx] = useState<number>(5)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_users_client_types')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUsersClientTypes(parsed)
        }
      }
    } catch {}
  }, [])

  const toggleClientTypeAuth = useCallback((id: string) => {
    setUsersClientTypes((prev) =>
      prev.map((t) => (t.id === id ? { ...t, acces: !t.acces } : t))
    )
  }, [])

  const handleSaveUsersClientTypes = useCallback(() => {
    try {
      safeLocalStorageSetItem('salges_users_client_types', JSON.stringify(usersClientTypes))
    } catch {}
    setShowUsersClientTypesModal(false)
    toast.success('Affectation des types de clients enregistrée avec succès !')
  }, [usersClientTypes])

  // 4. UsersBanques Modal
  const [showUsersBanquesModal, setShowUsersBanquesModal] = useState<boolean>(false)
  const [usersBanques, setUsersBanques] = useState<BanqueAuthItem[]>(DEFAULT_BANQUES)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_users_banques')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUsersBanques(parsed)
        }
      }
    } catch {}
  }, [])

  const toggleBanqueAuth = useCallback((id: string) => {
    setUsersBanques((prev) =>
      prev.map((b) => (b.id === id ? { ...b, acces: !b.acces } : b))
    )
  }, [])

  const handleSaveUsersBanques = useCallback(() => {
    try {
      safeLocalStorageSetItem('salges_users_banques', JSON.stringify(usersBanques))
    } catch {}
    setShowUsersBanquesModal(false)
    toast.success('Autorisations des banques enregistrées avec succès !')
  }, [usersBanques])

  // 5. UsersCaisses Modal
  const [showUsersCaissesModal, setShowUsersCaissesModal] = useState<boolean>(false)
  const [usersCaisses, setUsersCaisses] = useState<CaisseAuthItem[]>(DEFAULT_CAISSES)
  const [selectedCaisseIdx, setSelectedCaisseIdx] = useState<number>(0)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_users_caisses')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUsersCaisses(parsed)
        }
      }
    } catch {}
  }, [])

  const handleUpdateCaisseField = useCallback(
    (idx: number, field: 'acces' | 'receptionSeulement' | 'envoiSeulement', value: boolean) => {
      setUsersCaisses((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
      )
    },
    []
  )

  const handleSaveUsersCaisses = useCallback(() => {
    try {
      safeLocalStorageSetItem('salges_users_caisses', JSON.stringify(usersCaisses))
    } catch {}
    setShowUsersCaissesModal(false)
    toast.success('Autorisations des caisses enregistrées avec succès !')
  }, [usersCaisses])

  // ================= TAB 6: NEW USER STATE =================
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newConfirmPassword, setNewConfirmPassword] = useState('')
  const [newIsAdmin, setNewIsAdmin] = useState(false)
  const [newIsPosUser, setNewIsPosUser] = useState(true)
  const [newRfid, setNewRfid] = useState('')
  const [newPosType, setNewPosType] = useState('VENDEUR')
  const [newAssignedRoleId, setNewAssignedRoleId] = useState('vendeur_pda')
  const [newAuthorizedAgencies, setNewAuthorizedAgencies] = useState<Record<string, boolean>>({
    '105:SAID KENCHOUR': true,
  })

  const toggleNewAgency = useCallback((ag: string) => {
    setNewAuthorizedAgencies((prev) => ({
      ...prev,
      [ag]: !prev[ag],
    }))
  }, [])

  const selectedNewAgenciesList = useMemo(
    () => systemAgencies.filter((ag: string) => Boolean(newAuthorizedAgencies[ag])),
    [systemAgencies, newAuthorizedAgencies]
  )

  const {
    cleanUsername: cleanNewUsername,
    globalDuplicate,
    companyDuplicate,
  } = useMemo(
    () =>
      findUserDuplicates(
        usersList,
        newUsername,
        selectedNewAgenciesList,
        getUserAuthorizedAgenciesMap
      ),
    [usersList, newUsername, selectedNewAgenciesList]
  )

  // Keep authorized agencies and permissions synced with selectedUser
  useEffect(() => {
    const agMap = getUserAuthorizedAgenciesMap(selectedUser)
    setAuthorizedAgencies(agMap)
    const liveList = getAllSystemAgencies()
    const validList = liveList.filter((ag: string) => Boolean(agMap[ag]))
    if (validList.length === liveList.length) {
      setSelectedAgencyAuth('Toutes les agences')
    } else {
      setSelectedAgencyAuth(validList[0] || '027:ABDELAILAH BOUKATCHA')
    }
    const found = usersList.find((usr) => {
      const v = getUserIdentifierVariants(usr.username)
      return v.includes(selectedUser.toLowerCase())
    })
    if (found) {
      setPosType(found.type)
    }
  }, [selectedUser, usersList])

  // Listen to cross-component agency update events
  useEffect(() => {
    const handleAgenciesSync = (e: Event) => {
      const u = (e as CustomEvent<{ username?: string }>)?.detail?.username
      if (
        !u ||
        getUserIdentifierVariants(selectedUser).some((uv) =>
          getUserIdentifierVariants(u).includes(uv)
        )
      ) {
        const freshMap = getUserAuthorizedAgenciesMap(selectedUser)
        setAuthorizedAgencies(freshMap)
      }
    }
    window.addEventListener('salges_user_agencies_updated', handleAgenciesSync)
    window.addEventListener('storage', handleAgenciesSync)
    return () => {
      window.removeEventListener('salges_user_agencies_updated', handleAgenciesSync)
      window.removeEventListener('storage', handleAgenciesSync)
    }
  }, [selectedUser])

  const authorizedAgenciesList = useMemo(
    () => systemAgencies.filter((ag: string) => Boolean(authorizedAgencies[ag])),
    [systemAgencies, authorizedAgencies]
  )

  // ================= CORE HANDLERS =================
  const applyRoleTemplate = useCallback((templateId: RoleTemplateId) => {
    setActiveTemplate(templateId)
    const preset = getRoleTemplatePreset(templateId)
    setClientTypeDefault(preset.clientTypeDefault)
    setPosType(preset.posType)
    setPrixType(preset.prixType)
    setTransferLimit(preset.transferLimit)
    setQuotaChangeLimit(preset.quotaChangeLimit)
    setMobilePerms({ ...preset.mobilePerms })
    setDesktopPerms({ ...preset.desktopPerms })
    setAllowAllMenus(preset.allowAllMenus)
    setMenuTree((prev) => applyRoleMenuTemplate(prev, preset.menuRoleKey))
    toast.success(preset.toastMessage)
  }, [])

  const handleUserChange = useCallback(
    (u: string) => {
      setSelectedUser(u)
      setUsername(u)
      setPassword('')
      setConfirmPassword('')
      setHasSavedPassword(false)
      try {
        safeLocalStorageSetItem('salges_last_edited_user', u)
      } catch {}
      const agMap = getUserAuthorizedAgenciesMap(u)
      setAuthorizedAgencies(agMap)
      try {
        const savedTree = localStorage.getItem('salges_user_menutree_' + u)
        if (savedTree) {
          const parsed = JSON.parse(savedTree)
          setMenuTree(mergeMenuTreeWithMaster(parsed, SALGES_MENU_PERMISSIONS_TREE))
        } else {
          setMenuTree(cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE))
        }
      } catch {
        setMenuTree(cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE))
      }
      fetch(`/api/sync-permissions?user=${encodeURIComponent(u)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (Array.isArray(json?.menuTree)) {
            const merged = mergeMenuTreeWithMaster(json.menuTree, SALGES_MENU_PERMISSIONS_TREE)
            setMenuTree(merged)
            try {
              safeLocalStorageSetItem('salges_user_menutree_' + u, JSON.stringify(merged))
            } catch {}
          }
        })
        .catch(() => {})
      const liveList = getAllSystemAgencies()
      const validList = liveList.filter((ag: string) => Boolean(agMap[ag]))
      if (validList.length === liveList.length) {
        setSelectedAgencyAuth('Toutes les agences')
      } else {
        setSelectedAgencyAuth(validList[0] || '027:ABDELAILAH BOUKATCHA')
      }
      const found = usersList.find((usr) => {
        const v = getUserIdentifierVariants(usr.username)
        return v.includes(u.toLowerCase())
      })
      if (found) {
        setPosType(found.type)
      }
      toast.info(`Profil utilisateur chargé: ${u}`)
    },
    [usersList]
  )

  const handleOpenUserFromList = useCallback(
    (u: string) => {
      handleUserChange(u)
      setShowUsersListView(false)
      setActiveHubTab('profil')
    },
    [handleUserChange]
  )

  const toggleAgency = useCallback((ag: string) => {
    setAuthorizedAgencies((prev) => normalizeAgencySelection(prev, ag))
  }, [])

  const toggleMobile = useCallback((key: string) => {
    setMobilePerms((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const toggleDesktop = useCallback((key: string) => {
    setDesktopPerms((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const handleSelectAllAgencies = useCallback(
    (allow: boolean) => {
      setAuthorizedAgencies((prev) => setAllAgenciesSelection(prev, liveAgenciesOptions, allow))
    },
    [liveAgenciesOptions]
  )

  const handleSetAllMobilePerms = useCallback((allow: boolean) => {
    setMobilePerms((prev) => setAllPermissionsFlag(prev, allow))
  }, [])

  const handleToggleMobileGroup = useCallback((keys: string[]) => {
    setMobilePerms((prev) => togglePermissionGroupFlags(prev, keys))
  }, [])

  const handleSetAllDesktopPerms = useCallback((allow: boolean) => {
    setDesktopPerms((prev) => setAllPermissionsFlag(prev, allow))
  }, [])

  const handleToggleDesktopGroup = useCallback((keys: string[]) => {
    setDesktopPerms((prev) => togglePermissionGroupFlags(prev, keys))
  }, [])

  const applyAssignedRolesToEditor = useCallback(
    (nextRoleIds: string[]) => {
      const cleanIds = resolveLeastPrivilegeRoleIds(nextRoleIds)
      setAssignedRoles(cleanIds)
      const effective = computeEffectivePermissionsForRoles(cleanIds, definedRoles)
      setMenuTree(effective.menuTree)
      setDesktopPerms(effective.desktopPerms)
      setMobilePerms(effective.mobilePerms)
      setPosType(effective.primaryRole.posTypeDefault || 'OPERATEUR')
      setAllowAllMenus(effective.roleIds.includes('admin'))
      const roleNames = effective.roles
        .map((r) => (isAr ? r.nameAr || r.name : r.name))
        .join(' + ')
      toast.success(
        isAr
          ? `تم منح الدور (${roleNames}) وتحديث شاشات وصلاحيات الولوج والتعديل والحذف`
          : `Rôle(s) attribué(s) : ${roleNames} (Écrans, Accès/Modif/Supp et permissions appliqués)`
      )
    },
    [definedRoles, isAr]
  )

  const handleToggleAssignedRole = useCallback(
    (roleId: string) => {
      const exists = assignedRoles.includes(roleId)
      if (exists && assignedRoles.length === 1) {
        toast.info(
          isAr
            ? 'يجب أن يحتفظ المستعمل بدور واحد على الأقل'
            : 'Un utilisateur doit conserver au moins un rôle attribué'
        )
        return
      }
      const next = exists
        ? assignedRoles.filter((id) => id !== roleId)
        : [...assignedRoles, roleId]
      applyAssignedRolesToEditor(next)
    },
    [assignedRoles, isAr, applyAssignedRolesToEditor]
  )

  const handleAssignSingleRole = useCallback(
    (roleId: string) => {
      applyAssignedRolesToEditor([roleId])
    },
    [applyAssignedRolesToEditor]
  )

  const handleNewRoleSelect = useCallback(
    (roleId: string) => {
      setNewAssignedRoleId(roleId)
      const found = definedRoles.find((r) => r.id === roleId)
      if (found) {
        setNewPosType(found.posTypeDefault || 'OPERATEUR')
        setNewIsAdmin(found.id === 'admin')
      }
    },
    [definedRoles]
  )

  const handleCreateNewUser = useCallback(async () => {
    const clean = newUsername.trim()
    if (!clean) {
      toast.error("Le nom d'utilisateur est obligatoire")
      return
    }

    if (companyDuplicate) {
      toast.error(
        `Erreur doublon : l'utilisateur "${clean}" existe déjà pour la même société (${companyDuplicate.defaultAgency || selectedNewAgenciesList[0]}) !`
      )
      return
    }

    if (globalDuplicate) {
      toast.error(
        `Erreur doublon : le nom d'utilisateur "${clean}" est déjà utilisé dans le système !`
      )
      return
    }

    if (selectedNewAgenciesList.length === 0) {
      toast.error('Veuillez autoriser au moins une agence SALGES pour cet utilisateur.')
      return
    }

    const passCheck = validatePasswordPair(newPassword, newConfirmPassword)
    if (!passCheck.valid) {
      toast.error(passCheck.error || 'Les mots de passe ne correspondent pas')
      return
    }

    const firstAgency = selectedNewAgenciesList[0] || systemAgencies[0]
    const chosenRoleDef = definedRoles.find((r) => r.id === newAssignedRoleId) || definedRoles[0]
    const effectiveNew = computeEffectivePermissionsForRoles([chosenRoleDef.id], definedRoles)
    const resolvedNewPosType = chosenRoleDef?.posTypeDefault || newPosType
    const createdRole = resolveAccountSystemRole(chosenRoleDef.id, resolvedNewPosType)
    const created: SystemUser = {
      username: clean,
      fullName: clean,
      type: resolvedNewPosType,
      defaultAgency: firstAgency,
      role: createdRole,
      sellerCode: resolvedNewPosType === 'VENDEUR' ? clean : undefined,
      active: true,
    }

    try {
      const credRes = await fetch('/api/sync-user-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: clean,
          fullName: clean,
          sellerCode: created.sellerCode,
          role: createdRole,
          type: resolvedNewPosType,
          roleId: chosenRoleDef.id,
          assignedRoles: [chosenRoleDef.id],
          defaultAgency: firstAgency,
          authorizedAgencies: newAuthorizedAgencies,
          rfid: newRfid.trim() || undefined,
          password: passCheck.cleanPassword || undefined,
          active: true,
          updatedBy: 'desktop-edit-create',
        }),
      })
      if (!credRes.ok) {
        toast.error("Erreur lors de l'enregistrement des identifiants sur le serveur")
        return
      }
      await fetch('/api/sync-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          users: { [clean]: effectiveNew.menuTree },
          mobilePermissions: { [clean]: effectiveNew.mobilePerms },
          userSettings: {
            [clean]: {
              posType: resolvedNewPosType,
              roleId: chosenRoleDef.id,
              assignedRoles: [chosenRoleDef.id],
              desktopPerms: effectiveNew.desktopPerms,
            },
          },
          updatedBy: 'desktop-edit-create',
        }),
      }).catch(() => {})
    } catch {
      toast.error("Erreur réseau lors de la création de l'utilisateur")
      return
    }

    const updated = [...usersList, created]
    setUsersList(updated)
    setUsersRoleMap((prev) => ({ ...prev, [clean.toLowerCase()]: [chosenRoleDef.id] }))
    try {
      safeLocalStorageSetItem(USERS_STORAGE_KEY, JSON.stringify(updated))
      safeLocalStorageSetItem('salges_user_roles_' + clean, JSON.stringify([chosenRoleDef.id]))
      safeLocalStorageSetItem(
        'salges_user_menutree_' + clean,
        JSON.stringify(effectiveNew.menuTree)
      )
      saveUserAuthorizedAgencies(clean, newAuthorizedAgencies)
      window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: updated }))
      window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: updated }))
      window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: updated }))
      window.dispatchEvent(new Event('storage'))
    } catch {}

    setSelectedUser(created.username)
    setUsername(created.username)
    setPosType(resolvedNewPosType)
    setAssignedRoles([chosenRoleDef.id])
    setMenuTree(effectiveNew.menuTree)
    setDesktopPerms(effectiveNew.desktopPerms)
    setMobilePerms(effectiveNew.mobilePerms)
    setAuthorizedAgencies(newAuthorizedAgencies)
    setHasSavedPassword(Boolean(passCheck.cleanPassword))
    setNewUsername('')
    setNewPassword('')
    setNewConfirmPassword('')
    setActiveHubTab('profil')
    setShowUsersListView(false)
    toast.success(
      `Utilisateur "${created.username}" créé avec le rôle [${chosenRoleDef.name}] pour "${firstAgency}" et chargé dans l'éditeur !`
    )
  }, [
    newUsername,
    companyDuplicate,
    globalDuplicate,
    selectedNewAgenciesList,
    newPassword,
    newConfirmPassword,
    systemAgencies,
    definedRoles,
    newAssignedRoleId,
    newPosType,
    newAuthorizedAgencies,
    newRfid,
    usersList,
  ])

  const currentL1Node = useMemo(
    () => menuTree.find((n) => n.id === selectedL1) || menuTree[0],
    [menuTree, selectedL1]
  )
  const currentL2Node = useMemo(
    () =>
      currentL1Node?.children?.find((n) => n.id === selectedL2) || currentL1Node?.children?.[0],
    [currentL1Node, selectedL2]
  )
  const currentL2Id = currentL2Node?.id || ''

  const handleSelectL1 = useCallback((l1Id: string, firstChildId?: string) => {
    setSelectedL1(l1Id)
    if (firstChildId) setSelectedL2(firstChildId)
  }, [])

  const toggleL1 = useCallback((id: string, action: CrudPermAction = 'view') => {
    setMenuTree((prev) => toggleNodeCrud(prev, 1, { l1Id: id }, action))
  }, [])

  const toggleL2 = useCallback(
    (id: string, action: CrudPermAction = 'view') => {
      setMenuTree((prev) => toggleNodeCrud(prev, 2, { l1Id: selectedL1, l2Id: id }, action))
    },
    [selectedL1]
  )

  const toggleL3 = useCallback(
    (id: string, action: CrudPermAction = 'view') => {
      if (!currentL2Id) return
      setMenuTree((prev) =>
        toggleNodeCrud(prev, 3, { l1Id: selectedL1, l2Id: currentL2Id, l3Id: id }, action)
      )
    },
    [selectedL1, currentL2Id]
  )

  const handleToggleAllMenus = useCallback((val: boolean) => {
    setAllowAllMenus(val)
    setMenuTree((prev) => setAllMenuPermissions(prev, val))
  }, [])

  const handleSave = useCallback(async () => {
    const targetUser = (username || '').trim() || selectedUser
    const passCheck = validatePasswordPair(password, confirmPassword)
    if (!passCheck.valid) {
      toast.error('Les mots de passe ne correspondent pas !')
      return
    }
    const nextPass = passCheck.cleanPassword

    setSaving(true)

    // 1. Save authorized agencies for selectedUser AND targetUser across all aliases
    saveUserAuthorizedAgencies(selectedUser, authorizedAgencies)
    if (targetUser && targetUser !== selectedUser) {
      saveUserAuthorizedAgencies(targetUser, authorizedAgencies)
    }

    // 2. Save menutree, mobilePerms, desktopPerms across all aliases
    const variants = new Set([
      ...getUserIdentifierVariants(selectedUser),
      ...getUserIdentifierVariants(targetUser),
    ])

    const effectiveRoleIds =
      assignedRoles.length > 0 ? assignedRoles : [inferRoleIdFromLegacyPosType(posType)]
    const primaryRoleId = effectiveRoleIds[0]

    variants.forEach((v) => {
      try {
        safeLocalStorageSetItem('salges_user_agencies_' + v, JSON.stringify(authorizedAgencies))
        safeLocalStorageSetItem('salges_user_menutree_' + v, JSON.stringify(menuTree))
        safeLocalStorageSetItem('salges_user_mobile_perms_' + v, JSON.stringify(mobilePerms))
        safeLocalStorageSetItem('salges_user_desktop_perms_' + v, JSON.stringify(desktopPerms))
        safeLocalStorageSetItem('salges_user_pos_type_' + v, posType)
        safeLocalStorageSetItem('salges_user_roles_' + v, JSON.stringify(effectiveRoleIds))
        safeLocalStorageSetItem('salges_user_quota_change_' + v, quotaChangeLimit)
        safeLocalStorageSetItem('salges_user_transfer_limit_' + v, transferLimit)
      } catch {}
    })

    try {
      safeLocalStorageSetItem('salges_last_edited_user', targetUser)
    } catch {}

    // 3. Persist credentials, assigned SALGES roles & authorized agencies to shared server/Blob store
    const liveAgList = getAllSystemAgencies()
    const authorizedList = liveAgList.filter((ag: string) => Boolean(authorizedAgencies[ag]))
    const primaryAg = authorizedList[0] || '027:ABDELAILAH BOUKATCHA'
    const matchedUser = usersList.find((usr) => {
      const uVars = getUserIdentifierVariants(usr.username)
      return Array.from(variants).some((v) => uVars.includes(v))
    })
    const resolvedRole = resolveAccountSystemRole(primaryRoleId, posType)

    try {
      const credRes = await fetch('/api/sync-user-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: targetUser,
          previousUsername: selectedUser,
          fullName: matchedUser?.fullName || targetUser,
          sellerCode: posType === 'VENDEUR' ? targetUser : matchedUser?.sellerCode,
          role: resolvedRole,
          type: posType,
          roleId: primaryRoleId,
          assignedRoles: effectiveRoleIds,
          defaultAgency: primaryAg,
          authorizedAgencies,
          rfid: rfid.trim() || undefined,
          password: nextPass || undefined,
          active: true,
          updatedBy: 'desktop-edit',
        }),
      })
      if (!credRes.ok) {
        toast.error("Erreur lors de l'enregistrement du mot de passe sur le serveur")
        setSaving(false)
        return
      }
    } catch {
      toast.error("Erreur réseau lors de l'enregistrement du mot de passe")
      setSaving(false)
      return
    }

    const syncUsersPayload: Record<string, MenuItemNode[]> = {}
    const syncMobilePermsPayload: Record<string, Record<string, boolean>> = {}
    const syncSettingsPayload: Record<
      string,
      {
        posType?: string
        roleId?: string
        assignedRoles?: string[]
        quotaChangeLimit?: string
        transferLimit?: string
        desktopPerms?: Record<string, boolean>
      }
    > = {}
    const extraSettings = {
      posType,
      roleId: primaryRoleId,
      assignedRoles: effectiveRoleIds,
      quotaChangeLimit,
      transferLimit,
      desktopPerms,
    }
    setUsersRoleMap((prev) => ({ ...prev, [targetUser.toLowerCase()]: effectiveRoleIds }))

    variants.forEach((v) => {
      syncUsersPayload[v] = menuTree
      syncMobilePermsPayload[v] = mobilePerms
      syncSettingsPayload[v] = extraSettings
    })
    if (selectedUser) {
      syncUsersPayload[selectedUser] = menuTree
      syncMobilePermsPayload[selectedUser] = mobilePerms
      syncSettingsPayload[selectedUser] = extraSettings
    }
    if (targetUser) {
      syncUsersPayload[targetUser] = menuTree
      syncMobilePermsPayload[targetUser] = mobilePerms
      syncSettingsPayload[targetUser] = extraSettings
    }

    try {
      await fetch('/api/sync-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          users: syncUsersPayload,
          mobilePermissions: syncMobilePermsPayload,
          userSettings: syncSettingsPayload,
          updatedBy: targetUser,
        }),
      })
      window.dispatchEvent(
        new CustomEvent('salges_permissions_updated', {
          detail: { user: targetUser, menuTree, mobilePerms },
        })
      )
    } catch {}

    // 4. Update local usersList state immediately and broadcast
    setUsersList((prev) => {
      const nextUsers = prev.map((usr) => {
        const uVars = getUserIdentifierVariants(usr.username)
        if (Array.from(variants).some((v) => uVars.includes(v))) {
          return {
            ...usr,
            type: posType,
            defaultAgency: primaryAg,
          }
        }
        return usr
      })
      try {
        safeLocalStorageSetItem(USERS_STORAGE_KEY, JSON.stringify(nextUsers))
        window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: nextUsers }))
        window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: nextUsers }))
        window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: nextUsers }))
        window.dispatchEvent(new Event('storage'))
      } catch {}
      return nextUsers
    })

    if (nextPass) {
      setHasSavedPassword(true)
    }
    setPassword('')
    setConfirmPassword('')
    setSaving(false)

    const count = authorizedList.length
    toast.success(
      nextPass
        ? `✓ Mot de passe mis à jour, ${count} agence(s) et permissions enregistrés pour "${targetUser}" (synchronisé avec Mobile) !`
        : `✓ ${count} agence(s) autorisée(s) et permissions enregistrées avec succès pour "${targetUser}" !`
    )
  }, [
    username,
    selectedUser,
    password,
    confirmPassword,
    authorizedAgencies,
    assignedRoles,
    posType,
    menuTree,
    mobilePerms,
    desktopPerms,
    quotaChangeLimit,
    transferLimit,
    usersList,
    rfid,
  ])

  const openPermissionModal = useCallback(
    (target?: PermissionModalTarget, label?: string) => {
      if (target === 'usersQuotas') setShowUsersQuotasModal(true)
      else if (target === 'quotaCmds') setShowQuotaCommandesModal(true)
      else if (target === 'caisses') setShowUsersCaissesModal(true)
      else if (target === 'banques') setShowUsersBanquesModal(true)
      else if (target === 'clientTypes') setShowUsersClientTypesModal(true)
      else if (label) toast.info(`Configuration: ${label}`)
    },
    []
  )

  // ================= DERIVED MEMOS =================
  const filteredAgenciesOptions = useMemo(() => {
    const q = deferredAgencySearchQuery.trim().toLowerCase()
    return q
      ? liveAgenciesOptions.filter((ag: string) => ag.toLowerCase().includes(q))
      : liveAgenciesOptions
  }, [liveAgenciesOptions, deferredAgencySearchQuery])

  const activeAgenciesCount = useMemo(
    () => liveAgenciesOptions.filter((ag: string) => Boolean(authorizedAgencies[ag])).length,
    [liveAgenciesOptions, authorizedAgencies]
  )

  const totalMobileCount = useMemo(() => Object.keys(mobilePerms).length, [mobilePerms])
  const activeMobileCount = useMemo(
    () => Object.values(mobilePerms).filter(Boolean).length,
    [mobilePerms]
  )
  const totalDesktopCount = useMemo(() => Object.keys(desktopPerms).length, [desktopPerms])
  const activeDesktopCount = useMemo(
    () => Object.values(desktopPerms).filter(Boolean).length,
    [desktopPerms]
  )

  const visibleMobileGroups = useMemo(
    () => filterPermissionGroups(MOBILE_PERMISSION_GROUPS, deferredPermSearchQuery, mobileTab),
    [deferredPermSearchQuery, mobileTab]
  )

  const visibleDesktopGroups = useMemo(
    () => filterPermissionGroups(DESKTOP_PERMISSION_GROUPS, deferredPermSearchQuery, desktopTab),
    [deferredPermSearchQuery, desktopTab]
  )

  const sortedUsersList = useMemo(() => sortUsersForAdmin(usersList), [usersList])

  const filteredUsersTable = useMemo(
    () => filterUsersTable(sortedUsersList, deferredUsersTableSearch, usersRoleFilter),
    [sortedUsersList, deferredUsersTableSearch, usersRoleFilter]
  )

  const resolvedSelectedUserOption = useMemo(
    () =>
      usersList.find((u) => u.username === selectedUser)?.username ||
      usersList.find((u) =>
        getUserIdentifierVariants(u.username).includes(selectedUser.toLowerCase())
      )?.username ||
      selectedUser,
    [usersList, selectedUser]
  )

  const anyModalOpen =
    showQuotaCommandesModal ||
    showUsersQuotasModal ||
    showUsersClientTypesModal ||
    showUsersBanquesModal ||
    showUsersCaissesModal

  const handleOpenCreateFromList = useCallback(() => {
    setShowUsersListView(false)
    setActiveHubTab('new')
  }, [])

  const closeQuotaCommandesModal = useCallback(() => setShowQuotaCommandesModal(false), [])
  const closeUsersQuotasModal = useCallback(() => setShowUsersQuotasModal(false), [])
  const closeUsersClientTypesModal = useCallback(() => setShowUsersClientTypesModal(false), [])
  const closeUsersBanquesModal = useCallback(() => setShowUsersBanquesModal(false), [])
  const closeUsersCaissesModal = useCallback(() => setShowUsersCaissesModal(false), [])

  return {
    router,
    isAr,
    anyModalOpen,
    handleOpenCreateFromList,
    closeQuotaCommandesModal,
    closeUsersQuotasModal,
    closeUsersClientTypesModal,
    closeUsersBanquesModal,
    closeUsersCaissesModal,
    // Navigation & Mode
    activeHubTab,
    setActiveHubTab,
    showUsersListView,
    setShowUsersListView,
    usersTableSearch,
    setUsersTableSearch,
    usersRoleFilter,
    setUsersRoleFilter,
    // Master Data
    usersList,
    sortedUsersList,
    filteredUsersTable,
    resolvedSelectedUserOption,
    systemAgencies,
    liveClientTypes,
    liveClientTypeOptions,
    liveAgenciesOptions,
    liveFamilyOptions,
    // Active User Profile
    selectedUser,
    username,
    setUsername,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    hasSavedPassword,
    clientTypeDefault,
    setClientTypeDefault,
    agencyCmds,
    setAgencyCmds,
    transferLimit,
    setTransferLimit,
    quotaChangeLimit,
    setQuotaChangeLimit,
    activeTemplate,
    definedRoles,
    assignedRoles,
    usersRoleMap,
    rfid,
    setRfid,
    posType,
    setPosType,
    prixType,
    setPrixType,
    selectedAgencyAuth,
    setSelectedAgencyAuth,
    saving,
    // Search & Sub-tabs
    permSearchQuery,
    setPermSearchQuery,
    mobileTab,
    setMobileTab,
    desktopTab,
    setDesktopTab,
    agencySearchQuery,
    setAgencySearchQuery,
    // Agencies & Perms
    authorizedAgencies,
    authorizedAgenciesList,
    filteredAgenciesOptions,
    activeAgenciesCount,
    mobilePerms,
    desktopPerms,
    totalMobileCount,
    activeMobileCount,
    totalDesktopCount,
    activeDesktopCount,
    visibleMobileGroups,
    visibleDesktopGroups,
    // Menu Tree
    menuTree,
    selectedL1,
    selectedL2,
    setSelectedL2,
    currentL1Node,
    currentL2Node,
    allowAllMenus,
    handleSelectL1,
    toggleL1,
    toggleL2,
    toggleL3,
    handleToggleAllMenus,
    // New User Tab
    newUsername,
    setNewUsername,
    newPassword,
    setNewPassword,
    newConfirmPassword,
    setNewConfirmPassword,
    newIsAdmin,
    setNewIsAdmin,
    newIsPosUser,
    setNewIsPosUser,
    newRfid,
    setNewRfid,
    newPosType,
    setNewPosType,
    newAssignedRoleId,
    handleNewRoleSelect,
    newAuthorizedAgencies,
    toggleNewAgency,
    selectedNewAgenciesList,
    cleanNewUsername,
    globalDuplicate,
    companyDuplicate,
    handleCreateNewUser,
    // Main Actions
    applyRoleTemplate,
    handleUserChange,
    handleOpenUserFromList,
    toggleAgency,
    toggleMobile,
    toggleDesktop,
    handleSelectAllAgencies,
    handleSetAllMobilePerms,
    handleToggleMobileGroup,
    handleSetAllDesktopPerms,
    handleToggleDesktopGroup,
    handleToggleAssignedRole,
    handleAssignSingleRole,
    handleSave,
    openPermissionModal,
    // Modals State & Actions
    showQuotaCommandesModal,
    setShowQuotaCommandesModal,
    quotaCmdsList,
    selectedCmdsFamily,
    setSelectedCmdsFamily,
    selectedCmdRowIdx,
    setSelectedCmdRowIdx,
    handleLoadAllCmdArticles,
    handleLoadCmdFamily,
    handleUpdateQuotaCommandeRow,
    handleSaveQuotaCommandes,
    handleResetQuotaCommandes,
    showUsersQuotasModal,
    setShowUsersQuotasModal,
    quotaArticles,
    selectedQuotaFamily,
    setSelectedQuotaFamily,
    selectedQuotaArticleIdx,
    setSelectedQuotaArticleIdx,
    handleLoadAllArticles,
    handleLoadFamily,
    handleSaveUsersQuotas,
    showUsersClientTypesModal,
    setShowUsersClientTypesModal,
    usersClientTypes,
    selectedClientTypeIdx,
    setSelectedClientTypeIdx,
    toggleClientTypeAuth,
    handleSaveUsersClientTypes,
    showUsersBanquesModal,
    setShowUsersBanquesModal,
    usersBanques,
    toggleBanqueAuth,
    handleSaveUsersBanques,
    showUsersCaissesModal,
    setShowUsersCaissesModal,
    usersCaisses,
    selectedCaisseIdx,
    setSelectedCaisseIdx,
    handleUpdateCaisseField,
    handleSaveUsersCaisses,
  }
}
