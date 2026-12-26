import {
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  mergeMenuTreeWithMaster,
  mergeMenuTreesUnion,
  setAllMenuCrudPreset,
  type MenuItemNode,
  type ScreenCrudPermissions,
} from '@/lib/menu-permissions-tree'
import type { SmartRoleId } from '@/lib/smart-alerts'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'

export type SalgesRoleColor = 'sky' | 'emerald' | 'purple' | 'amber' | 'slate' | 'rose'

export type SalgesMainSectionId =
  | 'agences'
  | 'utilisateurs'
  | 'achats'
  | 'ventes'
  | 'pos'
  | 'commandes'
  | 'stock'
  | 'articles'
  | 'clients'
  | 'fournisseurs'
  | 'vendeurs'
  | 'objectifs'
  | 'emballages-rendus'
  | 'comptabilite'
  | 'situations'
  | 'outils'

export const SALGES_MAIN_SECTIONS_META: Array<{
  id: SalgesMainSectionId
  label: string
  labelAr: string
}> = [
  { id: 'agences', label: 'Agences & Dépôts', labelAr: 'الوكالات والمستودعات' },
  { id: 'utilisateurs', label: 'Utilisateurs & Rôles', labelAr: 'المستخدمون والأدوار' },
  { id: 'achats', label: 'Achats', labelAr: 'المشتريات' },
  { id: 'ventes', label: 'Ventes', labelAr: 'المبيعات' },
  { id: 'pos', label: 'Système POS', labelAr: 'نظام POS' },
  { id: 'commandes', label: 'Commandes & Chargement', labelAr: 'الطلبيات والشحن' },
  { id: 'stock', label: 'Stock & Inventaire', labelAr: 'المخزون والجرد' },
  { id: 'articles', label: 'Articles & Tarifs', labelAr: 'المواد والأسعار' },
  { id: 'clients', label: 'Clients', labelAr: 'الزبائن' },
  { id: 'fournisseurs', label: 'Fournisseurs', labelAr: 'الموردون' },
  { id: 'vendeurs', label: 'Vendeurs & Tournées', labelAr: 'البائعون والجولات' },
  { id: 'objectifs', label: 'Objectifs & Commissions', labelAr: 'الأهداف والعمولات' },
  { id: 'emballages-rendus', label: 'Emballages & Rendus', labelAr: 'التغليف والمرتجعات' },
  { id: 'comptabilite', label: 'Comptabilité & Trésorerie', labelAr: 'المحاسبة والخزينة' },
  { id: 'situations', label: 'Situations & États', labelAr: 'الوضعيات والتقارير' },
  { id: 'outils', label: 'Outils & Paramètres', labelAr: 'الأدوات والإعدادات' },
]

export const ALL_MAIN_SECTION_IDS: SalgesMainSectionId[] = SALGES_MAIN_SECTIONS_META.map(
  (s) => s.id
)

export interface SalgesRoleDefinition {
  id: string
  code: string
  name: string
  nameAr: string
  subtitle: string
  subtitleAr: string
  description: string
  color: SalgesRoleColor
  workspaceCockpit: SmartRoleId
  posTypeDefault: string
  isSystem: boolean
  allowedSections: SalgesMainSectionId[]
  menuTree: MenuItemNode[]
  desktopPerms: Record<string, boolean>
  mobilePerms: Record<string, boolean>
  updatedAt?: string
  updatedBy?: string
}

export interface StoredRolesDoc {
  roles: SalgesRoleDefinition[]
  updatedAt?: string
  updatedBy?: string
}

export interface RolePermissionSummary {
  totalLeafScreens: number
  viewScreens: number
  editScreens: number
  deleteScreens: number
  sectionsCount: number
  desktopActiveCount: number
  mobileActiveCount: number
}

export interface EffectiveUserRolesResult {
  roleIds: string[]
  roles: SalgesRoleDefinition[]
  primaryRole: SalgesRoleDefinition
  allowedSections: SalgesMainSectionId[]
  menuTree: MenuItemNode[]
  desktopPerms: Record<string, boolean>
  mobilePerms: Record<string, boolean>
}

export const ROLES_LOCAL_STORAGE_KEY = 'salges_defined_roles_v1'

export const DEFAULT_MOBILE_PERMS_TEMPLATE: Record<string, boolean> = {
  suppTicket: false,
  credit: true,
  prevente: true,
  venteDirect: true,
  avoir: true,
  reglement: true,
  livraisonCmds: true,
  ajClient: true,
  modeReglement: true,
  remiseClient: true,
  cacherCA: false,
  modifierClient: false,
  affectationArticles: true,
  changesMobile: true,
  modifierCmds: true,
  saisirCharges: true,
  quotaCmds: false,
}

