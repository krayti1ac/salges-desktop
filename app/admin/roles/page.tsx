'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ShieldCheck,
  Plus,
  Copy,
  Trash2,
  Save,
  RefreshCw,
  RotateCcw,
  Users,
  Eye,
  Edit3,
  Search,
  X,
  Sliders,
  Monitor,
  Smartphone,
  CheckCircle2,
  ArrowUpRight,
  Layers,
  Lock,
} from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  toggleNodeCrud,
  setAllMenuCrudPreset,
  type MenuItemNode,
  type CrudPermAction,
  type MenuCrudPreset,
} from '@/lib/menu-permissions-tree'
import {
  SALGES_MAIN_SECTIONS_META,
  ALL_MAIN_SECTION_IDS,
  ROLE_COLOR_STYLES,
  getDefaultSalgesRoles,
  getCachedSalgesRoles,
  setCachedSalgesRoles,
  mergeRolesWithDefaults,
  summarizeRolePermissions,
  computeEffectivePermissionsForRoles,
  slugifyRoleId,
  inferRoleIdFromLegacyPosType,
  type SalgesRoleDefinition,
  type SalgesRoleColor,
  type SalgesMainSectionId,
} from '@/lib/salges-roles-engine'
import type { SmartRoleId } from '@/lib/smart-alerts'

const DESKTOP_PERM_ITEMS: Array<{ key: string; label: string; labelAr: string; isBlock?: boolean }> = [
  { key: 'userAdmin', label: 'Utilisateur Admin (Back-office complet)', labelAr: 'مستخدم مدير نظام (صلاحية إدارية شاملة)' },
  { key: 'userPos', label: 'Accès Terminal POS / Caisse', labelAr: 'الولوج لمحطة نقطة البيع POS' },
  { key: 'validerPrepaChargement', label: 'Valider Préparations Chargement (Quai)', labelAr: 'المصادقة على تحضير الشحن بالمستودع' },
  { key: 'allCaisses', label: 'Autoriser toutes les Caisses', labelAr: 'الولوج لجميع الصناديق' },
  { key: 'allBanques', label: 'Autoriser toutes les Banques', labelAr: 'الولوج لجميع الحسابات البنكية' },
  { key: 'validationChequesCS', label: 'Validation Chèques & Effets', labelAr: 'المصادقة على الشيكات والكمبيالات' },
  { key: 'modifierPvRemise', label: 'Modifier Prix de Vente & Remise', labelAr: 'تعديل أسعار البيع والتخفيضات' },
  { key: 'modifMasseQtPackCmd', label: 'Modification en masse QTPack Commandes', labelAr: 'تعديل كميات الطلبيات بالجملة' },
  { key: 'transfertAllAgencies', label: 'Transferts Stock vers toutes Agences', labelAr: 'تحويل المخزون نحو جميع الوكالات' },
  { key: 'consultationPA', label: 'Consulter Prix d’Achat (PA) & Marges', labelAr: 'الاطلاع على أسعار الشراء وهوامش الربح' },
  { key: 'suggestionPA', label: 'Suggestion Prix d’Achat en saisie', labelAr: 'اقتراح آخر سعر شراء عند الإدخال' },
  { key: 'consultationEtatFournisseur', label: 'Consulter Situation Fournisseurs', labelAr: 'الاطلاع على وضعية وأرصدة الموردين' },
  { key: 'affectationTypeClient', label: 'Filtrage par Type de Client', labelAr: 'تخصيص الوصول حسب فئة الزبون' },
  { key: 'bloquerModifBLOld', label: 'Bloquer modification BL date passée', labelAr: 'منع تعديل وصولات الأيام السابقة', isBlock: true },
  { key: 'bloquerModifBLRegle', label: 'Bloquer modification BL déjà réglé', labelAr: 'منع تعديل الوصولات المؤداة', isBlock: true },
  { key: 'bloquerRegBanque', label: 'Bloquer règlements Bancaires / Virements', labelAr: 'منع تسجيل تسويات وتحويلات بنكية', isBlock: true },
  { key: 'bloquerRegEffetCheque', label: 'Bloquer règlements Chèque / Effet', labelAr: 'منع التسوية بالشيك أو الكمبيالة', isBlock: true },
  { key: 'bloquerModifMvmsCaisse', label: 'Bloquer modif / supp Mouvements Caisse', labelAr: 'منع تعديل أو حذف حركات الصندوق', isBlock: true },
]

const MOBILE_PERM_ITEMS: Array<{ key: string; label: string; labelAr: string; isWarn?: boolean }> = [
  { key: 'venteDirect', label: 'Vente Directe Terrain', labelAr: 'البيع المباشر الميداني' },
  { key: 'prevente', label: 'Prévente (Prise de Commandes)', labelAr: 'البيع المسبق وتسجيل الطلبيات' },
  { key: 'livraisonCmds', label: 'Livraison des Commandes', labelAr: 'تسليم الطلبيات الجاهزة' },
  { key: 'avoir', label: 'Création d’Avoir / Retour Client', labelAr: 'إنشاء مرتجعات وإشعارات خصم' },
  { key: 'modifierCmds', label: 'Modifier Commandes (CMDS)', labelAr: 'تعديل الطلبيات' },
  { key: 'reglement', label: 'Encaissement / Règlement Client', labelAr: 'تحصيل مستحقات الزبائن' },
  { key: 'credit', label: 'Vente à Crédit', labelAr: 'البيع بالآجل (الكريدي)' },
  { key: 'modeReglement', label: 'Accepter Chèque & Effet', labelAr: 'قبول الدفع بالشيك والكمبيالة' },
  { key: 'remiseClient', label: 'Accorder Remise Client', labelAr: 'منح تخفيض تجاري للزبون' },
  { key: 'ajClient', label: 'Ajouter un Nouveau Client', labelAr: 'إضافة زبون جديد من التطبيق' },
  { key: 'modifierClient', label: 'Modifier Fiche Client', labelAr: 'تعديل بطاقة معلومات الزبون' },
  { key: 'affectationArticles', label: 'Affectation Catalogue Articles', labelAr: 'تخصيص قائمة المواد المتاحة' },
  { key: 'quotaCmds', label: 'Quota Commandes Activé', labelAr: 'تفعيل سقف كميات الطلبيات' },
  { key: 'changesMobile', label: 'Saisie Changes & Avariés', labelAr: 'تسجيل المبادلات والتوالف' },
  { key: 'saisirCharges', label: 'Saisie Frais & Charges de Route', labelAr: 'تسجيل مصاريف الطريق' },
  { key: 'cacherCA', label: 'Masquer le Chiffre d’Affaires (Restriction)', labelAr: 'إخفاء رقم المعاملات في الهاتف', isWarn: true },
  { key: 'suppTicket', label: 'Supprimer un Ticket BL Validé (Sensible)', labelAr: 'حذف تذكرة / وصل بيع مصادق عليه', isWarn: true },
]

