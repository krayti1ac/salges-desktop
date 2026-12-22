import type { ComponentType } from 'react'
import type { SmartRoleId } from '@/lib/smart-alerts'

export type MainSectionId =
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
  | 'agences'
  | 'utilisateurs'

export interface RolePermissionTemplate {
  id: SmartRoleId
  label: string
  arLabel: string
  allowedSections: MainSectionId[]
  restrictedSections: MainSectionId[]
  sidebarVisibility: Record<MainSectionId, boolean>
}

export interface SubMenuItem {
  id: string
  label: string
  href?: string
  action?: string
  icon?: ComponentType<{ className?: string }>
  children?: SubMenuItem[]
}

export interface MainSection {
  id: MainSectionId
  label: string
  icon: ComponentType<{ className?: string }>
  items: SubMenuItem[]
}