export const DEFAULT_DESKTOP_PERMS_TEMPLATE: Record<string, boolean> = {
  allCaisses: false,
  allBanques: false,
  consultationPA: false,
  userAdmin: false,
  modifierPvRemise: false,
  transfertAllAgencies: false,
  suggestionPA: false,
  userPos: false,
  consultationEtatFournisseur: false,
  bloquerModifBLOld: true,
  bloquerRegBanque: false,
  bloquerRegEffetCheque: false,
  bloquerModifBLRegle: true,
  modifMasseQtPackCmd: false,
  validationChequesCS: false,
  affectationTypeClient: false,
  bloquerModifMvmsCaisse: true,
  validerPrepaChargement: false,
}

function buildRoleTree(config: {
  fullAll?: boolean
  allowedL1Ids?: string[]
  allowedL2Ids?: string[]
  readOnlyL1Ids?: string[]
  canDeleteL1Ids?: string[]
}): MenuItemNode[] {
  const base = cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE)
  if (config.fullAll) {
    return setAllMenuCrudPreset(base, 'full')
  }

  const l1Set = new Set(config.allowedL1Ids || [])
  const l2Set = new Set(config.allowedL2Ids || [])
  const roSet = new Set(config.readOnlyL1Ids || [])
  const delSet = new Set(config.canDeleteL1Ids || [])

  const applyFlagsRecursive = (
    nodes: MenuItemNode[] | undefined,
    allowed: boolean,
    canEdit: boolean,
    canDelete: boolean
  ): MenuItemNode[] | undefined => {
    if (!nodes) return undefined
    return nodes.map((n) => ({
      ...n,
      allowed,
      canEdit,
      canDelete,
      children: applyFlagsRecursive(n.children, allowed, canEdit, canDelete),
    }))
  }

  return base.map((l1) => {
    const l1Direct = l1Set.has(l1.id)
    const isRo = roSet.has(l1.id)
    const canDel = delSet.has(l1.id)

    const nextChildren = l1.children?.map((l2) => {
      const l2Allowed = l1Direct || l2Set.has(l2.id)
      const l2Edit = l2Allowed && !isRo
      const l2Del = l2Edit && canDel
      return {
        ...l2,
        allowed: l2Allowed,
        canEdit: l2Edit,
        canDelete: l2Del,
        children: applyFlagsRecursive(l2.children, l2Allowed, l2Edit, l2Del),
      }
    })

    const anyChildAllowed = nextChildren?.some((c) => c.allowed) ?? l1Direct
    const anyChildEdit = nextChildren?.some((c) => Boolean(c.canEdit)) ?? (l1Direct && !isRo)
    const anyChildDel = nextChildren?.some((c) => Boolean(c.canDelete)) ?? (l1Direct && canDel)

    return {
      ...l1,
      allowed: anyChildAllowed,
      canEdit: anyChildAllowed && anyChildEdit,
      canDelete: anyChildAllowed && anyChildDel,
      children: nextChildren,
    }
  })
}

