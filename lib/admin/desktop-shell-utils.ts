import {
  isSectionAllowedByMenuTree,
  isSubMenuAllowedByMenuTree,
  type MenuItemNode,
} from '@/lib/menu-permissions-tree'
import type { SalgesRoleDefinition } from '@/lib/salges-roles-engine'
import type { MainSection, MainSectionId, SubMenuItem } from './desktop-shell-types'

export function isMenuItemActive(
  href: string | undefined,
  pathname: string,
  currentQuery: string = ''
): boolean {
  if (!href) return false
  const [itemPath, itemQuery] = href.split('?')
  if (pathname !== itemPath) return false
  if (!itemQuery) return !currentQuery
  const itemParams = new URLSearchParams(itemQuery)
  const activeParams = new URLSearchParams(currentQuery)
  for (const [k, v] of itemParams.entries()) {
    if (activeParams.get(k) !== v) return false
  }
  return true
}

export function sectionContainsHref(
  sections: Pick<MainSection, 'id' | 'items'>[],
  sectionId: MainSectionId,
  pathname: string,
  query: string = ''
): boolean {
  const sec = sections.find((s) => s.id === sectionId)
  if (!sec?.items) return false
  const activeParams = new URLSearchParams(query)
  const checkItems = (items: SubMenuItem[]): boolean => {
    for (const item of items) {
      if (item.href) {
        const [itemPath, itemQuery] = item.href.split('?')
        if (pathname === itemPath) {
          if (!itemQuery) return true
          const itemParams = new URLSearchParams(itemQuery)
          let allMatch = true
          for (const [k, v] of itemParams.entries()) {
            if (activeParams.get(k) !== v) {
              allMatch = false
              break
            }
          }
          if (allMatch) return true
        }
      }
      if (item.children && checkItems(item.children)) return true
    }
    return false
  }
  return checkItems(sec.items)
}

export function resolveSectionFromPath(pathname: string, query: string = ''): MainSectionId {
  const q = query.toLowerCase()
  if (
    pathname === '/admin/fleet' ||
    pathname === '/admin/fleet' ||
    pathname === '/admin/fleet' ||
    pathname === '/sales/new' ||
    pathname === '/sales/new' ||
    pathname === '/sales/map' ||
    pathname.startsWith('/sales/') ||
    pathname.includes('/mobile-permissions') ||
    pathname.includes('/chargement-prep') ||
    q.includes('pos_requests') ||
    q.includes('demandes_pos') ||
    q.includes('pos_stats') ||
    q.includes('pos_vente') ||
    q.includes('points_pos')
  ) {
    return 'pos'
  }
  if (pathname.includes('/users') || pathname.includes('/permissions') || pathname.includes('/roles')) {
    return 'utilisateurs'
  }
  if (pathname.includes('/sales') || pathname.includes('/ventes')) return 'ventes'
  if (pathname.includes('/orders') || pathname.includes('/loading') || pathname.includes('/exchanges')) return 'commandes'
  if (pathname.includes('/achats') || pathname.includes('/purchases')) return 'achats'
  if (pathname.includes('/inventory') || pathname.includes('/stock') || pathname.includes('/transfers') || pathname.includes('/situations') || pathname.includes('/reports')) return 'stock'
  if (pathname.includes('/products') || pathname.includes('/tarifs') || pathname.includes('/promotions')) return 'articles'
  if (pathname.includes('/clients')) return 'clients'
  if (pathname.includes('/fournisseurs')) return 'fournisseurs'
  if (pathname.includes('/sellers') || pathname.includes('/chauffeurs') || pathname.includes('/affectation') || pathname.includes('/sectors')) return 'vendeurs'
  if (pathname.includes('/objectives') || pathname.includes('/commissions')) return 'objectifs'
  if (pathname.includes('/emballages-rendus')) return 'emballages-rendus'
  if (pathname.includes('/finance/profitability') || pathname.includes('/cheques') || pathname.includes('/banques') || pathname.includes('/comptabilite')) return 'comptabilite'
  if (
    pathname.includes('/settings') ||
    pathname.includes('/services') ||
    pathname.includes('/mdf') ||
    pathname.includes('/production') ||
    pathname.includes('/marches') ||
    pathname.includes('/barcodes') ||
    pathname.includes('/finance') ||
    pathname.includes('/tools') ||
    pathname.includes('/import')
  ) {
    return 'outils'
  }
  return 'agences'
}

export function filterMenuSections(params: {
  sections: MainSection[]
  allowedSections: string[]
  menuTree: MenuItemNode[]
  isBypassAdmin: boolean
  activeUsername: string
  isAr: boolean
  arLabels: Record<string, string>
}): MainSection[] {
  const { sections, allowedSections: rawAllowed, menuTree, isBypassAdmin, activeUsername, isAr, arLabels } = params
  const allowedSectionSet = new Set<string>(rawAllowed || [])
  const userForGuard = isBypassAdmin ? 'admin' : activeUsername

  const allowed = sections.filter((sec) => {
    if (isBypassAdmin) return true
    if (allowedSectionSet.size > 0 && !allowedSectionSet.has(sec.id)) return false
    return isSectionAllowedByMenuTree(menuTree, sec.id, userForGuard)
  })

  return allowed.map((sec) => {
    const mapItems = (items: SubMenuItem[]): SubMenuItem[] =>
      items
        .filter((item) => {
          if (isBypassAdmin) return true
          if (item.children && item.children.length > 0) return true
          return isSubMenuAllowedByMenuTree(menuTree, item.id, item.href, userForGuard)
        })
        .map((it) => ({
          ...it,
          label: isAr ? arLabels[it.id] || it.label : it.label,
          children: it.children ? mapItems(it.children) : undefined,
        }))
        .filter((it) => !it.children || it.children.length > 0)

    return {
      ...sec,
      label: isAr ? arLabels[sec.id] || sec.label : sec.label,
      items: sec.items ? mapItems(sec.items) : [],
    }
  })
}

export function filterMenuTreeBySearch(items: SubMenuItem[], searchText: string): SubMenuItem[] {
  const q = searchText.trim().toLowerCase()
  if (!q) return items
  const result: SubMenuItem[] = []
  for (const item of items) {
    const matchesSelf = item.label.toLowerCase().includes(q)
    const filteredChildren = item.children ? filterMenuTreeBySearch(item.children, q) : []
    if (matchesSelf || filteredChildren.length > 0) {
      result.push({
        ...item,
        children: filteredChildren.length > 0 ? filteredChildren : item.children,
      })
    }
  }
  return result
}

export function resolveVisibleTopRoles(
  definedRoles: SalgesRoleDefinition[],
  isAdminAccount: boolean,
  userAssignedRoles: string[]
): SalgesRoleDefinition[] {
  const desktopRoles = definedRoles.filter((r) => r.id !== 'vendeur_pda')
  if (isAdminAccount) return desktopRoles
  const granted = definedRoles.filter((r) => userAssignedRoles.includes(r.id))
  if (granted.length > 0) return granted
  const nonAdminFallback = desktopRoles.find((r) => r.id === 'magasinier') || desktopRoles.find((r) => r.id !== 'admin')
  return nonAdminFallback ? [nonAdminFallback] : []
}