interface AssignedUserSummary {
  username: string
  fullName: string
  defaultAgency: string
  roleIds: string[]
}

export default function SalgesRolesDefinitionPage() {
  const router = useRouter()
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const [roles, setRoles] = useState<SalgesRoleDefinition[]>(() => getDefaultSalgesRoles())
  const [selectedRoleId, setSelectedRoleId] = useState<string>('admin')
  const [activeTab, setActiveTab] = useState<'screens' | 'ops' | 'identity'>('screens')
  const [selectedL1, setSelectedL1] = useState<string>('gestion')
  const [selectedL2, setSelectedL2] = useState<string>('g-cockpit')
  const [screenSearch, setScreenSearch] = useState<string>('')
  const [saving, setSaving] = useState<boolean>(false)
  const [showNewRoleModal, setShowNewRoleModal] = useState<boolean>(false)
  const [newRoleForm, setNewRoleForm] = useState<{
    name: string
    nameAr: string
    code: string
    subtitle: string
    color: SalgesRoleColor
    workspaceCockpit: SmartRoleId
    baseRoleId: string
  }>({
    name: '',
    nameAr: '',
    code: '',
    subtitle: '',
    color: 'sky',
    workspaceCockpit: 'magasinier',
    baseRoleId: 'magasinier',
  })

  const [assignedUsersMap, setAssignedUsersMap] = useState<AssignedUserSummary[]>([])
  const [rawUserSettings, setRawUserSettings] = useState<Record<string, any>>({})

  const loadRolesAndUsers = useCallback(async () => {
    const cached = getCachedSalgesRoles()
    setRoles(cached)

    try {
      const [rolesRes, credsRes, permsRes] = await Promise.all([
        fetch('/api/sync-roles', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/sync-user-credentials', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/sync-permissions', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      ])

      if (Array.isArray(rolesRes?.roles) && rolesRes.roles.length > 0) {
        const merged = mergeRolesWithDefaults(rolesRes.roles)
        setRoles(merged)
        setCachedSalgesRoles(merged, { silent: true })
      }

      const settingsObj = permsRes?.userSettings && typeof permsRes.userSettings === 'object' ? permsRes.userSettings : {}
      setRawUserSettings(settingsObj)

      const credUsers = credsRes?.users && typeof credsRes.users === 'object' ? Object.values(credsRes.users) as any[] : []
      const summaries: AssignedUserSummary[] = credUsers.map((u) => {
        const uSet = settingsObj[u.username] || {}
        const explicitList: string[] = Array.isArray(u.assignedRoles) && u.assignedRoles.length > 0
          ? u.assignedRoles
          : Array.isArray(uSet.assignedRoles) && uSet.assignedRoles.length > 0
          ? uSet.assignedRoles
          : u.roleId
          ? [u.roleId]
          : uSet.roleId
          ? [uSet.roleId]
          : [inferRoleIdFromLegacyPosType(u.type || uSet.posType, u.role)]

        return {
          username: String(u.username),
          fullName: String(u.fullName || u.username),
          defaultAgency: String(u.defaultAgency || '—'),
          roleIds: Array.from(new Set(explicitList)),
        }
      })
      setAssignedUsersMap(summaries)
    } catch {}
  }, [])

  useEffect(() => {
    void loadRolesAndUsers()
  }, [loadRolesAndUsers])

  const currentRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0],
    [roles, selectedRoleId]
  )

  const currentSummary = useMemo(
    () => (currentRole ? summarizeRolePermissions(currentRole) : null),
    [currentRole]
  )

  const updateCurrentRole = useCallback(
    (updater: (role: SalgesRoleDefinition) => SalgesRoleDefinition) => {
      setRoles((prev) =>
        prev.map((r) => (r.id === currentRole.id ? updater(r) : r))
      )
    },
    [currentRole?.id]
  )

  const currentL1Node = useMemo(() => {
    if (!currentRole) return undefined
    return currentRole.menuTree.find((n) => n.id === selectedL1) || currentRole.menuTree[0]
  }, [currentRole, selectedL1])

  const currentL2Node = useMemo(() => {
    if (!currentL1Node?.children?.length) return undefined
    return currentL1Node.children.find((c) => c.id === selectedL2) || currentL1Node.children[0]
  }, [currentL1Node, selectedL2])

  const handleToggleCrud = (
    level: 1 | 2 | 3,
    ids: { l1Id: string; l2Id?: string; l3Id?: string },
    action: CrudPermAction
  ) => {
    updateCurrentRole((role) => ({
      ...role,
      menuTree: toggleNodeCrud(role.menuTree, level, ids, action),
    }))
  }

  const handleApplyPreset = (preset: MenuCrudPreset) => {
    updateCurrentRole((role) => ({
      ...role,
      allowedSections:
        preset === 'none' ? [] : [...ALL_MAIN_SECTION_IDS],
      menuTree: setAllMenuCrudPreset(role.menuTree, preset),
    }))
    toast.info(
      preset === 'full'
        ? isAr
          ? 'تم تفعيل الولوج والتعديل والحذف لجميع الشاشات'
          : 'Accès, Modification et Suppression activés sur tous les écrans'
        : preset === 'view_edit'
        ? isAr
          ? 'تم تفعيل الولوج وتغيير البيانات (مع منع الحذف)'
          : 'Accès et Modification activés (Suppression désactivée)'
        : preset === 'readonly'
        ? isAr
          ? 'تم ضبط الدور على وضع القراءة فقط (ولوج بدون تعديل أو حذف)'
          : 'Mode Consultation seule appliqué (Accès sans modification ni suppression)'
        : isAr
        ? 'تم إلغاء جميع الصلاحيات'
        : 'Toutes les permissions écrans ont été désactivées'
    )
  }

  const handleToggleSection = (secId: SalgesMainSectionId) => {
    updateCurrentRole((role) => {
      const exists = role.allowedSections.includes(secId)
      const nextSections = exists
        ? role.allowedSections.filter((s) => s !== secId)
        : ALL_MAIN_SECTION_IDS.filter((s) => s === secId || role.allowedSections.includes(s))
      return {
        ...role,
        allowedSections: nextSections,
      }
    })
  }

  const propagateRoleToAssignedUsers = async (allUpdatedRoles: SalgesRoleDefinition[], targetRoleId: string) => {
    const affectedUsers = assignedUsersMap.filter((u) => u.roleIds.includes(targetRoleId))
    if (affectedUsers.length === 0) return 0

    const usersPayload: Record<string, MenuItemNode[]> = {}
    const mobilePayload: Record<string, Record<string, boolean>> = {}
    const settingsPayload: Record<string, any> = {}

    for (const usr of affectedUsers) {
      if (usr.username.toLowerCase() === 'admin') continue
      const eff = computeEffectivePermissionsForRoles(usr.roleIds, allUpdatedRoles)
      const prevSet = rawUserSettings[usr.username] || {}
      usersPayload[usr.username] = eff.menuTree
      mobilePayload[usr.username] = eff.mobilePerms
      settingsPayload[usr.username] = {
        ...prevSet,
        roleId: eff.primaryRole.id,
        assignedRoles: eff.roleIds,
        posType: prevSet.posType || eff.primaryRole.posTypeDefault,
        desktopPerms: eff.desktopPerms,
      }
    }

    if (Object.keys(usersPayload).length > 0) {
      await fetch('/api/sync-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          users: usersPayload,
          mobilePermissions: mobilePayload,
          userSettings: settingsPayload,
          updatedBy: 'roles-manager',
        }),
      })
      window.dispatchEvent(new CustomEvent('salges_permissions_updated'))
    }
    return Object.keys(usersPayload).length
  }

  const handleSaveRoles = async () => {
    if (!currentRole) return
    setSaving(true)
    try {
      setCachedSalgesRoles(roles)
      const res = await fetch('/api/sync-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roles,
          updatedBy: 'admin',
        }),
      })
      if (!res.ok) throw new Error('Save failed')
      const json = await res.json()
      const savedList = Array.isArray(json?.roles) ? mergeRolesWithDefaults(json.roles) : roles
      setRoles(savedList)
      setCachedSalgesRoles(savedList)

      const propagatedCount = await propagateRoleToAssignedUsers(savedList, currentRole.id)

      toast.success(
        isAr
          ? `✓ تم حفظ تعريف الدور "${currentRole.nameAr || currentRole.name}" وتحديث صلاحيات ${propagatedCount} مستعمل مرتبط به`
          : `✓ Rôle "${currentRole.name}" enregistré avec succès (${propagatedCount} utilisateur(s) synchronisé(s))`
      )
    } catch {
      toast.error(
        isAr
          ? 'تعذر حفظ الأدوار على الخادم، تم الحفظ محلياً'
          : 'Erreur serveur lors de la sauvegarde, modifications conservées localement'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleCreateCustomRole = async () => {
    const cleanName = newRoleForm.name.trim()
    if (!cleanName) {
      toast.error(isAr ? 'يرجى إدخال اسم الدور' : 'Veuillez saisir le nom du rôle')
      return
    }
    let candidateId = slugifyRoleId(newRoleForm.code || cleanName)
    if (roles.some((r) => r.id === candidateId)) {
      candidateId = `${candidateId}_${roles.length + 1}`
    }

    const baseTemplate =
      roles.find((r) => r.id === newRoleForm.baseRoleId) || getDefaultSalgesRoles()[1]

    const createdRole: SalgesRoleDefinition = {
      ...baseTemplate,
      id: candidateId,
      code: (newRoleForm.code.trim() || candidateId).toUpperCase().replace(/\s+/g, '_'),
      name: cleanName,
      nameAr: newRoleForm.nameAr.trim() || cleanName,
      subtitle: newRoleForm.subtitle.trim() || baseTemplate.subtitle,
      subtitleAr: newRoleForm.subtitle.trim() || baseTemplate.subtitleAr,
      color: newRoleForm.color,
      workspaceCockpit: newRoleForm.workspaceCockpit,
      isSystem: false,
      menuTree: JSON.parse(JSON.stringify(baseTemplate.menuTree)),
      allowedSections: [...baseTemplate.allowedSections],
      desktopPerms: { ...baseTemplate.desktopPerms },
      mobilePerms: { ...baseTemplate.mobilePerms },
      updatedAt: new Date().toISOString(),
    }

    const nextRoles = [...roles, createdRole]
    setRoles(nextRoles)
    setCachedSalgesRoles(nextRoles)
    setSelectedRoleId(createdRole.id)
    setShowNewRoleModal(false)
    setNewRoleForm({
      name: '',
      nameAr: '',
      code: '',
      subtitle: '',
      color: 'sky',
      workspaceCockpit: 'magasinier',
      baseRoleId: 'magasinier',
    })

    try {
      await fetch('/api/sync-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: createdRole, updatedBy: 'admin' }),
      })
    } catch {}

    toast.success(
      isAr
        ? `✓ تم إنشاء الدور الجديد "${createdRole.nameAr}" — يمكنك الآن ضبط شاشاته وصلاحياته`
        : `✓ Nouveau rôle "${createdRole.name}" créé — configurez maintenant ses écrans et permissions`
    )
  }

  const handleDuplicateCurrentRole = () => {
    if (!currentRole) return
    setNewRoleForm({
      name: `${currentRole.name} (Copie)`,
      nameAr: `${currentRole.nameAr} (نسخة)`,
      code: `${currentRole.code}_COPIE`,
      subtitle: currentRole.subtitle,
      color: currentRole.color,
      workspaceCockpit: currentRole.workspaceCockpit,
      baseRoleId: currentRole.id,
    })
    setShowNewRoleModal(true)
  }

  const handleResetSystemRole = async () => {
    if (!currentRole?.isSystem) return
    try {
      const res = await fetch('/api/sync-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_role', roleId: currentRole.id, updatedBy: 'admin' }),
      })
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.roles)) {
          const merged = mergeRolesWithDefaults(json.roles)
          setRoles(merged)
          setCachedSalgesRoles(merged)
          toast.success(
            isAr
              ? `تمت استعادة الإعدادات الافتراضية للدور ${currentRole.nameAr}`
              : `Valeurs par défaut restaurées pour ${currentRole.name}`
          )
        }
      }
    } catch {}
  }

  const handleDeleteCustomRole = async () => {
    if (!currentRole || currentRole.isSystem) return
    try {
      const nextRoles = roles.filter((r) => r.id !== currentRole.id)
      setRoles(nextRoles)
      setCachedSalgesRoles(nextRoles)
      setSelectedRoleId(nextRoles[0]?.id || 'admin')

      await fetch('/api/sync-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', roleId: currentRole.id, updatedBy: 'admin' }),
      })
      toast.success(
        isAr ? `تم حذف الدور "${currentRole.nameAr}"` : `Rôle "${currentRole.name}" supprimé`
      )
    } catch {}
  }

  const filteredFlatScreens = useMemo(() => {
    const q = screenSearch.trim().toLowerCase()
    if (!q || !currentRole) return []
    const rows: Array<{
      l1: MenuItemNode
      l2: MenuItemNode
      l3?: MenuItemNode
    }> = []

    for (const l1 of currentRole.menuTree) {
      for (const l2 of l1.children || []) {
        if (l2.children && l2.children.length > 0) {
          for (const l3 of l2.children) {
            if (
              l1.label.toLowerCase().includes(q) ||
              l2.label.toLowerCase().includes(q) ||
              l3.label.toLowerCase().includes(q)
            ) {
              rows.push({ l1, l2, l3 })
            }
          }
        } else if (
          l1.label.toLowerCase().includes(q) ||
          l2.label.toLowerCase().includes(q)
        ) {
          rows.push({ l1, l2 })
        }
      }
    }
    return rows
  }, [currentRole, screenSearch])

  const usersWithCurrentRole = useMemo(
    () => assignedUsersMap.filter((u) => currentRole && u.roleIds.includes(currentRole.id)),
    [assignedUsersMap, currentRole]
  )

  if (!currentRole) return null

  return (
    <div className="w-full space-y-3 text-xs select-none text-slate-800">
      {/* Top Action & Role Selector Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-2xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? 'تعريف الأدوار، الشاشات وصلاحيات (الولوج · تغيير البيانات · الحذف)'
                  : 'Définition des Rôles SALGES, Écrans & Droits (Accès · Modification · Suppression)'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isAr
                  ? 'حدد لكل دور الشاشات المسموحة وصلاحيات المشاهدة والتعديل والحذف، ثم امنح الدور للمستعمل من شاشة Utilisateur'
                  : 'Configurez les écrans et actions autorisés par rôle, puis attribuez ces rôles aux comptes depuis l’écran Utilisateur'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/users/edit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 px-3 py-1.5 text-xs font-bold transition"
            >
              <Users className="h-3.5 w-3.5 text-sky-700" />
              <span>{isAr ? 'شاشة Utilisateur (منح الأدوار)' : 'Écran Utilisateur (Attribuer Rôles)'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setShowNewRoleModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? 'دور جديد' : 'Nouveau Rôle'}</span>
            </button>

            <button
              type="button"
              onClick={handleDuplicateCurrentRole}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isAr ? 'استنساخ' : 'Dupliquer'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveRoles}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white px-4 py-1.5 text-xs font-extrabold shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{isAr ? 'حفظ تعريف الدور' : 'Enregistrer le Rôle'}</span>
            </button>
          </div>
        </div>

        {/* Role Cards Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {roles.map((role) => {
            const isSelected = role.id === currentRole.id
            const sum = summarizeRolePermissions(role)
            const styles = ROLE_COLOR_STYLES[role.color] || ROLE_COLOR_STYLES.sky
            const holdersCount = assignedUsersMap.filter((u) => u.roleIds.includes(role.id)).length

            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition cursor-pointer shadow-2xs ${
                  isSelected ? styles.activeCard : styles.idleCard
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {isAr ? role.nameAr || role.name : role.name}
                    </div>
                    <div
                      className={`text-[10px] truncate mt-0.5 ${
                        isSelected ? 'text-white/85' : 'text-slate-500'
                      }`}
                    >
                      {isAr ? role.subtitleAr || role.subtitle : role.subtitle}
                    </div>
                  </div>
                  {isSelected ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
                  ) : (
                    <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                      {holdersCount} {isAr ? 'مستعمل' : 'util.'}
                    </span>
                  )}
                </div>

                <div
                  className={`mt-2 pt-1.5 border-t flex items-center justify-between text-[10px] font-semibold ${
                    isSelected ? 'border-white/20 text-white/95' : 'border-slate-100 text-slate-600'
                  }`}
                >
                  <span title={isAr ? 'شاشات الولوج' : 'Écrans autorisés'}>
                    👁️ {sum.viewScreens}/{sum.totalLeafScreens}
                  </span>
                  <span title={isAr ? 'صلاحية التعديل' : 'Modification autorisée'}>
                    ✏️ {sum.editScreens}
                  </span>
                  <span title={isAr ? 'صلاحية الحذف' : 'Suppression autorisée'}>
                    🗑️ {sum.deleteScreens}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Sub-navigation Tabs for Selected Role */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="bg-slate-100 border-b border-slate-200 px-3 pt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-end gap-1">
            {[
              {
                id: 'screens' as const,
                label: isAr
                  ? '1. الشاشات وصلاحيات (الولوج / التعديل / الحذف)'
                  : '1. Écrans & Droits (Accès / Modification / Suppression)',
                icon: Layers,
                badge: currentSummary
                  ? `${currentSummary.viewScreens}/${currentSummary.totalLeafScreens}`
                  : null,
              },
              {
                id: 'ops' as const,
                label: isAr
                  ? '2. الصلاحيات التشغيلية (المكتب و POS)'
                  : '2. Permissions Métier (Desktop & Mobile POS)',
                icon: Sliders,
                badge: currentSummary
                  ? `${currentSummary.desktopActiveCount + currentSummary.mobileActiveCount}`
                  : null,
              },
              {
                id: 'identity' as const,
                label: isAr
                  ? '3. معلومات الدور والمستعملون المرتبطون'
                  : '3. Identité du Rôle & Utilisateurs Affectés',
                icon: Users,
                badge: `${usersWithCurrentRole.length}`,
              },
            ].map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 rounded-t-lg border-t border-l border-r text-xs font-bold flex items-center gap-1.5 transition cursor-pointer -mb-px ${
                    active
                      ? 'bg-white text-[#0284c7] border-slate-200 border-b-white'
                      : 'bg-slate-200/60 text-slate-600 border-transparent hover:bg-white/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className="px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 pb-1.5">
            {currentRole.isSystem ? (
              <button
                type="button"
                onClick={handleResetSystemRole}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{isAr ? 'استعادة الافتراضي' : 'Réinitialiser défaut'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDeleteCustomRole}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[11px] font-bold text-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isAr ? 'حذف هذا الدور' : 'Supprimer ce rôle'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ================= TAB 1: SCREENS & CRUD MATRIX ================= */}
        {activeTab === 'screens' && (
          <div className="p-4 space-y-4">
            {/* Sidebar Main Sections Visibility */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold text-slate-800">
                    {isAr
                      ? 'الأقسام الرئيسية الظاهرة في شريط التنقل الجانبي لهذا الدور :'
                      : 'Rubriques Principales affichées dans la Barre Latérale pour ce Rôle :'}
                  </span>
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                    {currentRole.allowedSections.length}/{ALL_MAIN_SECTION_IDS.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentRole((r) => ({ ...r, allowedSections: [...ALL_MAIN_SECTION_IDS] }))
                    }
                    className="px-2 py-0.5 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10.5px] font-bold cursor-pointer"
                  >
                    {isAr ? 'تحديد كل الأقسام' : 'Toutes les rubriques'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCurrentRole((r) => ({ ...r, allowedSections: [] }))}
                    className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-[10.5px] font-bold cursor-pointer"
                  >
                    {isAr ? 'إلغاء الكل' : 'Aucune'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                {SALGES_MAIN_SECTIONS_META.map((sec) => {
                  const checked = currentRole.allowedSections.includes(sec.id)
                  return (
                    <label
                      key={sec.id}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer transition ${
                        checked
                          ? 'border-sky-400 bg-sky-50 text-sky-950 shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleSection(sec.id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0284c7]"
                      />
                      <span className="truncate">{isAr ? sec.labelAr : sec.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Quick CRUD Presets + Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={screenSearch}
                  onChange={(e) => setScreenSearch(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث عن شاشة أو وحدة (مثل: Facturation, Caisse, Réception, Clients)...'
                      : 'Rechercher un écran ou module (ex: Facturation, Caisse, Réception, Clients)...'
                  }
                  className="w-full pl-8 pr-7 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                />
                {screenSearch && (
                  <button
                    type="button"
                    onClick={() => setScreenSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600 mr-1">
                  {isAr ? 'تطبيق سريع :' : 'Profil rapide :'}
                </span>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('full')}
                  className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? '✓ ولوج + تعديل + حذف' : '✓ Accès + Modif + Supp'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('view_edit')}
                  className="px-2.5 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? '✏️ ولوج + تعديل (بدون حذف)' : '✏️ Accès + Modif (Sans Supp)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('readonly')}
                  className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? '👁️ قراءة فقط (ولوج فقط)' : '👁️ Lecture Seule (Accès)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('none')}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء الكل' : 'Tout retirer'}
                </button>
              </div>
            </div>

            {/* Legend Bar */}
            <div className="flex flex-wrap items-center gap-4 text-[11px] px-1 text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-sky-800">
                <Eye className="h-3.5 w-3.5 text-sky-600" />
                {isAr ? 'ولوج (Accès) : فتح الشاشة والاطلاع على البيانات' : 'Accès : Ouvrir l’écran et consulter les données'}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                <Edit3 className="h-3.5 w-3.5 text-emerald-600" />
                {isAr ? 'تعديل (Modif) : إضافة وتغيير وحفظ البيانات داخل الشاشة' : 'Modif : Créer, modifier et enregistrer des données'}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-rose-800">
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                {isAr ? 'حذف (Supp) : حذف السجلات أو إلغاء الوثائق داخل الشاشة' : 'Supp : Supprimer des enregistrements ou documents'}
              </span>
            </div>

            {/* Filtered Flat Table when searching OR 3-Level Cascade Matrix */}
            {screenSearch.trim() ? (
              <div className="border border-slate-300 rounded-lg overflow-hidden shadow-2xs">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300">
                    <tr>
                      <th className="py-2 px-3 text-left font-bold">
                        {isAr ? 'القسم / الوحدة / الشاشة' : 'Rubrique / Module / Écran'}
                      </th>
                      <th className="w-20 py-2 px-2 text-center font-bold text-sky-800 border-l border-slate-200">
                        {isAr ? 'ولوج' : 'Accès'}
                      </th>
                      <th className="w-20 py-2 px-2 text-center font-bold text-emerald-800 border-l border-slate-200">
                        {isAr ? 'تعديل' : 'Modif'}
                      </th>
                      <th className="w-20 py-2 px-2 text-center font-bold text-rose-800 border-l border-slate-200">
                        {isAr ? 'حذف' : 'Supp'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredFlatScreens.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                          {isAr ? 'لا توجد شاشة مطابقة للبحث' : 'Aucun écran trouvé'}
                        </td>
                      </tr>
                    ) : (
                      filteredFlatScreens.map(({ l1, l2, l3 }) => {
                        const target = l3 || l2
                        const level = l3 ? 3 : 2
                        const ids = l3
                          ? { l1Id: l1.id, l2Id: l2.id, l3Id: l3.id }
                          : { l1Id: l1.id, l2Id: l2.id }
                        const canView = Boolean(target.allowed)
                        const canEdit = Boolean(canView && (target.canEdit ?? canView))
                        const canDelete = Boolean(canView && (target.canDelete ?? false))

                        return (
                          <tr key={`${l1.id}-${l2.id}-${l3?.id || 'root'}`} className="hover:bg-slate-50">
                            <td className="py-2 px-3">
                              <span className="text-slate-400">{l1.label} › </span>
                              <span className="text-slate-600 font-semibold">{l2.label}</span>
                              {l3 && (
                                <>
                                  <span className="text-slate-400"> › </span>
                                  <span className="font-bold text-slate-900">{l3.label}</span>
                                </>
                              )}
                            </td>
                            <td className="py-2 px-2 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={canView}
                                onChange={() => handleToggleCrud(level, ids, 'view')}
                                className="h-4 w-4 rounded accent-[#0284c7] cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-2 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={canEdit}
                                onChange={() => handleToggleCrud(level, ids, 'edit')}
                                className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-2 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={canDelete}
                                onChange={() => handleToggleCrud(level, ids, 'delete')}
                                className="h-4 w-4 rounded accent-rose-600 cursor-pointer"
                              />
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {/* LEVEL 1 */}
                <div className="border border-slate-300 rounded-lg overflow-hidden shadow-2xs bg-white">
                  <div className="bg-[#f0f4f8] px-3 py-1.5 font-extrabold text-slate-800 border-b border-slate-300">
                    {isAr ? 'المستوى 1 : الأقسام الرئيسية' : 'Niveau 1 : Rubriques Principales'}
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left font-semibold">
                          {isAr ? 'القسم' : 'Rubrique'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-sky-800 border-l border-slate-200">
                          {isAr ? 'ولوج' : 'Accès'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">
                          {isAr ? 'تعديل' : 'Modif'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-rose-800 border-l border-slate-200">
                          {isAr ? 'حذف' : 'Supp'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentRole.menuTree.map((l1) => {
                        const isSelected = currentL1Node?.id === l1.id
                        const canView = Boolean(l1.allowed)
                        const canEdit = Boolean(canView && (l1.canEdit ?? canView))
                        const canDelete = Boolean(canView && (l1.canDelete ?? false))
                        return (
                          <tr
                            key={l1.id}
                            onClick={() => {
                              setSelectedL1(l1.id)
                              setSelectedL2(l1.children?.[0]?.id || '')
                            }}
                            className={`cursor-pointer transition ${
                              isSelected
                                ? 'bg-sky-100/90 font-bold text-sky-950'
                                : 'hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <td className="py-1.5 px-2.5">
                              {isSelected ? '▶ ' : ''}
                              {l1.label}
                            </td>
                            <td
                              className="py-1.5 px-1 text-center border-l border-slate-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={canView}
                                onChange={() => handleToggleCrud(1, { l1Id: l1.id }, 'view')}
                                className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                              />
                            </td>
                            <td
                              className="py-1.5 px-1 text-center border-l border-slate-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={canEdit}
                                onChange={() => handleToggleCrud(1, { l1Id: l1.id }, 'edit')}
                                className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td
                              className="py-1.5 px-1 text-center border-l border-slate-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={canDelete}
                                onChange={() => handleToggleCrud(1, { l1Id: l1.id }, 'delete')}
                                className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* LEVEL 2 */}
                <div className="border border-slate-300 rounded-lg overflow-hidden shadow-2xs bg-white">
                  <div className="bg-[#f0f4f8] px-3 py-1.5 font-extrabold text-slate-800 border-b border-slate-300 truncate">
                    {isAr
                      ? `المستوى 2 : وحدات (${currentL1Node?.label || ''})`
                      : `Niveau 2 : Modules (${currentL1Node?.label || ''})`}
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left font-semibold">
                          {isAr ? 'الوحدة' : 'Module'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-sky-800 border-l border-slate-200">
                          {isAr ? 'ولوج' : 'Accès'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">
                          {isAr ? 'تعديل' : 'Modif'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-rose-800 border-l border-slate-200">
                          {isAr ? 'حذف' : 'Supp'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentL1Node?.children?.length ? (
                        currentL1Node.children.map((l2) => {
                          const isSelected = currentL2Node?.id === l2.id
                          const canView = Boolean(l2.allowed)
                          const canEdit = Boolean(canView && (l2.canEdit ?? canView))
                          const canDelete = Boolean(canView && (l2.canDelete ?? false))
                          return (
                            <tr
                              key={l2.id}
                              onClick={() => setSelectedL2(l2.id)}
                              className={`cursor-pointer transition ${
                                isSelected
                                  ? 'bg-sky-100/90 font-bold text-sky-950'
                                  : 'hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <td className="py-1.5 px-2.5">
                                {isSelected ? '▶ ' : ''}
                                {l2.label}
                              </td>
                              <td
                                className="py-1.5 px-1 text-center border-l border-slate-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={canView}
                                  onChange={() =>
                                    handleToggleCrud(
                                      2,
                                      { l1Id: currentL1Node.id, l2Id: l2.id },
                                      'view'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                                />
                              </td>
                              <td
                                className="py-1.5 px-1 text-center border-l border-slate-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={canEdit}
                                  onChange={() =>
                                    handleToggleCrud(
                                      2,
                                      { l1Id: currentL1Node.id, l2Id: l2.id },
                                      'edit'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                                />
                              </td>
                              <td
                                className="py-1.5 px-1 text-center border-l border-slate-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={canDelete}
                                  onChange={() =>
                                    handleToggleCrud(
                                      2,
                                      { l1Id: currentL1Node.id, l2Id: l2.id },
                                      'delete'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                                />
                              </td>
                            </tr>
                          )
                        })
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-400 italic">
                            {isAr ? 'لا توجد وحدات فرعية' : 'Aucun sous-module'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* LEVEL 3 */}
                <div className="border border-slate-300 rounded-lg overflow-hidden shadow-2xs bg-white">
                  <div className="bg-[#f0f4f8] px-3 py-1.5 font-extrabold text-slate-800 border-b border-slate-300 truncate">
                    {isAr
                      ? `المستوى 3 : الشاشات (${currentL2Node?.label || ''})`
                      : `Niveau 3 : Écrans (${currentL2Node?.label || ''})`}
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left font-semibold">
                          {isAr ? 'الشاشة / العملية' : 'Écran / Action'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-sky-800 border-l border-slate-200">
                          {isAr ? 'ولوج' : 'Accès'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">
                          {isAr ? 'تعديل' : 'Modif'}
                        </th>
                        <th className="w-11 py-1.5 px-1 text-center font-bold text-rose-800 border-l border-slate-200">
                          {isAr ? 'حذف' : 'Supp'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentL1Node && currentL2Node?.children?.length ? (
                        currentL2Node.children.map((l3) => {
                          const canView = Boolean(l3.allowed)
                          const canEdit = Boolean(canView && (l3.canEdit ?? canView))
                          const canDelete = Boolean(canView && (l3.canDelete ?? false))
                          return (
                            <tr key={l3.id} className="hover:bg-slate-50 text-slate-700">
                              <td className="py-1.5 px-2.5 font-medium">{l3.label}</td>
                              <td className="py-1.5 px-1 text-center border-l border-slate-100">
                                <input
                                  type="checkbox"
                                  checked={canView}
                                  onChange={() =>
                                    handleToggleCrud(
                                      3,
                                      {
                                        l1Id: currentL1Node.id,
                                        l2Id: currentL2Node.id,
                                        l3Id: l3.id,
                                      },
                                      'view'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                                />
                              </td>
                              <td className="py-1.5 px-1 text-center border-l border-slate-100">
                                <input
                                  type="checkbox"
                                  checked={canEdit}
                                  onChange={() =>
                                    handleToggleCrud(
                                      3,
                                      {
                                        l1Id: currentL1Node.id,
                                        l2Id: currentL2Node.id,
                                        l3Id: l3.id,
                                      },
                                      'edit'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-1.5 px-1 text-center border-l border-slate-100">
                                <input
                                  type="checkbox"
                                  checked={canDelete}
                                  onChange={() =>
                                    handleToggleCrud(
                                      3,
                                      {
                                        l1Id: currentL1Node.id,
                                        l2Id: currentL2Node.id,
                                        l3Id: l3.id,
                                      },
                                      'delete'
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                                />
                              </td>
                            </tr>
                          )
                        })
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-400 italic">
                            {isAr ? 'ولوج مباشر (بدون شاشات فرعية إضافية)' : 'Accès direct au module'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: OPERATIONAL PERMISSIONS (DESKTOP + MOBILE) ================= */}
        {activeTab === 'ops' && (
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Desktop Permissions */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 overflow-hidden">
              <div className="bg-slate-100 border-b border-slate-200 px-3.5 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-slate-800">
                  <Monitor className="h-4 w-4 text-sky-600" />
                  <span>
                    {isAr ? 'صلاحيات المكتب والقيود (Desktop)' : 'Permissions & Verrouillages Bureau (Desktop)'}
                  </span>
                </div>
              </div>
              <div className="p-3 grid grid-cols-1 gap-1.5 max-h-[480px] overflow-y-auto">
                {DESKTOP_PERM_ITEMS.map((item) => {
                  const checked = Boolean(currentRole.desktopPerms?.[item.key])
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 cursor-pointer transition ${
                        checked
                          ? item.isBlock
                            ? 'border-amber-300 bg-amber-50 text-amber-950 font-semibold'
                            : 'border-emerald-300 bg-emerald-50/80 text-slate-900 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateCurrentRole((r) => ({
                              ...r,
                              desktopPerms: {
                                ...r.desktopPerms,
                                [item.key]: !checked,
                              },
                            }))
                          }
                          className="h-4 w-4 rounded accent-[#0284c7]"
                        />
                        <span>{isAr ? item.labelAr : item.label}</span>
                      </div>
                      {item.isBlock && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[9.5px] font-bold">
                          <Lock className="h-2.5 w-2.5 inline mr-0.5" />
                          {isAr ? 'قيد منع' : 'Blocage'}
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Mobile POS Permissions */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 overflow-hidden">
              <div className="bg-slate-100 border-b border-slate-200 px-3.5 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-slate-800">
                  <Smartphone className="h-4 w-4 text-sky-600" />
                  <span>
                    {isAr ? 'صلاحيات تطبيق الميدان (Mobile POS)' : 'Permissions Application Terrain (Mobile POS)'}
                  </span>
                </div>
              </div>
              <div className="p-3 grid grid-cols-1 gap-1.5 max-h-[480px] overflow-y-auto">
                {MOBILE_PERM_ITEMS.map((item) => {
                  const checked = Boolean(currentRole.mobilePerms?.[item.key])
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 cursor-pointer transition ${
                        checked
                          ? item.isWarn
                            ? 'border-rose-300 bg-rose-50 text-rose-950 font-semibold'
                            : 'border-sky-300 bg-sky-50/80 text-slate-900 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateCurrentRole((r) => ({
                              ...r,
                              mobilePerms: {
                                ...r.mobilePerms,
                                [item.key]: !checked,
                              },
                            }))
                          }
                          className="h-4 w-4 rounded accent-[#0284c7]"
                        />
                        <span>{isAr ? item.labelAr : item.label}</span>
                      </div>
                      {item.isWarn && (
                        <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[9.5px] font-bold">
                          {isAr ? 'حساس' : 'Sensible'}
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: ROLE IDENTITY & ASSIGNED USERS ================= */}
        {activeTab === 'identity' && (
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Role Metadata Form */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <h3 className="font-extrabold text-slate-900 text-xs border-b border-slate-200 pb-2">
                {isAr ? 'بطاقة تعريف الدور' : 'Fiche Descriptive du Rôle'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'الاسم (فرنسي) :' : 'Nom du Rôle (FR) :'}
                  </label>
                  <input
                    type="text"
                    value={currentRole.name}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({ ...r, name: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'الاسم (عربي) :' : 'Nom du Rôle (AR) :'}
                  </label>
                  <input
                    type="text"
                    value={currentRole.nameAr}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({ ...r, nameAr: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'رمز الدور (Code) :' : 'Code Technique :'}
                  </label>
                  <input
                    type="text"
                    value={currentRole.code}
                    disabled={currentRole.isSystem}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({ ...r, code: e.target.value.toUpperCase() }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-mono disabled:bg-slate-100"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'لوحة القيادة الذكية المرتبطة :' : 'Cockpit Intelligent Associé :'}
                  </label>
                  <select
                    value={currentRole.workspaceCockpit}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({
                        ...r,
                        workspaceCockpit: e.target.value as SmartRoleId,
                      }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="admin">SALGES Admin (Direction)</option>
                    <option value="magasinier">SALGES Magasin (Quai & Stock)</option>
                    <option value="comptable">SALGES Finance (Clôture & Caisse)</option>
                    <option value="superviseur">SALGES Superviseur (Ventes & GPS)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'العنوان الفرعي :' : 'Sous-titre :'}
                  </label>
                  <input
                    type="text"
                    value={currentRole.subtitle}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({ ...r, subtitle: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700">
                    {isAr ? 'لون الشارة :' : 'Couleur Distinctive :'}
                  </label>
                  <select
                    value={currentRole.color}
                    onChange={(e) =>
                      updateCurrentRole((r) => ({
                        ...r,
                        color: e.target.value as SalgesRoleColor,
                      }))
                    }
                    className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="slate">Slate (Admin)</option>
                    <option value="emerald">Émeraude (Magasin)</option>
                    <option value="purple">Violet (Finance)</option>
                    <option value="sky">Bleu Ciel (Superviseur)</option>
                    <option value="amber">Ambre (POS / Terrain)</option>
                    <option value="rose">Rose (Audit / Contrôle)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-slate-700">
                  {isAr ? 'وصف مهام وصلاحيات الدور :' : 'Description du Rôle :'}
                </label>
                <textarea
                  rows={3}
                  value={currentRole.description}
                  onChange={(e) =>
                    updateCurrentRole((r) => ({ ...r, description: e.target.value }))
                  }
                  className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Users Assigned to this Role */}
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="bg-slate-100 border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between">
                <div className="font-extrabold text-slate-800 flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-600" />
                  <span>
                    {isAr
                      ? `المستعملون الممنوح لهم دور "${currentRole.nameAr}" (${usersWithCurrentRole.length})`
                      : `Utilisateurs ayant le rôle "${currentRole.name}" (${usersWithCurrentRole.length})`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => router.push('/admin/users/edit')}
                  className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? '+ منح لمستعمل' : '+ Attribuer à un utilisateur'}
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-left font-bold">{isAr ? 'المستعمل' : 'Code / Login'}</th>
                      <th className="py-2 px-3 text-left font-bold">{isAr ? 'الاسم الكامل' : 'Nom Complet'}</th>
                      <th className="py-2 px-3 text-left font-bold">{isAr ? 'الوكالة' : 'Agence'}</th>
                      <th className="py-2 px-3 text-right font-bold">{isAr ? 'إدارة' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersWithCurrentRole.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                          {isAr
                            ? 'لم يُمنح هذا الدور لأي مستعمل بعد — افتح شاشة Utilisateur لمنحه'
                            : 'Aucun utilisateur affecté à ce rôle — ouvrez l’écran Utilisateur pour l’attribuer'}
                        </td>
                      </tr>
                    ) : (
                      usersWithCurrentRole.map((u) => (
                        <tr key={u.username} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-sky-900">{u.username}</td>
                          <td className="py-2 px-3 font-semibold">{u.fullName}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{u.defaultAgency}</td>
                          <td className="py-2 px-3 text-right">
                            <Link
                              href={`/admin/users/edit?user=${encodeURIComponent(u.username)}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10.5px] font-bold"
                            >
                              <span>{isAr ? 'فتح البطاقة' : 'Fiche Utilisateur'}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Create New Custom Role */}
      {showNewRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <span className="font-extrabold text-xs">
                {isAr ? '➕ تعريف دور SALGES جديد' : '➕ Créer un Nouveau Rôle SALGES'}
              </span>
              <button
                type="button"
                onClick={() => setShowNewRoleModal(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'اسم الدور (FR) * :' : 'Nom du Rôle (FR) * :'}
                  </label>
                  <input
                    type="text"
                    value={newRoleForm.name}
                    onChange={(e) => setNewRoleForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ex: SALGES Auditeur"
                    className="border border-slate-300 rounded-md px-2.5 py-1.5"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'اسم الدور (AR) :' : 'Nom du Rôle (AR) :'}
                  </label>
                  <input
                    type="text"
                    value={newRoleForm.nameAr}
                    onChange={(e) => setNewRoleForm((p) => ({ ...p, nameAr: e.target.value }))}
                    placeholder="مثال: SALGES المراقب المالي"
                    className="border border-slate-300 rounded-md px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'رمز الدور :' : 'Code du Rôle :'}
                  </label>
                  <input
                    type="text"
                    value={newRoleForm.code}
                    onChange={(e) => setNewRoleForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder="SALGES_AUDITEUR"
                    className="border border-slate-300 rounded-md px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'نسخ الصلاحيات الأولية من :' : 'Copier la base depuis :'}
                  </label>
                  <select
                    value={newRoleForm.baseRoleId}
                    onChange={(e) => setNewRoleForm((p) => ({ ...p, baseRoleId: e.target.value }))}
                    className="border border-slate-300 rounded-md px-2.5 py-1.5 font-semibold"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isAr ? r.nameAr || r.name : r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'لوحة القيادة الذكية :' : 'Cockpit Associé :'}
                  </label>
                  <select
                    value={newRoleForm.workspaceCockpit}
                    onChange={(e) =>
                      setNewRoleForm((p) => ({
                        ...p,
                        workspaceCockpit: e.target.value as SmartRoleId,
                      }))
                    }
                    className="border border-slate-300 rounded-md px-2.5 py-1.5 font-semibold"
                  >
                    <option value="admin">SALGES Admin</option>
                    <option value="magasinier">SALGES Magasin</option>
                    <option value="comptable">SALGES Finance</option>
                    <option value="superviseur">SALGES Superviseur</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700">
                    {isAr ? 'اللون :' : 'Couleur :'}
                  </label>
                  <select
                    value={newRoleForm.color}
                    onChange={(e) =>
                      setNewRoleForm((p) => ({
                        ...p,
                        color: e.target.value as SalgesRoleColor,
                      }))
                    }
                    className="border border-slate-300 rounded-md px-2.5 py-1.5 font-semibold"
                  >
                    <option value="sky">Bleu Ciel</option>
                    <option value="emerald">Émeraude</option>
                    <option value="purple">Violet</option>
                    <option value="amber">Ambre</option>
                    <option value="rose">Rose</option>
                    <option value="slate">Slate</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-bold text-slate-700">
                  {isAr ? 'وصف مختصر :' : 'Sous-titre / Fonction :'}
                </label>
                <input
                  type="text"
                  value={newRoleForm.subtitle}
                  onChange={(e) => setNewRoleForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="Ex: Consultation & contrôle sans suppression"
                  className="border border-slate-300 rounded-md px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewRoleModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                onClick={handleCreateCustomRole}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {isAr ? 'إنشاء وضبط الصلاحيات' : 'Créer & Configurer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