export function getDefaultSalgesRoles(): SalgesRoleDefinition[] {
  return [
    {
      id: 'admin',
      code: 'SALGES_ADMIN',
      name: 'SALGES Admin',
      nameAr: 'SALGES الإدارة',
      subtitle: 'Direction Générale & Gouvernance Totale',
      subtitleAr: 'الإدارة العامة والتحكم الشامل',
      description:
        'Accès intégral à toutes les rubriques, création, modification et suppression sur tous les écrans, gestion des utilisateurs et définition des rôles.',
      color: 'slate',
      workspaceCockpit: 'admin',
      posTypeDefault: 'ADMIN',
      isSystem: true,
      allowedSections: [...ALL_MAIN_SECTION_IDS],
      menuTree: buildRoleTree({ fullAll: true }),
      desktopPerms: {
        allCaisses: true,
        allBanques: true,
        consultationPA: true,
        userAdmin: true,
        modifierPvRemise: true,
        transfertAllAgencies: true,
        suggestionPA: true,
        userPos: true,
        consultationEtatFournisseur: true,
        bloquerModifBLOld: false,
        bloquerRegBanque: false,
        bloquerRegEffetCheque: false,
        bloquerModifBLRegle: false,
        modifMasseQtPackCmd: true,
        validationChequesCS: true,
        affectationTypeClient: true,
        bloquerModifMvmsCaisse: false,
        validerPrepaChargement: true,
      },
      mobilePerms: {
        ...DEFAULT_MOBILE_PERMS_TEMPLATE,
        suppTicket: true,
        modifierClient: true,
      },
    },
    {
      id: 'magasinier',
      code: 'SALGES_MAGASIN',
      name: 'SALGES Magasin',
      nameAr: 'SALGES المستودع',
      subtitle: 'Quai, Réceptions, Stock & Chargements',
      subtitleAr: 'الرصيف، الاستلام، المخزون والشحن',
      description:
        'Gestion des réceptions fournisseurs, préparations de chargement camions, inventaires stock, transferts inter-dépôts et contrôle des emballages/rendus.',
      color: 'emerald',
      workspaceCockpit: 'magasinier',
      posTypeDefault: 'MAGASINIER',
      isSystem: true,
      allowedSections: [
        'agences',
        'achats',
        'pos',
        'commandes',
        'stock',
        'articles',
        'fournisseurs',
        'emballages-rendus',
      ],
      menuTree: buildRoleTree({
        allowedL1Ids: ['achats', 'emballages-rendus'],
        allowedL2Ids: [
          'g-cockpit',
          'g-change-agency',
          'pos-chargement-stock-hub',
          's-stock',
          'o-transferts',
          'o-referentiel',
          'o-barcodes-hub',
          'o-production-hub',
        ],
        canDeleteL1Ids: [],
      }),
      desktopPerms: {
        ...DEFAULT_DESKTOP_PERMS_TEMPLATE,
        transfertAllAgencies: true,
        modifMasseQtPackCmd: true,
        validerPrepaChargement: true,
        bloquerRegBanque: true,
        bloquerRegEffetCheque: true,
      },
      mobilePerms: {
        ...DEFAULT_MOBILE_PERMS_TEMPLATE,
        credit: false,
        prevente: false,
        venteDirect: false,
        avoir: false,
        reglement: false,
        ajClient: false,
        modeReglement: false,
        remiseClient: false,
        cacherCA: true,
        saisirCharges: false,
      },
    },
    {
      id: 'comptable',
      code: 'SALGES_FINANCE',
      name: 'SALGES Finance',
      nameAr: 'SALGES المالية',
      subtitle: 'Comptabilité, Caisses, Banques & Clôture 60s',
      subtitleAr: 'المحاسبة، الصناديق، البنوك وإغلاق البائعين',
      description:
        'Guichet clôture vendeur 60s, trésorerie caisses et banques, portefeuille chèques/impayés, lettrage clients/fournisseurs et états financiers.',
      color: 'purple',
      workspaceCockpit: 'comptable',
      posTypeDefault: 'COMPTABLE',
      isSystem: true,
      allowedSections: [
        'agences',
        'pos',
        'clients',
        'fournisseurs',
        'objectifs',
        'emballages-rendus',
        'comptabilite',
        'situations',
        'outils',
      ],
      menuTree: buildRoleTree({
        allowedL1Ids: ['comptabilite', 'situations', 'objectifs'],
        allowedL2Ids: [
          'g-cockpit',
          'g-change-agency',
          'a-fact',
          'a-etats',
          'v-fact',
          'pos-cloture-caisse-hub', // inclut pos-sync-health (/admin/sync-health)
          'pos-audit-log', // inclut /admin/audit-log
          'pos-fleet-dashboard', // inclut /admin/fleet (Tableau de Flotte & GPS Live)          'pos-audit-log', // inclut /admin/audit-log
          'pos-fleet-dashboard', // inclut /admin/fleet (Tableau de Flotte & GPS Live)
          'pos-fleet-dashboard', // inclut /admin/fleet (Tableau de Flotte & GPS Live)
          'emb-controle',
          'o-referentiel',
        ],
        readOnlyL1Ids: ['objectifs'],
        canDeleteL1Ids: [],
      }),
      desktopPerms: {
        ...DEFAULT_DESKTOP_PERMS_TEMPLATE,
        allCaisses: true,
        allBanques: true,
        consultationPA: true,
        suggestionPA: true,
        consultationEtatFournisseur: true,
        validationChequesCS: true,
        affectationTypeClient: true,
        bloquerModifMvmsCaisse: false,
      },
      mobilePerms: {
        ...DEFAULT_MOBILE_PERMS_TEMPLATE,
        credit: false,
        prevente: false,
        venteDirect: false,
        avoir: false,
        livraisonCmds: false,
        ajClient: false,
        remiseClient: false,
        modifierClient: true,
        affectationArticles: false,
        changesMobile: false,
        modifierCmds: false,
      },
    },
    {
      id: 'superviseur',
      code: 'SALGES_SUPERVISEUR',
      name: 'SALGES Superviseur',
      nameAr: 'SALGES المشرف',
      subtitle: 'Pilotage Commercial, Tournées GPS & Objectifs',
      subtitleAr: 'القيادة التجارية، تتبع الجولات والأهداف',
      description:
        'Suivi commercial des ventes, tournées GPS en direct, objectifs et commissions vendeurs, gestion fichier clients, secteurs et grilles tarifaires.',
      color: 'sky',
      workspaceCockpit: 'superviseur',
      posTypeDefault: 'SUPERVISEUR',
      isSystem: true,
      allowedSections: [
        'agences',
        'ventes',
        'pos',
        'commandes',
        'clients',
        'vendeurs',
        'objectifs',
        'situations',
      ],
      menuTree: buildRoleTree({
        allowedL1Ids: ['ventes', 'pos', 'objectifs'],
        allowedL2Ids: [
          'g-cockpit',
          'g-change-agency',
          'g-perf',
          'c-rentabilite',
          's-tiers-hub',
          's-stats-hub',
          'o-referentiel',
        ],
        canDeleteL1Ids: [],
      }),
      desktopPerms: {
        ...DEFAULT_DESKTOP_PERMS_TEMPLATE,
        modifierPvRemise: true,
        userPos: true,
        affectationTypeClient: true,
      },
      mobilePerms: {
        ...DEFAULT_MOBILE_PERMS_TEMPLATE,
        modifierClient: true,
      },
    },
    {
      id: 'vendeur_pda',
      code: 'SALGES_VENDEUR',
      name: 'SALGES Vendeur POS',
      nameAr: 'SALGES بائع POS',
      subtitle: 'Vente Terrain, Préventes & Encaissements Mobile',
      subtitleAr: 'البيع الميداني، الطلبيات والتحصيل عبر POS',
      description:
        'Opérations terrain POS : bons de livraison vendeurs, préventes commandes, encaissements clients et consultation parcours.',
      color: 'amber',
      workspaceCockpit: 'superviseur',
      posTypeDefault: 'VENDEUR',
      isSystem: true,
      allowedSections: ['ventes', 'pos', 'commandes', 'clients'],
      menuTree: buildRoleTree({
        allowedL2Ids: [
          'v-bl',
          'v-cmd',
          'v-pos',
          'pos-terminal-ventes-hub',
          'pos-terrain-gps-hub',
          'o-clients',
        ],
        canDeleteL1Ids: [],
      }),
      desktopPerms: {
        ...DEFAULT_DESKTOP_PERMS_TEMPLATE,
        userPos: true,
        bloquerRegBanque: true,
      },
      mobilePerms: {
        ...DEFAULT_MOBILE_PERMS_TEMPLATE,
        quotaCmds: true,
      },
    },
  ]
}

export function slugifyRoleId(raw: string): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return clean || `role_${Date.now()}`
}

export function normalizeRoleDefinition(
  input: Partial<SalgesRoleDefinition> & { id: string },
  fallback?: SalgesRoleDefinition
): SalgesRoleDefinition {
  const validSections = new Set<string>(ALL_MAIN_SECTION_IDS)
  const rawSections = Array.isArray(input.allowedSections)
    ? input.allowedSections.filter((s): s is SalgesMainSectionId => validSections.has(s))
    : fallback?.allowedSections || ['agences']

  return {
    id: input.id.trim(),
    code:
      (input.code || fallback?.code || input.id.toUpperCase()).trim() ||
      input.id.toUpperCase(),
    name: (input.name || fallback?.name || input.id).trim(),
    nameAr: (input.nameAr || fallback?.nameAr || input.name || input.id).trim(),
    subtitle: (input.subtitle ?? fallback?.subtitle ?? '').trim(),
    subtitleAr: (input.subtitleAr ?? fallback?.subtitleAr ?? '').trim(),
    description: (input.description ?? fallback?.description ?? '').trim(),
    color: input.color || fallback?.color || 'sky',
    workspaceCockpit: input.workspaceCockpit || fallback?.workspaceCockpit || 'admin',
    posTypeDefault: input.posTypeDefault || fallback?.posTypeDefault || 'OPERATEUR',
    isSystem: typeof input.isSystem === 'boolean' ? input.isSystem : Boolean(fallback?.isSystem),
    allowedSections: rawSections,
    menuTree: mergeMenuTreeWithMaster(
      Array.isArray(input.menuTree) && input.menuTree.length > 0
        ? input.menuTree
        : fallback?.menuTree,
      SALGES_MENU_PERMISSIONS_TREE
    ),
    desktopPerms: {
      ...DEFAULT_DESKTOP_PERMS_TEMPLATE,
      ...(fallback?.desktopPerms || {}),
      ...(input.desktopPerms || {}),
    },
    mobilePerms: {
      ...DEFAULT_MOBILE_PERMS_TEMPLATE,
      ...(fallback?.mobilePerms || {}),
      ...(input.mobilePerms || {}),
    },
    updatedAt: input.updatedAt || fallback?.updatedAt,
    updatedBy: input.updatedBy || fallback?.updatedBy,
  }
}

export function mergeRolesWithDefaults(
  savedRoles: SalgesRoleDefinition[] | null | undefined
): SalgesRoleDefinition[] {
  const defaults = getDefaultSalgesRoles()
  if (!Array.isArray(savedRoles) || savedRoles.length === 0) {
    return defaults
  }

  const savedById = new Map<string, SalgesRoleDefinition>()
  for (const r of savedRoles) {
    if (r && typeof r.id === 'string' && r.id.trim()) {
      savedById.set(r.id.trim(), r)
    }
  }

  const result: SalgesRoleDefinition[] = []
  const seen = new Set<string>()

  for (const def of defaults) {
    const saved = savedById.get(def.id)
    result.push(saved ? normalizeRoleDefinition({ ...saved, isSystem: true }, def) : def)
    seen.add(def.id)
  }

  for (const [id, saved] of savedById.entries()) {
    if (!seen.has(id)) {
      result.push(normalizeRoleDefinition(saved))
      seen.add(id)
    }
  }

  return result
}

export function summarizeRolePermissions(role: SalgesRoleDefinition): RolePermissionSummary {
  let totalLeafScreens = 0
  let viewScreens = 0
  let editScreens = 0
  let deleteScreens = 0

  const walk = (nodes: MenuItemNode[]) => {
    for (const node of nodes) {
      if (node.children && node.children.length > 0) {
        walk(node.children)
      } else {
        totalLeafScreens += 1
        if (node.allowed) {
          viewScreens += 1
          if (node.canEdit ?? node.allowed) editScreens += 1
          if (node.canDelete ?? false) deleteScreens += 1
        }
      }
    }
  }

  walk(role.menuTree || [])

  return {
    totalLeafScreens,
    viewScreens,
    editScreens,
    deleteScreens,
    sectionsCount: Array.isArray(role.allowedSections) ? role.allowedSections.length : 0,
    desktopActiveCount: Object.values(role.desktopPerms || {}).filter(Boolean).length,
    mobileActiveCount: Object.values(role.mobilePerms || {}).filter(Boolean).length,
  }
}

export function inferRoleIdFromLegacyPosType(posType?: string, legacyRole?: string): string {
  const upper = String(posType || '').trim().toUpperCase()
  if (upper === 'ADMIN' || legacyRole === 'admin') return 'admin'
  if (upper === 'MAGASINIER') return 'magasinier'
  if (upper === 'COMPTABLE') return 'comptable'
  if (upper === 'SUPERVISEUR') return 'superviseur'
  if (upper === 'VENDEUR' || legacyRole === 'seller') return 'vendeur_pda'
  return 'magasinier'
}

export function computeEffectivePermissionsForRoles(
  roleIds: string[],
  allRoles: SalgesRoleDefinition[] = getDefaultSalgesRoles()
): EffectiveUserRolesResult {
  const catalog = mergeRolesWithDefaults(allRoles)
  const matched = roleIds
    .map((id) => catalog.find((r) => r.id === id))
    .filter((r): r is SalgesRoleDefinition => Boolean(r))

  // Never fall back to full admin when roleIds are empty or refer to a deleted role
  const leastPrivilegeFallback =
    catalog.find((r) => r.id === 'magasinier') ||
    catalog.find((r) => r.id !== 'admin') ||
    catalog[0]
  const effectiveRoles = matched.length > 0 ? matched : [leastPrivilegeFallback]
  const primaryRole = effectiveRoles[0]

  const sectionSet = new Set<SalgesMainSectionId>()
  for (const r of effectiveRoles) {
    for (const sec of r.allowedSections) {
      sectionSet.add(sec)
    }
  }

  const mergedTree = mergeMenuTreesUnion(effectiveRoles.map((r) => r.menuTree))

  // Merge operational flags: positive capability flags use OR; restriction flags (bloquer*/cacher*) use AND
  const mergedDesktop: Record<string, boolean> = { ...DEFAULT_DESKTOP_PERMS_TEMPLATE }
  for (const key of Object.keys(mergedDesktop)) {
    const isBlockFlag = key.startsWith('bloquer')
    mergedDesktop[key] = isBlockFlag
      ? effectiveRoles.every((r) => Boolean(r.desktopPerms?.[key]))
      : effectiveRoles.some((r) => Boolean(r.desktopPerms?.[key]))
  }

  const mergedMobile: Record<string, boolean> = { ...DEFAULT_MOBILE_PERMS_TEMPLATE }
  for (const key of Object.keys(mergedMobile)) {
    const isRestriction = key.startsWith('cacher')
    mergedMobile[key] = isRestriction
      ? effectiveRoles.every((r) => Boolean(r.mobilePerms?.[key]))
      : effectiveRoles.some((r) => Boolean(r.mobilePerms?.[key]))
  }

  return {
    roleIds: effectiveRoles.map((r) => r.id),
    roles: effectiveRoles,
    primaryRole,
    allowedSections: ALL_MAIN_SECTION_IDS.filter((s) => sectionSet.has(s)),
    menuTree: mergedTree,
    desktopPerms: mergedDesktop,
    mobilePerms: mergedMobile,
  }
}

export function getCachedSalgesRoles(): SalgesRoleDefinition[] {
  if (typeof window === 'undefined') return getDefaultSalgesRoles()
  try {
    const raw = safeLocalStorageGetItem(ROLES_LOCAL_STORAGE_KEY)
    if (!raw) return getDefaultSalgesRoles()
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return mergeRolesWithDefaults(parsed)
    }
  } catch {}
  return getDefaultSalgesRoles()
}

export function setCachedSalgesRoles(
  roles: SalgesRoleDefinition[],
  options?: { silent?: boolean }
): void {
  if (typeof window === 'undefined') return
  try {
    safeLocalStorageSetItem(ROLES_LOCAL_STORAGE_KEY, JSON.stringify(roles))
    if (!options?.silent) {
      window.dispatchEvent(new CustomEvent('salges_roles_updated', { detail: roles }))
    }
  } catch {}
}

export const ROLE_COLOR_STYLES: Record<
  SalgesRoleColor,
  { badge: string; activeCard: string; idleCard: string; pillActive: string }
> = {
  slate: {
    badge: 'bg-slate-800 text-white border-slate-900',
    activeCard: 'bg-slate-800 text-white border-slate-900 ring-2 ring-slate-300',
    idleCard: 'bg-white text-slate-900 border-slate-300 hover:border-slate-500 hover:bg-slate-50',
    pillActive: 'bg-slate-700 text-white ring-2 ring-slate-300/60',
  },
  emerald: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    activeCard: 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-300',
    idleCard: 'bg-white text-emerald-950 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/60',
    pillActive: 'bg-emerald-600 text-white ring-2 ring-emerald-300/60',
  },
  purple: {
    badge: 'bg-purple-100 text-purple-800 border-purple-300',
    activeCard: 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300',
    idleCard: 'bg-white text-purple-950 border-purple-200 hover:border-purple-400 hover:bg-purple-50/60',
    pillActive: 'bg-purple-600 text-white ring-2 ring-purple-300/60',
  },
  sky: {
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
    activeCard: 'bg-[#0284c7] text-white border-sky-700 ring-2 ring-sky-300',
    idleCard: 'bg-white text-sky-950 border-sky-200 hover:border-sky-400 hover:bg-sky-50/60',
    pillActive: 'bg-[#0284c7] text-white ring-2 ring-sky-300/60',
  },
  amber: {
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    activeCard: 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300',
    idleCard: 'bg-white text-amber-950 border-amber-200 hover:border-amber-400 hover:bg-amber-50/60',
    pillActive: 'bg-amber-600 text-white ring-2 ring-amber-300/60',
  },
  rose: {
    badge: 'bg-rose-100 text-rose-800 border-rose-300',
    activeCard: 'bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300',
    idleCard: 'bg-white text-rose-950 border-rose-200 hover:border-rose-400 hover:bg-rose-50/60',
    pillActive: 'bg-rose-600 text-white ring-2 ring-rose-300/60',
  },
}

export type { ScreenCrudPermissions }
