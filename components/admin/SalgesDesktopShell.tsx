'use client'

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { getAllSystemAgencies, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { safeLocalStorageGetItem, safeLocalStorageSetItem, safeLocalStorageRemoveItem } from '@/lib/safe-storage'
import { APP_VERSION, APP_BUILD_NUMBER, APP_VERSION_UPDATED_AT } from '@/lib/app-version'
import { SalgesDesktopIcon } from '@/components/common/SalgesDesktopIcon'
import {
  isSectionAllowedByMenuTree,
  isSubMenuAllowedByMenuTree,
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
import {
  ShoppingBag,
  ShoppingCart,
  Banknote,
  Settings,
  Search,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Lock,
  FileText,
  FileBarChart2,
  RotateCcw,
  CheckSquare,
  FileSpreadsheet,
  Truck,
  Users,
  ArrowLeftRight,
  MapPin,
  Building,
  Boxes,
  Package,
  Wallet,
  Tag,
  Zap,
  Link as LinkIcon,
  AlertCircle,
  Landmark,
  BarChart3,
  TrendingUp,
  Command,
  Snowflake,
  Warehouse,
  Calculator,
  Target,
  Radar,
  Bell,
  Factory,
  Briefcase,
  Barcode,
  ShieldCheck,
  ShieldUser,
  UserCheck,
  Building2,
  Receipt,
  MessageSquare,
  PanelLeft,
  X,
  Power,
  Smartphone,
  Monitor,
  SlidersHorizontal,
  Minimize2,
  Maximize2,
  Toolbox,
  Printer,
  Database,
  RefreshCw,
  Import,
} from 'lucide-react'
import CommandPalette from '@/components/admin/CommandPalette'
import SalgesScreenTemplate from '@/components/admin/SalgesScreenTemplate'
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

const isAr = false

export interface SubMenuItem {
  id: string
  label: string
  href?: string
  action?: string
  icon?: React.ComponentType<{ className?: string }>
  children?: SubMenuItem[]
}

interface MainSection {
  id: MainSectionId
  label: string
  icon: React.ComponentType<{ className?: string }>
  items: SubMenuItem[]
}

const AVAILABLE_AGENCIES = ALL_SALGES_AGENCIES

const SECTIONS: MainSection[] = [
  {
    id: 'agences',
    label: 'Agences',
    icon: Landmark,
    items: [
      {
        id: 'ag-agences-list',
        label: 'Agences & Dépôts',
        icon: Building2,
        href: '/admin/finance/agences',
      },
      {
        id: 'ag-agencies',
        label: 'Identité & En-tête Agence',
        icon: Building,
        href: '/admin/agencies/details',
      },
      {
        id: 'ag-change-agency',
        label: 'Changer d’Agence Active',
        icon: ArrowLeftRight,
        action: 'openChangeAgency',
      },
      {
        id: 'ag-param-agences',
        label: 'Paramètres Agences & Sécurité',
        icon: Settings,
        href: '/admin/settings/agences',
      },
    ],
  },
  {
    id: 'utilisateurs',
    label: 'Utilisateurs, Rôles & Autorisations',
    icon: Users,
    items: [
      {
        id: 'u-roles',
        label: 'Définition des Rôles & Permissions',
        icon: ShieldCheck,
        href: '/admin/roles',
      },
      {
        id: 'u-users',
        label: 'Utilisateurs & Autorisations',
        icon: ShieldUser,
        href: '/admin/users/edit',
      },
      {
        id: 'u-permissions',
        label: 'Permissions & Droits d’Accès',
        icon: ShieldCheck,
        href: '/admin/permissions',
      },
    ],
  },
  {
    id: 'achats',
    label: 'Achats',
    icon: ShoppingBag,
    items: [
      {
        id: 'a-bl',
        label: 'Bons de Réception & Achats Usine',
        icon: Truck,
        href: '/admin/achats',
      },
      {
        id: 'a-cmd',
        label: 'Commandes Fournisseurs (Usine)',
        icon: ShoppingCart,
        href: '/admin/achats/commandes',
      },
      {
        id: 'a-fact',
        label: 'Facturation & Rapprochement Achats',
        icon: FileSpreadsheet,
        href: '/admin/achats/facturation',
      },
      {
        id: 'a-avoirs',
        label: 'Avoirs & Retours Fournisseurs',
        icon: RotateCcw,
        href: '/admin/achats/avoirs',
      },
      {
        id: 'a-recap-hub',
        label: 'États & Récapitulatifs des Achats',
        icon: FileBarChart2,
        href: '/admin/achats/recap',
      },
      {
        id: 'a-ristournes-f32',
        label: 'État des Ristournes par Famille',
        icon: FileSpreadsheet,
        href: '/admin/achats?tab=ristournes',
      },
      {
        id: 'a-comparatif-obj-f70',
        label: 'Comparatif Objectifs / Achats Agence',
        icon: Target,
        href: '/admin/achats?tab=f70',
      },
      {
        id: 'a-stats-hub',
        label: 'Statistiques & Analyses des Achats',
        icon: BarChart3,
        href: '/admin/statistiques/achats',
      },
      {
        id: 'a-articles-achats',
        label: 'Articles : Fournisseurs, Prix Achat & Marges',
        icon: Boxes,
        href: '/admin/products/achats-stock',
      },
      {
        id: 'a-param-achats',
        label: 'Paramètres Achats & Fournisseurs',
        icon: Settings,
        href: '/admin/settings/achats',
      },
    ],
  },
  {
    id: 'ventes',
    label: 'Ventes',
    icon: ShoppingCart,
    items: [
      {
        id: 'v-direct-depot-hub',
        label: 'Ventes Directes Dépôt (Comptoir)',
        icon: Building,
        children: [
          { id: 'vdp-bl', label: 'Bons de Livraison Dépôt (Comptoir)', href: '/admin/sales?channel=depot' },
          { id: 'vdp-fact', label: 'Facturation Clients Dépôt', href: '/admin/ventes/facturation?channel=depot' },
          { id: 'vdp-fourn', label: 'Ventes Directes Fournisseur / Grossistes', href: '/admin/sales?mode=direct_supplier' },
          { id: 'vdp-devis', label: 'Devis & Proforma Clients', href: '/admin/ventes/devis?mode=standard' },
          { id: 'vdp-avoirs', label: 'Avoirs & Retours Clients Dépôt', href: '/admin/ventes/avoirs?channel=depot' },
        ],
      },
      {
        id: 'v-tournee-vendeurs-hub',
        label: 'Ventes Vendeurs (Agence)',
        icon: Users,
        children: [
          { id: 'vvd-bl', label: 'Bons de Livraison Vendeurs (Agence)', href: '/admin/sales?channel=vendeur' },
          { id: 'vvd-cmd', label: 'Bons de Commande Clients (Préventes)', href: '/admin/ventes/commandes?channel=vendeur' },
          { id: 'vvd-avoirs', label: 'Avoirs & Retours Clients Agence', href: '/admin/ventes/avoirs?channel=vendeur' },
          { id: 'vvd-visites', label: 'Suivi des Visites & Carte GPS Live', href: '/admin/ventes/visites' },
        ],
      },
      {
        id: 'v-consult-hub',
        label: 'Journaux, Suivi & Statistiques Ventes',
        icon: FileText,
        children: [
          { id: 'vcs-all', label: 'Journal Global des Ventes (BL)', href: '/admin/sales?mode=consultations' },
          { id: 'vcs-depot', label: 'Journal des Ventes Dépôt', href: '/admin/sales?mode=consultations&channel=depot' },
          { id: 'vcs-vendeurs', label: 'Journal des Ventes Vendeurs', href: '/admin/sales?mode=consultations&channel=vendeur' },
          { id: 'vcs-journal-f18', label: 'Journal des Ventes par Article', href: '/admin/loading?tab=journal_ventes' },
          { id: 'vcs-recap-f18', label: 'Récapitulatif des Ventes (HT / TVA / TTC)', href: '/admin/loading?tab=recap_ventes' },
          { id: 'vcs-livraisons', label: 'Liste & Situation des Livraisons', href: '/admin/situations?view=livraisons' },
          { id: 'vcs-stats', label: 'Statistiques & Analyses des Ventes', href: '/admin/statistiques/ventes' },
          { id: 'vcs-rapports', label: 'Rapports Journaliers des Ventes', href: '/admin/reports' },
        ],
      },
    ],
  },
  {
    id: 'pos',
    label: 'POS',
    icon: Smartphone,
    items: [
      {
        id: 'pos-terminal-ventes-hub',
        label: 'Terminal & Ventes POS',
        icon: Smartphone,
        children: [
          { id: 'pos-terminal', label: 'Terminal Mobile POS (Vente Directe)', href: '/sales/new' },
          { id: 'pos-bl-vendeurs', label: 'Bons de Livraison Vendeurs (Flux POS)', href: '/admin/sales?channel=vendeur' },
          { id: 'pos-journal-vendeurs', label: 'Journal des Ventes POS (Consultations)', href: '/admin/sales?mode=consultations&channel=vendeur' },
          { id: 'pos-preventes', label: 'Bons de Commande & Préventes POS', href: '/admin/ventes/commandes?channel=vendeur' },
          { id: 'pos-avoirs', label: 'Avoirs & Retours Clients POS', href: '/admin/ventes/avoirs?channel=vendeur' },
        ],
      },
      {
        id: 'pos-chargement-stock-hub',
        label: 'Chargement, Stock & Casiers POS',
        icon: Truck,
        children: [
          { id: 'pos-demandes-chg', label: 'Demandes de Chargement POS (J+1)', href: '/admin/loading?tab=pos_requests' },
          { id: 'pos-prep-magasinier', label: 'Validation & Préparation Chargement POS', href: '/admin/chargement-prep' },
          { id: 'pos-prep-preventes', label: 'Préparations Chargement (Préventes)', href: '/admin/transfers?mode=preparations' },
          { id: 'pos-quai-soir', label: 'Rapprochement Quai Soir (Invendus POS)', href: '/admin/transfers?mode=reconciliation_soir' },
          { id: 'pos-casiers-mvt', label: 'Mouvements Casiers Terrain (Sync POS)', href: '/admin/emballages-rendus?tab=f_general_saisie' },
          { id: 'pos-changes', label: 'Échanges & Périmés Synchronisés (POS)', href: '/admin/exchanges' },
        ],
      },
      {
        id: 'pos-cloture-caisse-hub',
        label: 'Clôture, Caisse & Règlements POS',
        icon: Calculator,
        children: [
          { id: 'pos-cloture-60s', label: 'Guichet Clôture Vendeur POS (60s & QR)', href: '/admin/comptabilite/cloture' },
          { id: 'pos-cloture-ecarts', label: 'Validation des Écarts Caisse & Stock POS', href: '/admin/comptabilite/cloture?tab=ecarts' },
          { id: 'pos-cloture-comptoir', label: 'Clôture & Décharge Vendeur (Comptoir)', href: '/admin/loading?tab=cloture_vendeur_comptoir' },
          { id: 'pos-quittances-clients', label: 'Encaissements & Quittances Clients POS', href: '/admin/comptabilite/clients?mode=reglement' },
          { id: 'pos-sync-health', label: 'Santé Synchronisation & Flotte POS', href: '/admin/sync-health' },
        ],
      },
      {
        id: 'pos-terrain-gps-hub',
        label: 'Tournées, GPS, Visites & Frigos POS',
        icon: MapPin,
        children: [
          { id: 'pos-visites-gps', label: 'Suivi des Visites & Carte GPS Live', href: '/admin/ventes/visites' },
          { id: 'pos-motifs-nonvente', label: 'Motifs de Non-Vente Terrain POS', href: '/admin/ventes/visites?view=motifs' },
          { id: 'pos-map-parcours', label: 'Suivi Parcours Journée (Carte POS)', href: '/sales/map' },
          { id: 'pos-jours-secteurs', label: 'Secteurs & Jours d’Affichage Mobile POS', href: '/admin/affectation?view=sectors' },
          { id: 'pos-affect-clients', label: 'Affectation Clients / Vendeurs POS', href: '/admin/affectation?view=clients' },
          { id: 'pos-remarques-visites', label: 'Remarques & Justifications Visites POS', href: '/admin/finance/remarques-visites' },
          { id: 'pos-frigos-sav', label: 'Contrôle & Pannes Frigos Terrain (POS)', href: '/admin/mdf' },
        ],
      },
      {
        id: 'pos-catalogue-stats-hub',
        label: 'Catalogue, Tarifs & Statistiques POS',
        icon: BarChart3,
        children: [
          { id: 'pos-articles-tarifs', label: 'Articles — Arabe, Photos & Tarifs POS', href: '/admin/products' },
          { id: 'pos-points-fidelite', label: 'Barème de Points & Fidélité [POS]', href: '/admin/tarifs?view=points_pos' },
          { id: 'pos-familles-mobile', label: 'Tarifs par Famille [Mobile POS]', href: '/admin/tarifs?view=type_famille' },
          { id: 'pos-stats-globales', label: 'Performance & Statistiques Globales POS', href: '/admin/statistiques/ventes?view=pos_stats' },
          { id: 'pos-stats-vendeurs', label: 'Détail des Ventes par Vendeur POS', href: '/admin/statistiques/ventes?view=pos_vente' },
        ],
      },
      {
        id: 'pos-admin-params-hub',
        label: 'Permissions, Utilisateurs & Paramètres POS',
        icon: ShieldCheck,
        children: [
          { id: 'pos-mobile-perms', label: 'Autorisations Application Mobile POS', href: '/admin/vendeurs/mobile-permissions' },
          { id: 'pos-users-quotas', label: 'Utilisateurs, Rôles & Quotas POS', href: '/admin/users/edit' },
          { id: 'pos-param-ventes', label: 'Paramètres Ventes, Caisse & Options POS', href: '/admin/settings/ventes' },
          { id: 'pos-param-retours', label: 'Politique & Contrôle des Retours (Sync POS)', href: '/admin/settings/retours' },
        ],
      },
    ],
  },
  {
    id: 'commandes',
    label: 'Commandes',
    icon: Truck,
    items: [
        {
          id: 'cmd-chargement-hub',
          label: 'Opérations de Chargement',
          icon: Truck,
          children: [
            { id: 'cmd-loading-bons', label: 'Bons de Chargement Vendeurs', href: '/admin/loading?tab=f15' },
            { id: 'cmd-dechargement-soir-quick', label: 'Déchargement & Retours Soir', href: '/admin/loading?tab=f16_rendus' },
            { id: 'cmd-feuille-chargement', label: 'Feuille de Chargement', href: '/admin/loading?tab=feuille_chargement' },
            { id: 'cmd-hist-access', label: 'Historique des Commandes', href: '/admin/loading?tab=historique' },
            { id: 'cmd-loading-prep', label: 'Préparations Chargement (Préventes)', href: '/admin/transfers?mode=preparations' },
            { id: 'cmd-chargement-prep', label: 'Préparation Chargement Magasinier', href: '/admin/chargement-prep' },
          ],
        },
      {
        id: 'cmd-stats-tournees-hub',
        label: 'Statistiques & Rapports Agences',
        icon: BarChart3,
        children: [
          { id: 'cmd-journal-f18', label: 'Journal des Ventes par Article', href: '/admin/loading?tab=journal_ventes' },
          { id: 'cmd-recap-f18', label: 'Récapitulatif des Ventes', href: '/admin/loading?tab=recap_ventes' },
          { id: 'cmd-ventes-gammes-f49', label: 'Ventes par Famille', href: '/admin/loading?tab=ventes_gammes' },
          { id: 'cmd-vente-tournee-f20', label: 'Ventes Agence par Période', href: '/admin/loading?tab=vente_tournee_f20' },
          { id: 'cmd-vente-tournee-mois-f201', label: 'Ventes Agence par Mois', href: '/admin/loading?tab=ventes_tournee_mois' },
          { id: 'cmd-vente-chauffeur-f19', label: 'Ventes par Vendeur', href: '/admin/loading?tab=vente_chauffeur' },
          { id: 'cmd-commission-chauffeurs-f19', label: 'Commissions Vendeurs', href: '/admin/loading?tab=commission_chauffeurs' },
          { id: 'cmd-comparatif-ventes-f50', label: 'Comparatif Global des Ventes', href: '/admin/loading?tab=f50' },
        ],
      },
      {
        id: 'cmd-rendus-emballages-hub',
        label: 'Suivi Rendus & Emballages',
        icon: Package,
        children: [
          { id: 'cmd-journal-rendus-f181', label: 'Journal des Rendus par Article', href: '/admin/loading?tab=journal_rendus' },
          { id: 'cmd-analyse-rendus-f182', label: 'Analyse des Rendus Agences', href: '/admin/loading?tab=analyse_rendus' },
          { id: 'cmd-controle-emballages-f33', label: 'Contrôle Emballages Vides', href: '/admin/loading?tab=controle_emballages' },
        ],
      },
      {
        id: 'cmd-flotte-hub',
        label: 'Agences & Vendeurs',
        icon: Users,
        children: [
          { id: 'cmd-chauffeurs-master', label: 'Répertoire des Vendeurs', href: '/admin/chauffeurs' },
          { id: 'cmd-tournees-f05', label: 'Répertoire des Agences & Secteurs', href: '/admin/loading?tab=f05_tournees' },
          { id: 'cmd-tr-inter', label: 'Transferts Inter-Dépôts / Camions', href: '/admin/transfers?mode=reference' },
          { id: 'cmd-orders-vendeurs', label: 'Prise de Commandes pour Chargement', href: '/admin/orders' },
        ],
      },
      {
        id: 'cmd-invendus-hub',
        label: 'Rapprochement Quai Soir (Marchandises Saines)',
        icon: RotateCcw,
        children: [
          { id: 'cmd-quai-soir-saines', label: 'Rapprochement Quai Soir (Marchandises Saines)', href: '/admin/transfers?mode=reconciliation_soir' },
          { id: 'cmd-retours-bl', label: 'Avoirs & Retours Marchandises Clients', href: '/admin/ventes/avoirs?mode=consultations' },
        ],
      },
      {
        id: 'cmd-perimes-hub',
        label: 'Marchandises Périmées & Échanges',
        icon: AlertCircle,
        children: [
          { id: 'cmd-echanges-saisie', label: 'Gestion des Échanges & Périmés (Changes)', href: '/admin/exchanges' },
          { id: 'cmd-avaries-hub', label: 'Portail Avariés & Retour Usine Danone', href: '/admin/transfers?mode=damaged_hub' },
        ],
      },
      {
        id: 'v-param-ventes',
        label: 'Paramètres Ventes & Tarifs',
        icon: Settings,
        href: '/admin/settings/ventes',
      },
    ],
  },
  {
    id: 'stock',
    label: 'Stock',
    icon: Warehouse,
    items: [
      {
        id: 'stk-inventaire-hub',
        label: 'Inventaire Physique & Frigo',
        icon: Snowflake,
        children: [
          { id: 'stk-inv-saisie', label: 'État, Rapprochement & Valorisation Stock', href: '/admin/inventory?mode=reference' },
          { id: 'stk-inv-frigo', label: 'Inventaire Frigo Quotidien (Après Agences)', href: '/admin/inventory?mode=frigo' },
        ],
      },
      {
        id: 'stk-situation-matiere-hub',
        label: 'Situation Matière & Emballages',
        icon: Boxes,
        children: [
          { id: 'stk-sit-f45', label: 'Traitement & Édition Situation Matière', href: '/admin/inventory?mode=situation_matiere' },
          { id: 'stk-sit-emb', label: 'Suivi Stock Emballages (6 Catégories)', href: '/admin/inventory?mode=emballages' },
        ],
      },
      {
        id: 'stk-ecarts-avaries-hub',
        label: 'Redressements & Avariés Dépôt',
        icon: AlertCircle,
        children: [
          { id: 'stk-redr-f47', label: 'Bons & État de Redressement de Stock', href: '/admin/inventory?mode=redressement' },
          { id: 'stk-abim-f46', label: 'Déclaration & État des Produits Abîmés', href: '/admin/inventory?mode=abimes' },
        ],
      },
      {
        id: 'stk-etat-hub',
        label: 'Fiche de Stock & Mouvements',
        icon: FileBarChart2,
        children: [
          { id: 'stk-articles-stock', label: 'Articles : Stock, Min Alerte & PMP', href: '/admin/products/achats-stock' },
          { id: 'stk-fiche-art', label: 'Fiche de Stock par Article (Mouvements)', href: '/admin/stock/fiche' },
          { id: 'stk-etat-global', label: 'État de Stock Global & Vendeurs', href: '/admin/situations?view=etat_stock' },
          { id: 'stk-rapports', label: 'Rapports & Mouvements Journaliers', href: '/admin/reports' },
        ],
      },
      {
        id: 'stk-conversion-hub',
        label: 'Conversion & Paramètres Stock',
        icon: Settings,
        children: [
          { id: 'stk-cv-colis', label: 'Conversion (Colis / Unités)', href: '/admin/inventory/conversion?mode=reference' },
          { id: 's-param-stock', label: 'Paramètres Stock & PMP', href: '/admin/settings/stock' },
        ],
      },
    ],
  },
  {
    id: 'articles',
    label: 'Articles',
    icon: Boxes,
    items: [
      {
        id: 'art-catalogue-hub',
        label: 'Catalogue, Tarifs & Fiches Articles',
        icon: Boxes,
        children: [
          { id: 'art-liste', label: 'Articles — Commerce & Tarifs Vente', href: '/admin/products' },
          { id: 'art-achats-stock', label: 'Articles — Achats, Coûts & Stock', href: '/admin/products/achats-stock' },
          { id: 'art-familles-t00', label: 'Gestion des Familles d’Articles', href: '/admin/products?modal=familles' },
          { id: 'art-import', label: 'Importation Articles (Excel / CSV)', href: '/admin/import' },
          { id: 'art-barcodes', label: 'Impression Codes-barres (A4 / Thermique)', href: '/admin/barcodes' },
          { id: 'art-conversion', label: 'Conversion & Colisage (Unités)', href: '/admin/inventory/conversion?mode=reference' },
        ],
      },
      {
        id: 'art-tarifs-hub',
        label: 'Tarifs, Promotions & Familles',
        icon: Tag,
        children: [
          { id: 'art-tarifs-grille', label: 'Grille Tarifaire par Article', href: '/admin/tarifs?view=article_ref' },
          { id: 'art-tarifs-familles', label: 'Tarifs par Familles & Catégories', href: '/admin/tarifs?view=categories' },
          { id: 'art-promos', label: 'Gratuités Danone & Promotions (10+1)', href: '/admin/promotions' },
          { id: 'art-nomenclature', label: 'Nomenclature Articles Composés (BOM)', href: '/admin/production?tab=bom' },
        ],
      },
      {
        id: 'art-stock-hub',
        label: 'Stock & Mouvements par Article',
        icon: Warehouse,
        children: [
          { id: 'art-fiche-stock', label: 'Fiche de Stock par Article', href: '/admin/situations?view=fiche_stock' },
          { id: 'art-etat-stock', label: 'État du Stock & Disponibilités', href: '/admin/situations?view=etat_stock' },
          { id: 'art-valeur-pmp', label: 'Valorisation PMP par Article', href: '/admin/situations?view=valeur_stock' },
          { id: 'art-mouvements', label: 'Journal des Mouvements Article', href: '/admin/reports' },
        ],
      },
      {
        id: 'art-stats-hub',
        label: 'Statistiques & Performance Articles',
        icon: BarChart3,
        children: [
          { id: 'art-stats-ventes', label: 'Statistiques des Ventes', href: '/admin/statistiques/ventes' },
          { id: 'art-stats-achats', label: 'Statistiques des Achats', href: '/admin/statistiques/achats' },
          { id: 'art-stats-familles', label: 'Statistiques Ventes par Famille', href: '/admin/statistiques/ventes' },
          { id: 'art-marges', label: 'Marges & Rentabilité par Article', href: '/admin/statistiques?view=resultat' },
          { id: 'art-evolution-prix', label: 'Historique des Prix & Coût Revient', href: '/admin/production?tab=pmp' },
        ],
      },
    ],
  },
  {
    id: 'clients',
    label: 'Clients',
    icon: Users,
    items: [
      {
        id: 'cli-repertoire-hub',
        label: 'Fiches & Répertoire',
        icon: Users,
        children: [
          { id: 'cli-liste', label: 'Liste & Répertoire Clients', href: '/admin/clients' },
          { id: 'cli-affectation', label: 'Affectation Clients / Vendeurs', href: '/admin/affectation?view=clients' },
          { id: 'cli-tarifs', label: 'Tarifs Clients & Promotions', href: '/admin/tarifs?view=client_ref' },
          { id: 'cli-danone-promos', label: 'Gratuités Danone (10+1)', href: '/admin/promotions' },
        ],
      },
      {
        id: 'cli-compta-hub',
        label: 'Comptabilité & Règlements',
        icon: Banknote,
        children: [
          { id: 'cli-reglement', label: 'Règlements & Encaissements Clients', href: '/admin/comptabilite/clients?mode=reglement' },
          { id: 'cli-remises', label: 'Remises & Ristournes Clients', href: '/admin/comptabilite/clients?mode=remise' },
          { id: 'cli-retours', label: 'Retours d’Espèces Clients', href: '/admin/comptabilite/clients?mode=retour' },
          { id: 'cli-cheques', label: 'Chèques & Effets Clients', href: '/admin/cheques' },
        ],
      },
      {
        id: 'cli-situations-hub',
        label: 'Situations & Soldes',
        icon: FileSpreadsheet,
        children: [
          { id: 'cli-releve', label: 'Relevé de Compte Détaillé', href: '/admin/situations?view=tiere' },
          { id: 'cli-soldes-glob', label: 'Soldes & Situation Globale', href: '/admin/situations?view=globale' },
          { id: 'cli-impayes', label: 'Suivi des Impayés & Crédits', href: '/admin/comptabilite/cloture?tab=ecarts' },
        ],
      },
      {
        id: 'cli-stats-hub',
        label: 'Statistiques & Analyses',
        icon: BarChart3,
        children: [
          { id: 'cli-ca-rank', label: 'Chiffre d’Affaires Clients', href: '/admin/situations?view=ca_clients' },
          { id: 'cli-scoring', label: 'Analyses & Scoring Risques', href: '/admin/clients/analyses' },
          { id: 'cli-stats-ventes', label: 'Statistiques Ventes / Clients', href: '/admin/statistiques/ventes' },
        ],
      },
    ],
  },
  {
    id: 'fournisseurs',
    label: 'Fournisseurs',
    icon: Building,
    items: [
      {
        id: 'frn-repertoire-hub',
        label: 'Fiches & Répertoire',
        icon: Building,
        children: [
          { id: 'frn-liste', label: 'Liste & Répertoire Fournisseurs', href: '/admin/fournisseurs' },
          { id: 'frn-cmd', label: 'Commandes Fournisseurs (Usine)', href: '/admin/achats?channel=commandes' },
          { id: 'frn-bl-achats', label: 'Réceptions Usine & BL Fournisseurs', href: '/admin/achats?mode=reference' },
          { id: 'frn-avoirs', label: 'Avoirs & Retours Fournisseurs', href: '/admin/achats?channel=avoirs' },
        ],
      },
      {
        id: 'frn-compta-hub',
        label: 'Comptabilité & Règlements',
        icon: Banknote,
        children: [
          { id: 'frn-reglement', label: 'Règlements & Paiements Fournisseurs', href: '/admin/comptabilite/fournisseurs?mode=reglement' },
          { id: 'frn-remises', label: 'Remises & Ristournes Usine', href: '/admin/comptabilite/fournisseurs?mode=remise' },
          { id: 'frn-traites', label: 'Chèques & Traites Émis', href: '/admin/cheques' },
          { id: 'frn-facturation', label: 'Facturation & Échéancier Achats', href: '/admin/achats?channel=facture' },
        ],
      },
      {
        id: 'frn-situations-hub',
        label: 'Situations & Soldes',
        icon: FileSpreadsheet,
        children: [
          { id: 'frn-releve', label: 'Relevé de Compte Fournisseur', href: '/admin/situations?view=tiere' },
          { id: 'frn-soldes-glob', label: 'Soldes & Situation Globale', href: '/admin/situations?view=globale' },
          { id: 'frn-lettrage', label: 'Lettrage Factures / Règlements', href: '/admin/comptabilite/lettrage?type=clients' },
        ],
      },
      {
        id: 'frn-stats-hub',
        label: 'Statistiques & Analyses',
        icon: BarChart3,
        children: [
          { id: 'frn-stats-achats', label: 'Statistiques Achats Fournisseurs', href: '/admin/statistiques/achats' },
          { id: 'frn-historique-prix', label: 'Historique des Mouvements & Prix', href: '/admin/reports' },
        ],
      },
    ],
  },
  {
    id: 'vendeurs',
    label: 'Vendeurs',
    icon: UserCheck,
    items: [
      {
        id: 'vnd-profils-hub',
        label: 'Fiches & Affectations',
        icon: Users,
        children: [
          { id: 'vnd-liste', label: 'Répertoire & Profils Vendeurs', href: '/admin/sellers' },
          { id: 'vnd-affect-secteurs', label: 'Affectation Vendeurs / Secteurs', href: '/admin/affectation?view=sectors' },
          { id: 'vnd-affect-clients', label: 'Affectation Clients / Vendeurs', href: '/admin/affectation?view=clients' },
          { id: 'vnd-affect-users', label: 'Affectation Utilisateurs / Vendeurs', href: '/admin/affectation?view=users' },
        ],
      },
      {
        id: 'vnd-cloture-hub',
        label: 'Clôture & Caisse Vendeurs',
        icon: Calculator,
        children: [
          { id: 'vnd-cloture-saisie', label: 'Guichet Clôture Vendeur (60s)', href: '/admin/comptabilite/cloture' },
          { id: 'vnd-cloture-ecarts', label: 'Validation des Écarts Caisse & Stock', href: '/admin/comptabilite/cloture?tab=ecarts' },
          { id: 'vnd-quai-soir', label: 'Rapprochement Quai Soir', href: '/admin/transfers?mode=reconciliation_soir' },
          { id: 'vnd-pos-app', label: 'Terminal POS (Agence Vendeur)', href: '/sales/new' },
        ],
      },
      {
        id: 'vnd-objectifs-hub',
        label: 'Objectifs & Commissions',
        icon: TrendingUp,
        children: [
          { id: 'vnd-objectifs-suivi', label: 'Objectifs Mensuels & Quotidiens', href: '/admin/objectives' },
          { id: 'vnd-commissions-calc', label: 'Calcul des Commissions Vendeurs', href: '/admin/commissions?mode=reference' },
          { id: 'vnd-commissions-bareme', label: 'Grille & Barème des Commissions', href: '/admin/commissions' },
        ],
      },
      {
        id: 'vnd-tournees-hub',
        label: 'Tournées, GPS & Performance',
        icon: MapPin,
        children: [
          { id: 'vnd-visites-live', label: 'Suivi des Visites & Carte GPS Live', href: '/admin/ventes/visites' },
          { id: 'vnd-motifs-nonvente', label: 'Motifs de Non-Vente', href: '/admin/ventes/visites?view=motifs' },
          { id: 'vnd-stats-vendeur', label: 'Statistiques Ventes par Vendeur', href: '/admin/statistiques?view=pos_vente' },
          { id: 'vnd-perf-pos', label: 'Performance POS & Couverture', href: '/admin/statistiques?view=pos_stats' },
        ],
      },
      {
        id: 'vnd-perms-hub',
        label: 'Permissions Mobile',
        icon: Smartphone,
        children: [
          { id: 'vnd-mobile-perms', label: 'Autorisations App Mobile', href: '/admin/vendeurs/mobile-permissions' },
        ],
      },
    ],
  },
  {
    id: 'objectifs',
    label: 'Objectifs',
    icon: Target,
    items: [
      {
        id: 'obj-mensuels-hub',
        label: 'Objectifs Mensuels & Vendeurs',
        icon: Target,
        children: [
          { id: 'obj-suivi-mensuel', label: 'Objectifs Mensuels & Run-Rate [Vendeurs]', href: '/admin/objectives' },
          { id: 'obj-valeur-tarifs', label: 'Objectifs de Vente (En Valeur MAD)', href: '/admin/tarifs?view=objectif_mois' },
          { id: 'obj-article-tarifs', label: 'Objectifs par Article / Volume', href: '/admin/tarifs?view=objectif_ca' },
        ],
      },
      {
        id: 'obj-agence-f70-hub',
        label: 'Objectifs Agence & Comparatifs',
        icon: TrendingUp,
        children: [
          { id: 'obj-comparatif-f70-achat', label: 'Comparatif Objectifs / Achats Agence', href: '/admin/loading?tab=comparatif_obj_achat_f70' },
          { id: 'obj-comparatif-f70-vente', label: 'Comparatif Objectifs / Ventes Agence', href: '/admin/loading?tab=comparatif_obj_achat_f70&flux=vente' },
          { id: 'obj-saisie-f70', label: 'Objectifs Mensuels de l’Agence', href: '/admin/loading?tab=objectif_agence_f70' },
          { id: 'obj-edition-f70-e70', label: 'Édition Objectifs Agence', href: '/admin/loading?tab=edition_objectif_f70' },
          { id: 'obj-achats-f70-tab', label: 'Suivi Objectifs Achats', href: '/admin/achats?tab=f70' },
          { id: 'obj-generation-f81', label: 'Génération Objectifs Agences', href: '/admin/loading?tab=f81_generation_obj_tournee' },
          { id: 'obj-maj-f80', label: 'Mise à jour Objectifs Agences', href: '/admin/loading?tab=f80_objectif_tournee' },
          { id: 'obj-edition-f80-e80', label: 'Édition Objectif par Agence', href: '/admin/loading?tab=edition_objectif_tournee_e80' },
          { id: 'obj-validation-f80', label: 'Validation Objectifs Agences', href: '/admin/loading?tab=validation_objectif_tournee_f80' },
          { id: 'obj-comparatif-tournee-f80', label: 'Comparatif Objectifs / Ventes par Agence', href: '/admin/loading?tab=comparatif_obj_vente_tournee_f80' },
        ],
      },
      {
        id: 'obj-commissions-hub',
        label: 'Commissions & Performance',
        icon: Calculator,
        children: [
          { id: 'obj-commissions-bareme', label: 'Grilles & Barèmes de Commissions', href: '/admin/commissions' },
          { id: 'obj-commissions-calc', label: 'Calcul des Commissions Vendeurs', href: '/admin/commissions?mode=reference' },
        ],
      },
      {
        id: 'obj-analyses-hub',
        label: 'Analyses & Comparatifs Périodiques',
        icon: BarChart3,
        children: [
          { id: 'obj-comp-ventes-f50', label: 'Comparatif Global des Ventes', href: '/admin/loading?tab=f50' },
          { id: 'obj-comp-tournee-f51', label: 'Comparatif par Agence', href: '/admin/loading?tab=f51' },
          { id: 'obj-variation-ca-f202', label: 'Variation CA Agence', href: '/admin/loading?tab=variation_ca_tournee' },
        ],
      },
    ],
  },
  {
    id: 'emballages-rendus',
    label: 'Emballages & Rendus',
    icon: RotateCcw,
    items: [
      {
        id: 'emb-controle-hub',
        label: 'Contrôle & Stock Emballages',
        icon: Boxes,
        children: [
          { id: 'emb-saisie-najah', label: 'Retours d’Emballages Camions', href: '/admin/emballages-rendus?tab=f_general_saisie' },
          { id: 'emb-controle-f33', label: 'Contrôle des Emballages Vides', href: '/admin/emballages-rendus?tab=f33_controle' },
          { id: 'emb-stock-r45e', label: 'Suivi Stock Emballages (6 Catégories)', href: '/admin/inventory?mode=emballages' },
          { id: 'emb-referentiel-t02', label: 'Répertoire & Tarifs des Emballages', href: '/admin/finance/emballages' },
        ],
      },
      {
        id: 'rd-commercial-hub',
        label: 'Rendus Commerciaux (RC)',
        icon: RotateCcw,
        children: [
          { id: 'rd-commercial-f16', label: 'Rendus Commerciaux & Facturation', href: '/admin/emballages-rendus?tab=f16_rendus&type=rc' },
          { id: 'rd-journal-rc-f181', label: 'Journal des Rendus Commerciaux', href: '/admin/emballages-rendus?tab=f181_journal&type=rc' },
          { id: 'rd-famille-f32', label: 'Contrôle des Rendus par Famille', href: '/admin/achats?tab=rendus' },
        ],
      },
      {
        id: 'rd-technique-hub',
        label: 'Rendus Techniques & Jetés (RT)',
        icon: AlertCircle,
        children: [
          { id: 'rd-technique-f16', label: 'Rendus Techniques Déchargement', href: '/admin/emballages-rendus?tab=f16_rendus&type=rt' },
          { id: 'rd-journal-rt-f181', label: 'Journal des Rendus Techniques & Avariés', href: '/admin/emballages-rendus?tab=f181_journal&type=rt' },
          { id: 'rd-analyse-tournees-f182', label: 'Analyse des Rendus par Agence / Vendeur', href: '/admin/emballages-rendus?tab=f182_analyse' },
          { id: 'rd-jetes-agence-usine-r48', label: 'Comparatif Jetés Agence vs Usine', href: '/admin/achats/recap?type=jetes_agence_usine' },
          { id: 'rd-avaries-danone', label: 'Portail Avariés & Retour Usine Danone', href: '/admin/transfers?mode=damaged_hub' },
        ],
      },
      {
        id: 'rd-saines-quai-hub',
        label: 'ℹ️ Marchandises Saines Non Vendues',
        icon: Truck,
        children: [
          { id: 'rd-quai-soir-saines', label: 'Rapprochement Quai Soir (Marchandises Saines)', href: '/admin/transfers?mode=reconciliation_soir' },
        ],
      },
    ],
  },


  {
    id: 'comptabilite',
    label: 'Comptabilité',
    icon: Banknote,
    items: [
      {
        id: 'c-cloture-vendeur',
        label: 'Clôture & Caisse Vendeurs',
        icon: Calculator,
        children: [
          { id: 'cclot-saisie', label: 'Guichet Clôture Journalière (60s)', href: '/admin/comptabilite/cloture' },
          { id: 'cclot-comptoir-2030', label: 'Clôture & Décharge Vendeur (Comptoir)', href: '/admin/loading?tab=cloture_vendeur_comptoir' },
          { id: 'cclot-synthese-manques', label: 'Synthèse Manques & Frais Vendeurs', href: '/admin/loading?tab=synthese_ventes_periode' },
          { id: 'cclot-ecarts', label: 'Validation des Écarts Caisse & Stock', href: '/admin/comptabilite/cloture?tab=ecarts' },
        ],
      },
      {
        id: 'c-clients',
        label: 'Règlements Clients',
        icon: Users,
        children: [
          { id: 'cc-reg', label: 'Encaissements & Règlements Clients', href: '/admin/comptabilite/clients?mode=reglement' },
          { id: 'cc-remise', label: 'Remises & Ristournes Accordées', href: '/admin/comptabilite/clients?mode=remise' },
          { id: 'cc-retour', label: 'Retours d’Espèces Clients', href: '/admin/comptabilite/clients?mode=retour' },
        ],
      },
      {
        id: 'c-fournisseurs',
        label: 'Règlements Fournisseurs',
        icon: Building,
        children: [
          { id: 'cf-reg', label: 'Paiements & Règlements Fournisseurs', href: '/admin/comptabilite/fournisseurs?mode=reglement' },
          { id: 'cf-remise', label: 'Remises & Ristournes Obtenues', href: '/admin/comptabilite/fournisseurs?mode=remise' },
        ],
      },
      {
        id: 'c-impayes',
        label: 'Impayés Chèques & Effets',
        icon: CheckSquare,
        href: '/admin/comptabilite/impaye',
      },
      {
        id: 'c-caisse-divers',
        label: 'Trésorerie & Caisses',
        icon: Wallet,
        children: [
          { id: 'ccd-trf', label: 'Transferts Inter-Caisses', href: '/admin/comptabilite/caisse?mode=transfer' },
          { id: 'ccd-caisses-sit', label: 'Situation Générale des Caisses', href: '/admin/situations?view=caisses' },
          { id: 'ccd-reg', label: 'Régularisation de Caisse', href: '/admin/comptabilite/caisse?mode=regularisation' },
          { id: 'ccd-charges', label: 'Charges & Dépenses d’Exploitation', href: '/admin/comptabilite/caisse?mode=charges' },
          { id: 'c-solde-depart', label: 'Soldes de Départ Caisses', href: '/admin/comptabilite/caisse?mode=solde-depart' },
          { id: 'cmd-hist', label: 'Journal des Mouvements de Trésorerie', href: '/admin/comptabilite/mvm?mode=historique' },
        ],
      },
      {
        id: 'c-banques',
        label: 'Banques',
        icon: Landmark,
        children: [
          { id: 'cc-suivi', label: 'Portefeuille Chèques/Effets', href: '/admin/cheques' },
          { id: 'cb-remis', label: 'Remise en Banque', href: '/admin/comptabilite/banques?mode=remise-cheque' },
          { id: 'cb-valeur', label: 'Valeur Impayé (48h)', href: '/admin/comptabilite/banques?mode=impaye' },
          { id: 'cb-vers', label: 'Versement / Retrait', href: '/admin/comptabilite/banques?mode=versement' },
          { id: 'cb-ops', label: 'Opérations & Charges', href: '/admin/comptabilite/banques?mode=operations' },
        ],
      },
      {
        id: 'c-lettrage',
        label: 'Lettrage & Pointage des Comptes',
        icon: LinkIcon,
        children: [
          { id: 'cl-clients', label: 'Lettrage Clients & Fournisseurs', href: '/admin/comptabilite/lettrage?type=clients' },
          { id: 'cdl-clients', label: 'Délettrage & Annulation Pointage', href: '/admin/comptabilite/delettrage?type=clients' },
        ],
      },
      {
        id: 'c-rentabilite-hub',
        label: 'Marges & Résultats Financiers',
        icon: BarChart3,
        children: [
          { id: 'cr-marges', label: 'Marges Brutes & Résultats', href: '/admin/statistiques?view=resultat' },
          { id: 'cr-rapports', label: 'Rapports Financiers & Mouvements', href: '/admin/reports' },
        ],
      },
    ],
  },
  {
    id: 'outils',
    label: 'Outils',
    icon: Toolbox,
    items: [
      { id: 'o-services', label: 'Services', icon: SlidersHorizontal, href: '/admin/services' },
      {
        id: 'o-creations-rapides',
        label: 'Créations Rapides & Référentiels',
        icon: Zap,
        children: [
          { id: 'ocr-agences', label: 'Agences & Dépôts', icon: Building2, href: '/admin/finance/agences' },
          { id: 'ocr-emballages', label: 'Emballages & Consignes', icon: Boxes, href: '/admin/finance/emballages' },
          { id: 'ocr-caisses', label: 'Caisses & Tiroirs', icon: Wallet, href: '/admin/finance/caisses' },
          { id: 'ocr-banques', label: 'Banques & Comptes', icon: Landmark, href: '/admin/finance/banques' },
          { id: 'ocr-charges', label: 'Charges & Dépenses', icon: Receipt, href: '/admin/finance/charges' },
          { id: 'ocr-ops-banque', label: 'Opérations Bancaires', icon: ArrowLeftRight, href: '/admin/finance/operations-bancaires' },
          { id: 'ocr-remarques', label: 'Remarques (Visites)', icon: MessageSquare, href: '/admin/finance/remarques-visites' },
        ],
      },
      {
        id: 'o-param-hub',
        label: 'Paramètres',
        icon: Settings,
        children: [
          { id: 'op-hub', label: 'Hub Paramètres (Vue Générale)', icon: Settings, href: '/admin/settings' },
          { id: 'op-ventes', label: 'Paramètres Ventes & POS', icon: ShoppingCart, href: '/admin/settings/ventes' },
          { id: 'op-retours', label: 'Politique & Contrôle des Retours', icon: RotateCcw, href: '/admin/settings/retours' },
          { id: 'op-stock', label: 'Paramètres Stock & PMP', icon: Warehouse, href: '/admin/settings/stock' },
          { id: 'op-achats', label: 'Paramètres Achats & Fournisseurs', icon: ShoppingBag, href: '/admin/settings/achats' },
          { id: 'op-agences', label: 'Paramètres Agences & Sécurité', icon: Building, href: '/admin/settings/agences' },
          { id: 'op-impression', label: 'Paramètres Impression & Modèles', icon: Printer, href: '/admin/settings/impression' },
          { id: 'op-compteurs', label: 'Numérotation & Compteurs Factures', icon: Calculator, href: '/admin/settings/compteurs' },
          { id: 'op-telegram', label: 'Chaîne Telegram (Alertes Live)', icon: MessageSquare, href: '/admin/settings/telegram' },
          { id: 'op-sauvegarde', label: 'Sauvegarde & Système', icon: Database, href: '/admin/settings/sauvegarde' },
        ],
      },
      {
        id: 'o-mdf-hub',
        label: 'Parc Frigos (MDF)',
        icon: Snowflake,
        children: [
          { id: 'omdf-suivi', label: 'Suivi Frigos & Réparations', icon: FileText, href: '/admin/mdf' },
          { id: 'omdf-migr', label: 'Importation & Reprise de Données', icon: Import, href: '/admin/tools/data-import' },
        ],
      },
      { id: 'o-affect-uu', label: 'Affectation Utilisateurs / Utilisateurs', icon: Users, href: '/admin/affectation?view=users' },
      { id: 'o-affect-us', label: 'Affectation Utilisateurs / Secteurs', icon: Users, href: '/admin/affectation?view=sectors' },
      {
        id: 'o-production-hub',
        label: 'Production',
        icon: Factory,
        children: [
          { id: 'op-prod', label: 'Ordres de Fabrication (OF)', icon: FileText, href: '/admin/production' },
          { id: 'op-nomenclature', label: 'Nomenclature & BOM', icon: Package, href: '/admin/production?tab=bom' },
          { id: 'op-pmp', label: 'Calcul PMP & Prix Revient', icon: Calculator, href: '/admin/production?tab=pmp' },
          { id: 'op-stats', label: 'Historique Production', icon: BarChart3, href: '/admin/production?tab=history' },
        ],
      },
      {
        id: 'o-marches-hub',
        label: 'Marchés Publics',
        icon: Briefcase,
        children: [
          { id: 'op-marche', label: 'Contrats Marchés', icon: FileText, href: '/admin/marches' },
          { id: 'om-bl', label: 'Suivi BLs HT', icon: Truck, href: '/admin/marches?tab=bl' },
          { id: 'om-garantie', label: 'Retenue Garantie', icon: ShieldCheck, href: '/admin/marches?tab=garantie' },
          { id: 'om-decomptes', label: 'Décomptes Provisoires', icon: RefreshCw, href: '/admin/marches?tab=decomptes' },
        ],
      },
      {
        id: 'o-barcodes-hub',
        label: 'Codes-barres',
        icon: Barcode,
        children: [
          { id: 'op-barcodes', label: 'Impression Planche A4', icon: FileText, href: '/admin/barcodes' },
          { id: 'ob-thermique', label: 'Impression Thermique', icon: Printer, href: '/admin/barcodes?format=thermal' },
          { id: 'ob-gen', label: 'Générateur EAN13', icon: LinkIcon, href: '/admin/barcodes?mode=generator' },
        ],
      },
    ],
  },
]

export const ROLE_PERMISSION_TEMPLATES: RolePermissionTemplate[] = [
  {
    id: 'admin',
    label: isAr ? 'Admin complet' : 'Full Admin',
    arLabel: 'الإدارة الكاملة',
    allowedSections: ['achats', 'ventes', 'pos', 'commandes', 'stock', 'articles', 'clients', 'fournisseurs', 'vendeurs', 'objectifs', 'emballages-rendus', 'comptabilite', 'outils', 'agences', 'utilisateurs'],
    restrictedSections: [],
    sidebarVisibility: {
      'achats': true,
      'ventes': true,
      'pos': true,
      'commandes': true,
      'stock': true,
      'articles': true,
      'clients': true,
      'fournisseurs': true,
      'vendeurs': true,
      'objectifs': true,
      'emballages-rendus': true,
      'comptabilite': true,
      'outils': true,
      'situations': true,
      'agences': true,
      'utilisateurs': true,
    },
  },
  {
    id: 'magasinier',
    label: isAr ? 'Magasinier' : 'Warehouse Manager',
    arLabel: 'مدير المستودع',
    allowedSections: ['stock', 'achats', 'pos', 'emballages-rendus', 'agences'],
    restrictedSections: ['comptabilite', 'outils'],
    sidebarVisibility: {
      'achats': true,
      'ventes': false,
      'pos': true,
      'commandes': true,
      'stock': true,
      'articles': true,
      'clients': false,
      'fournisseurs': true,
      'vendeurs': false,
      'objectifs': false,
      'emballages-rendus': true,
      'comptabilite': false,
      'outils': true,
      'situations': false,
      'agences': true,
      'utilisateurs': false,
    },
  },
  {
    id: 'comptable',
    label: isAr ? 'Comptable' : 'Accountant',
    arLabel: 'المحاسب',
    allowedSections: ['comptabilite', 'pos', 'situations', 'outils', 'agences'],
    restrictedSections: ['ventes', 'achats'],
    sidebarVisibility: {
      'achats': false,
      'ventes': false,
      'pos': true,
      'commandes': false,
      'stock': true,
      'articles': false,
      'clients': true,
      'fournisseurs': true,
      'vendeurs': false,
      'objectifs': true,
      'emballages-rendus': true,
      'comptabilite': true,
      'outils': true,
      'situations': true,
      'agences': true,
      'utilisateurs': false,
    },
  },
  {
    id: 'superviseur',
    label: isAr ? 'مشرف مبيعات' : 'Sales Supervisor',
    arLabel: 'مشرف المبيعات',
    allowedSections: ['ventes', 'pos', 'objectifs', 'clients', 'agences'],
    restrictedSections: ['stock', 'comptabilite'],
    sidebarVisibility: {
      'achats': false,
      'ventes': true,
      'pos': true,
      'commandes': true,
      'stock': false,
      'articles': false,
      'clients': true,
      'fournisseurs': false,
      'vendeurs': true,
      'objectifs': true,
      'emballages-rendus': false,
      'comptabilite': false,
      'outils': false,
      'situations': false,
      'agences': true,
      'utilisateurs': false,
    },
  },
  {
    id: 'vendeur_pda',
    label: isAr ? 'بائع' : 'Salesperson',
    arLabel: 'بائع',
    allowedSections: ['ventes', 'pos', 'clients', 'agences'],
    restrictedSections: ['achats', 'stock', 'comptabilite', 'outils'],
    sidebarVisibility: {
      'achats': false,
      'ventes': true,
      'pos': true,
      'commandes': true,
      'stock': false,
      'articles': false,
      'clients': true,
      'fournisseurs': false,
      'vendeurs': false,
      'objectifs': false,
      'emballages-rendus': false,
      'comptabilite': false,
      'outils': false,
      'situations': false,
      'agences': false,
      'utilisateurs': false,
    },
  },
]

const AR_MENU_LABELS: Record<string, string> = {
  achats: 'المشتريات',
  ventes: 'المبيعات',
  pos: 'نظام POS',
  'pos-terminal-ventes-hub': 'محطة ومبيعات POS',
  'pos-terminal': 'محطة البيع المتنقل المباشر (POS)',
  'pos-bl-vendeurs': 'وصولات تسليم البائعين (مزامنة POS)',
  'pos-journal-vendeurs': 'دفتر يومية مبيعات POS',
  'pos-preventes': 'طلبيات الزبائن والمبيعات المسبقة POS',
  'pos-avoirs': 'مرتجعات وإشعارات خصم الزبائن POS',
  'pos-chargement-stock-hub': 'الشحن، المخزون والصناديق POS',
  'pos-demandes-chg': 'طلبات تحضير الشحن الواردة من POS',
  'pos-prep-magasinier': 'مراجعة وتأكيد تحضير الشحن للمخزن',
  'pos-prep-preventes': 'تحضير الشحن من الطلبيات المسبقة',
  'pos-quai-soir': 'مطابقة رصيف المساء (السلع غير المباعة)',
  'pos-casiers-mvt': 'حركة الصناديق الميدانية المتزامنة POS',
  'pos-changes': 'المبادلات والتوالف المتزامنة (Changes POS)',
  'pos-cloture-caisse-hub': 'إغلاق الصندوق والتحصيلات POS',
  'pos-cloture-60s': 'شباك إغلاق البائع اليومي (60 ثانية و QR)',
  'pos-cloture-ecarts': 'تسوية ومصادقة فوارق الصندوق والمخزون',
  'pos-cloture-comptoir': 'إغلاق وإبراء ذمة البائع (Comptoir)',
  'pos-quittances-clients': 'تحصيلات ووصولات قبض الزبائن POS',
  'pos-sync-health': 'مراقبة صحة المزامنة وإصدارات POS',
  'pos-terrain-gps-hub': 'الجولات، التتبع GPS، الزيارات والثلاجات',
  'pos-visites-gps': 'تتبع الزيارات والخريطة المباشرة GPS',
  'pos-motifs-nonvente': 'أسباب عدم البيع الميدانية POS',
  'pos-map-parcours': 'خريطة مسار الجولة اليومية POS',
  'pos-jours-secteurs': 'القطاعات وأيام ظهور الزبائن في POS',
  'pos-affect-clients': 'تعيين الزبائن للبائعين في POS',
  'pos-remarques-visites': 'ملاحظات ومبررات الزيارات الميدانية POS',
  'pos-frigos-sav': 'مراقبة وأعطال الثلاجات الميدانية POS',
  'pos-catalogue-stats-hub': 'الكتالوج، الأسعار وإحصائيات POS',
  'pos-articles-tarifs': 'المواد — التسمية العربية، الصور وأسعار POS',
  'pos-points-fidelite': 'سلم النقاط والولاء [POS]',
  'pos-familles-mobile': 'التسعيرات حسب العائلة [Mobile POS]',
  'pos-stats-globales': 'الأداء والإحصائيات العامة لنقطة البيع POS',
  'pos-stats-vendeurs': 'تفاصيل مبيعات البائعين عبر POS',
  'pos-admin-params-hub': 'الصلاحيات، المستخدمون وإعدادات POS',
  'pos-mobile-perms': 'صلاحيات وأذونات تطبيق الموبايل POS',
  'pos-users-quotas': 'حسابات، أدوار وسقوف مستخدمي POS',
  'pos-param-ventes': 'إعدادات المبيعات وخيارات محطة POS',
  'pos-param-retours': 'سياسة وضوابط المرتجعات المتزامنة مع POS',
  commandes: 'الطلبيات والوكالات',
  stock: 'المخزون',
  articles: 'المواد والمنتجات',
  clients: 'الزبائن',
  fournisseurs: 'الموردون',
  vendeurs: 'البائعون',
  objectifs: 'الأهداف',
  'emballages-rendus': 'التغليف والمرتجعات',
  agences: 'الوكالات',
  utilisateurs: 'المستخدمون والصلاحيات والأدوار',
  'emb-controle-hub': 'مراقبة وعهدة الصناديق والتغليف',
  'emb-saisie-najah': 'تسجيل مرتجعات الصناديق من الشاحنات',
  'emb-controle-f33': 'مراقبة الصناديق الفارغة',
  'emb-stock-r45e': 'مخزون الصناديق والتغليف (6 فئات)',
  'emb-referentiel-t02': 'دليل وتعريفات الصناديق والتغليف',
  'rd-commercial-hub': 'المرتجعات التجارية',
  'rd-commercial-f16': 'المرتجعات التجارية والفوترة',
  'rd-journal-rc-f181': 'دفتر يومية المرتجعات التجارية',
  'rd-famille-f32': 'مراقبة المرتجعات حسب العائلة',
  'rd-technique-hub': 'المرتجعات التقنية والتوالف',
  'rd-technique-f16': 'المرتجعات التقنية عند التفريغ',
  'rd-journal-rt-f181': 'دفتر يومية المرتجعات التقنية والمتلاشيات',
  'rd-analyse-tournees-f182': 'تحليل المرتجعات حسب الوكالة والبائع',
  'rd-jetes-agence-usine-r48': 'مقارنة تالف الوكالة مع تالف المصنع',
  'rd-avaries-danone': 'بوابة المتلاشيات وإرجاع المصنع Danone',
  'rd-saines-quai-hub': 'السلع الصالحة غير المباعة (رصيف المساء)',
  'rd-quai-soir-saines': 'مطابقة رصيف المساء (السلع الصالحة فقط)',
  'obj-mensuels-hub': 'الأهداف الشهرية وأداء البائعين',
  'obj-suivi-mensuel': 'الأهداف الشهرية والوتيرة اليومية (Run-Rate)',
  'obj-valeur-tarifs': 'أهداف المبيعات (بالقيمة - درهم)',
  'obj-article-tarifs': 'أهداف المبيعات حسب المادة والكمية',
  'obj-agence-f70-hub': 'أهداف الوكالة ومقارنات الأداء',
  'obj-comparatif-f70-achat': 'مقارنة الأهداف والمشتريات',
  'obj-comparatif-f70-vente': 'مقارنة الأهداف والمبيعات',
  'obj-saisie-f70': 'تسجيل أهداف الوكالة',
  'obj-edition-f70-e70': 'طباعة وتعديل أهداف الوكالة',
  'obj-achats-f70-tab': 'متابعة أهداف المشتريات',
  'obj-generation-f81': 'توليد أهداف الوكالات',
  'obj-maj-f80': 'تحديث أهداف الوكالات',
  'obj-edition-f80-e80': 'طباعة هدف الوكالة',
  'obj-validation-f80': 'المصادقة على أهداف الوكالات',
  'obj-comparatif-tournee-f80': 'مقارنة الأهداف والمبيعات حسب الوكالة',
  'obj-commissions-hub': 'العمولات والأداء',
  'obj-commissions-bareme': 'سلم وجدول العمولات',
  'obj-commissions-calc': 'حساب عمولات البائعين وكشف الأخطاء',
  'obj-analyses-hub': 'تحليلات ومقارنات دورية',
  'obj-comp-ventes-f50': 'مقارنة المبيعات الإجمالية',
  'obj-comp-tournee-f51': 'مقارنة مبيعات الوكالات',
  'obj-variation-ca-f202': 'تطور رقم المعاملات للوكالات',
  comptabilite: 'المحاسبة',
  outils: 'الأدوات',

  // Commandes & Agences
  'cmd-chargement-hub': 'عمليات تحميل وتفريغ الشاحنات',
  'cmd-stats-tournees-hub': 'إحصائيات وتقارير الوكالات',
  'cmd-rendus-emballages-hub': 'متابعة المرتجعات والصناديق',
  'cmd-flotte-hub': 'إدارة الوكالات والبائعين',
  'cmd-loading-bons': 'وصولات تحميل الشاحنات',
  'cmd-hist-access': 'سجل الطلبيات والشحن حسب التاريخ',
  'cmd-feuille-chargement': 'ورقة الشحن (المصفوفة والشحن الإجمالي)',
  'cmd-journal-f18': 'دفتر يومية المبيعات حسب المادة',
  'cmd-recap-f18': 'ملخص المبيعات الشامل والضريبة',
  'cmd-ventes-gammes-f49': 'المبيعات حسب العائلة',
  'vcs-recap-f18': 'ملخص المبيعات الشامل والضريبة',
  'vcs-journal-f18': 'دفتر يومية المبيعات حسب المادة',
  'cmd-loading-prep': 'تحضير الشحن (طلبيات مسبقة)',
  'cmd-chargement-prep': 'تحضير الشحن للمخزن',
  'cmd-orders-vendeurs': 'طلبيات البائعين (تسجيل ومتابعة)',
  'cmd-invendus-hub': 'استرجاع البضائع غير المباعة ورصيف المساء',
  'cmd-dechargement-soir': 'تسوية ومطابقة رصيف المساء (تفريغ)',
  'cmd-transferts-camions': 'التحويلات بين المستودع والشاحنات',
  'cmd-retours-bl': 'فواتير الإرجاع واسترجاع البضائع',
  'cmd-perimes-hub': 'البضائع المنتهية الصلاحية والتوالف (Changes)',
  'cmd-echanges-saisie': 'إدارة المبادلات والمنتجات منتهية الصلاحية (Changes)',
  'cmd-avaries-hub': 'بوابة التوالف وإرجاع المصنع Danone',

  // Clients
  'cli-repertoire-hub': 'دليل وملفات الزبائن',
  'cli-liste': 'قائمة ودليل الزبائن',
  'cli-affectation': 'تعيين الزبائن للبائعين',
  'cli-tarifs': 'تعريفات وأسعار الزبائن',
  'cli-danone-promos': 'مجانيات وعروض دانون',
  'cli-compta-hub': 'محاسبة ومدفوعات الزبائن',
  'cli-reglement': 'تسجيل مدفوعات الزبائن',
  'cli-remises': 'الخصومات والتخفيضات',
  'cli-retours': 'إرجاع المبالغ النقدية',
  'cli-cheques': 'شيكات وكمبيالات الزبائن',
  'cli-situations-hub': 'كشوفات وأرصدة الزبائن',
  'cli-releve': 'كشف حساب الزبون التفصيلي',
  'cli-soldes-glob': 'الأرصدة والوضعية الشاملة',
  'cli-impayes': 'متابعة الديون العالقة',
  'cli-stats-hub': 'إحصائيات وتحليلات الزبائن',
  'cli-ca-rank': 'رقم المعاملات حسب الزبون',
  'cli-scoring': 'تحليل وتقييم مخاطر الزبائن',
  'cli-stats-ventes': 'إحصائيات مبيعات الزبائن',

  // Fournisseurs
  'frn-repertoire-hub': 'دليل وملفات الموردين',
  'frn-liste': 'قائمة ودليل الموردين',
  'frn-cmd': 'طلبيات الشراء للمصنع',
  'frn-bl-achats': 'وصولات استلام المشتريات',
  'frn-avoirs': 'إرجاع واسترداد الموردين',
  'frn-compta-hub': 'محاسبة وأداءات الموردين',
  'frn-reglement': 'تسجيل أداءات ودفعات الموردين',
  'frn-remises': 'تخفيضات وخصومات المصنع',
  'frn-traites': 'الشيكات والكمبيالات الصادرة',
  'frn-facturation': 'فواتير وجدولة ديون الموردين',
  'frn-situations-hub': 'كشوفات وأرصدة الموردين',
  'frn-releve': 'كشف حساب المورد التفصيلي',
  'frn-soldes-glob': 'الأرصدة والوضعية العامة للموردين',
  'frn-lettrage': 'مطابقة الفواتير مع الدفعات',
  'frn-stats-hub': 'إحصائيات وتحليلات الموردين',
  'frn-stats-achats': 'إحصائيات المشتريات حسب المورد',
  'frn-historique-prix': 'سجل الحركات وتطور الأسعار',

  // Vendeurs
  'vnd-profils-hub': 'دليل وتعيينات البائعين',
  'vnd-liste': 'قائمة وملفات البائعين',
  'vnd-affect-secteurs': 'تعيين البائعين للقطاعات',
  'vnd-affect-clients': 'تعيين الزبائن للبائعين',
  'vnd-affect-users': 'تعيين المستخدمين للبائعين',
  'vnd-cloture-hub': 'إغلاق وصندوق البائعين',
  'vnd-cloture-saisie': 'شباك إغلاق البائع (60 ثانية)',
  'vnd-cloture-ecarts': 'تسوية فوارق الصندوق والمخزون',
  'vnd-quai-soir': 'مطابقة رصيف المساء',
  'vnd-pos-app': 'تطبيق البيع المتنقل POS',
  'vnd-objectifs-hub': 'الأهداف والعمولات',
  'vnd-objectifs-suivi': 'الأهداف الشهرية واليومية',
  'vnd-commissions-calc': 'حساب عمولات البائعين',
  'vnd-commissions-bareme': 'سلم وجدول العمولات',
  'vnd-tournees-hub': 'الجولات والتتبع الميداني GPS',
  'vnd-visites-live': 'تتبع الزيارات والخريطة المباشرة GPS',
  'vnd-motifs-nonvente': 'أسباب عدم البيع',
  'vnd-stats-vendeur': 'إحصائيات مبيعات البائع',
  'vnd-perf-pos': 'أداء البيع المتنقل ونسبة التغطية',
  'vnd-perms-hub': 'أذواق تطبيق الموبايل',
  'vnd-mobile-perms': 'أذونات تطبيق الموبايل',

  // Articles & Statistiques
  'art-catalogue-hub': 'دليل وملفات المواد والتسعيرات',
  'art-liste': 'المواد — التجارة والتسعيرات والباركود',
  'art-achats-stock': 'المواد — الشراء، التكلفة والمخزون',
  'art-familles-t00': 'تدبير عائلات وأصناف المواد',
  'art-import': 'استيراد المواد (Excel / CSV)',
  'art-barcodes': 'طباعة وتوليد الباركود (A4 وحراري)',
  'art-conversion': 'التحويل والصناديق (وحدات التعبئة)',
  'art-tarifs-hub': 'التعريفات، العروض والعائلات',
  'art-tarifs-grille': 'جدول الأسعار حسب المادة',
  'art-tarifs-familles': 'الأسعار حسب العائلات والأصناف',
  'art-promos': 'محرك مجانيات وعروض دانون (10+1)',
  'art-nomenclature': 'الشجرة الفنية للمواد المركبة (BOM)',
  'art-stock-hub': 'المخزون وحركات المادة',
  'art-fiche-stock': 'بطاقة حركة المخزون لكل مادة',
  'art-etat-stock': 'حالة وتوفر المخزون',
  'art-valeur-pmp': 'تقييم المخزون وسعر التكلفة (PMP)',
  'art-mouvements': 'سجل الوارد والمنصرف لكل مادة',
  'art-stats-hub': 'إحصائيات وأداء المواد',
  'art-stats-ventes': 'إحصائيات المبيعات والشراء حسب المادة',
  'art-stats-familles': 'إحصائيات المبيعات حسب عائلة المواد',
  'art-marges': 'الهوامش والربحية لكل مادة',
  'art-evolution-prix': 'تطور الأسعار وتكلفة الإنتاج',

  // Stock
  'stk-etat-hub': 'حالة المخزون',
  'stk-articles-stock': 'المواد : المخزون، الحد الأدنى و PMP',
  'stk-etat-global': 'حالة المخزون الشاملة',
  'stk-fiche-art': 'بطاقة المخزون لكل مادة',
  'stk-valeur': 'تقييم المخزون (PMP)',
  'stk-rapports': 'تقارير وحركات المخزون اليومية',
  'stk-inventaire-hub': 'الجرد',
  'stk-inv-saisie': 'إدخال الجرد الفعلي',
  'stk-inv-recalc': 'فوارق الجرد وإعادة الحساب',
  'stk-transferts-hub': 'تحويلات المخزون',
  'stk-tr-inter': 'التحويلات بين المستودعات والشاحنات',
  'stk-tr-prep': 'تحضير الشحن (طلبيات مسبقة)',
  'stk-tr-soir': 'تسوية الرصيف المسائي',
  'stk-tr-damaged': 'المتلاشيات والمرتجع للمصنع',
  'stk-conversion-hub': 'تحويل وحدات المخزون',
  'stk-cv-colis': 'تحويل (صناديق / وحدات)',
  'stk-entrees-achats': 'واردات المشتريات والاستلام',

  // Utilisateurs
  'u-roles': 'تعريف الأدوار وصلاحيات الشاشات',
  'u-users': 'المستخدمون ومنح الأدوار',
  'u-permissions': 'الصلاحيات وحقوق الوصول',

  // Achats
  'a-bl': 'وصولات الاستلام ومشتريات المصنع',
  'a-cmd': 'طلبات الشراء للموردين (المصنع)',
  'a-fact': 'فوترة المشتريات ومطابقة الوصولات',
  'a-avoirs': 'مرتجعات وإشعارات خصم الموردين',
  'a-recap-hub': 'الملخصات والكشوف الدورية للمشتريات',
  'a-ristournes-f32': 'كشف الحسومات والمكافآت حسب العائلة',
  'a-comparatif-obj-f70': 'مقارنة الأهداف مع مشتريات الوكالة',
  'a-stats-hub': 'إحصائيات وتحليلات المشتريات',
  'a-articles-achats': 'المواد : الموردون، أثمنة الشراء والهوامش',
  'a-param-achats': 'إعدادات المشتريات والموردين',
  'ast-av-global': 'المشتريات مقابل المبيعات',
  'ast-av-famille': 'المشتريات حسب عائلات المواد',
  'ast-av-fournisseur': 'المشتريات حسب المورد',
  'ast-av-variation': 'مخطط تطور رقم معاملات المشتريات (Graphique)',
  'a-recap-par-mois': 'استلامات المشتريات الشهرية حسب العائلة',
  'a-achat-prix-vente': 'المشتريات بسعر البيع ومعدل المساهمة',
  'a-recap-comparatif': 'مقارنة الاستلامات بين فترتين',

  // Ventes
  'v-direct-depot-hub': 'البيع المباشر من المستودع (Comptoir)',
  'vdp-bl': 'وصولات البيع المباشر من المستودع',
  'vdp-fact': 'فواتير البيع المباشر من المستودع',
  'vdp-fourn': 'مبيعات مباشرة من المورد / كبار الزبناء',
  'vdp-devis': 'عروض الأسعار والبروفورما بالمستودع',
  'vdp-avoirs': 'إرجاع واسترداد المستودع',

  'v-tournee-vendeurs-hub': 'مبيعات البائعين والوكالات (Agence)',
  'vvd-bl': 'وصولات تسليم البائعين للزبائن',
  'vvd-pos': 'تطبيق البيع المتنقل الميداني (POS)',
  'vvd-cmd': 'طلبيات الزبائن عبر البائعين',
  'vvd-avoirs': 'مرتجعات الزبائن عبر البائعين',
  'vvd-visites': 'تتبع الزيارات والخريطة المباشرة GPS',

  'v-consult-hub': 'سجلات، متابعة وإحصائيات المبيعات',
  'vcs-all': 'السجل العام لوصولات التسليم والمبيعات',
  'vcs-depot': 'يومية مبيعات المستودع',
  'vcs-vendeurs': 'يومية مبيعات الموزعين',
  'vcs-livraisons': 'سجل وحالة وصولات التسليم',
  'vcs-stats': 'إحصائيات وتحليلات المبيعات',
  'vcs-rapports': 'تقارير المبيعات اليومية',

  // Comptabilité
  'c-cloture-vendeur': 'إغلاق وصندوق البائعين',
  'cclot-saisie': 'شباك إغلاق البائع اليومي (60 ثانية)',
  'cclot-comptoir-2030': 'تسوية ومحاسبة البائع (الشباك)',
  'cclot-synthese-manques': 'متابعة النواقص والمصاريف',
  'cclot-ecarts': 'تسوية فوارق الصندوق والمخزون',
  'c-clients': 'مداخيل الزبناء',
  'cc-reg': 'تحصيل ومدفوعات الزبائن',
  'cc-remise': 'تخفيضات وخصومات الزبائن',
  'cc-retour': 'إرجاع المبالغ النقدية للزبائن',
  'c-fournisseurs': 'أداءات الموردين',
  'cf-reg': 'أداءات ودفعات الموردين',
  'cf-remise': 'تخفيضات وخصومات الموردين',
  'c-impayes': 'الشيكات والكمبيالات غير المدفوعة',
  'c-caisse-divers': 'الخزينة والصناديق',
  'ccd-trf': 'تحويل بين الصناديق',
  'ccd-caisses-sit': 'كشف وحالة الصناديق والسيولة',
  'ccd-reg': 'تسوية الصندوق',
  'ccd-charges': 'المصاريف وأعباء الاستغلال',
  'c-solde-depart': 'رصيد الانطلاق للصناديق',
  'cmd-hist': 'سجل حركات الخزينة',
  'c-banques': 'الأبناك',
  'cc-suivi': 'محفظة الشيكات',
  'cb-remis': 'إيداع بالبنك',
  'cb-valeur': 'قيمة غير مؤداة',
  'cb-vers': 'إيداع / سحب',
  'cb-ops': 'العمليات البنكية',
  'c-lettrage': 'مطابقة وتنقيط الحسابات',
  'cl-clients': 'مطابقة حسابات الزبائن والموردين',
  'cdl-clients': 'إلغاء وفك مطابقة الحسابات',
  'c-rentabilite-hub': 'الهوامش والنتائج المالية',
  'cr-marges': 'الهوامش الإجمالية والأرباح الصافية',
  'cr-rapports': 'التقارير المالية وحركات الصندوق',

  // Outils
  'o-fournisseurs': 'الموردون',
  'o-articles': 'المواد — التجارة والتسعير',
  'o-articles-achats-stock': 'المواد — الشراء والمخزون',
  'o-services': 'الخدمات',
  'o-clients': 'الزبناء',
  'o-compteurs': 'العدادات',
  'o-inventaire': 'الجرد',
  'oi-saisie': 'إدخال الجرد',
  'oi-ref': 'الجرد وإعادة الحساب',
  'o-creations-rapides': 'الإنشاء السريع والبيانات المرجعية',
  'ocr-agences': 'الوكالات والمستودعات',
  'ocr-emballages': 'الصناديق والعهدة',
  'ocr-caisses': 'الصناديق والخزائن',
  'ocr-banques': 'الحسابات البنكية',
  'ocr-charges': 'المصاريف والأعباء',
  'ocr-ops-banque': 'العمليات البنكية',
  'ocr-remarques': 'ملاحظات الزيارات الميدانية',
  'o-conversion-stock': 'تحويل المخزون',
  'ocv-ref': 'تحويل (صناديق / وحدات)',
  'o-transferts-stock': 'تحويلات المخزون',
  'otr-ref': 'تحويلات بين المستودعات',
  'otr-prep': 'تحضير الشحن',
  'otr-soir': 'مطابقة رصيف المساء',
  'otr-damaged': 'التوالف ومرتجع المصنع',
  'o-param': 'الإعدادات',
  'o-fiche-tarifs': 'بطاقة تسعير الزبناء',
  'ot-ref': 'التسعيرات والعروض',
  'ot-danone-promos': 'محرك مجانيات وعروض دانون',
  'o-mdf-hub': 'حظيرة الثلاجات (MDF)',
  'omdf-suivi': 'تتبع الثلاجات والإصلاحات',
  'omdf-scoring': 'تحليل وتنقيط الزبناء',
  'omdf-migr': 'استيراد واسترجاع البيانات',
  'o-affect-cv': 'تعيين الزبناء/البائعون',
  'o-affect-uu': 'تعيين المستخدمين/المستخدمين',
  'o-affect-us': 'السكتور وأيام الزيارة',
  'o-changes': 'التوالف والمرتجعات',
  'och-saisie': 'إدخال واستشارة التوالف',
  'o-telegram': 'قناة تيليغرام',
  'o-production-hub': 'الإنتاج',
  'op-prod': 'أوامر التصنيع',
  'op-nomenclature': 'شجرة المواد (BOM)',
  'op-pmp': 'سعر التكلفة (PMP)',
  'op-stats': 'سجل الإنتاج',
  'o-marches-hub': 'الصفقات العمومية',
  'op-marche': 'عقود الصفقات',
  'om-bl': 'متابعة الوصولات',
  'om-garantie': 'الضمان المالي',
  'om-decomptes': 'كشوفات الحساب',
  'o-barcodes-hub': 'الباركود',
  'op-barcodes': 'طباعة A4',
  'ob-thermique': 'طباعة حرارية',
  'ob-gen': 'توليد EAN13',
}

function ShellSearchObserver({ onQueryChange }: { onQueryChange: (q: string) => void }) {
  const searchParams = useSearchParams()
  const q = searchParams.toString()
  useEffect(() => {
    onQueryChange(q)
  }, [q, onQueryChange])
  return null
}

function sectionContainsHref(sectionId: MainSectionId, pathname: string, query: string = ''): boolean {
  const sec = SECTIONS.find((s) => s.id === sectionId)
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

function resolveSectionFromPath(pathname: string, query: string = ''): MainSectionId {
  const q = query.toLowerCase()
  if (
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
  if (pathname.includes('/cheques') || pathname.includes('/banques') || pathname.includes('/comptabilite')) return 'comptabilite'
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

function SubMenuItemRow({
  item,
  level = 0,
  pathname,
  currentQuery,
  expandedIds,
  onToggle,
  onAction,
  isAr = false,
  forceExpand = false,
  onNavigate,
}: {
  item: SubMenuItem
  level?: number
  pathname: string
  currentQuery: string
  expandedIds: Record<string, boolean>
  onToggle: (id: string) => void
  onAction?: (actionName: string) => void
  isAr?: boolean
  forceExpand?: boolean
  onNavigate?: () => void
}) {
  const router = useRouter()
  const hasChildren = Boolean(item.children && item.children.length > 0)
  const isExpanded = forceExpand || Boolean(expandedIds[item.id])
  const ItemIcon = item.icon
  const isItemActive = useMemo(() => {
    if (!item.href) return false
    const [itemPath, itemQuery] = item.href.split('?')
    if (pathname !== itemPath) return false
    if (!itemQuery) return !currentQuery
    const itemParams = new URLSearchParams(itemQuery)
    const activeParams = new URLSearchParams(currentQuery)
    for (const [k, v] of itemParams.entries()) {
      if (activeParams.get(k) !== v) return false
    }
    return true
  }, [item.href, pathname, currentQuery])
  const displayLabel = isAr && AR_MENU_LABELS[item.id] ? AR_MENU_LABELS[item.id] : item.label

  if (hasChildren) {
    return (
      <div className="w-full">
        <button
          type="button"
          onClick={() => onToggle(item.id)}
          className={`w-full flex items-center justify-between rounded px-2.5 py-1.5 text-xs font-semibold transition text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer ${
            isExpanded ? 'text-[#0284c7] font-bold' : ''
          }`}
        >
          <div className="flex items-center gap-2 truncate">
            {ItemIcon && (
              <ItemIcon
                className={`h-4 w-4 shrink-0 ${
                  isExpanded ? 'text-[#0284c7]' : 'text-slate-500'
                }`}
              />
            )}
            <span className="truncate">{displayLabel}</span>
          </div>
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[#0284c7] shrink-0" />
          ) : (
            <ChevronRight className={`h-3.5 w-3.5 text-slate-400 shrink-0 ${isAr ? 'rotate-180' : ''}`} />
          )}
        </button>

        {isExpanded && item.children && (
          <div className={`${isAr ? 'border-r mr-3.5 pr-2' : 'border-l ml-3.5 pl-2'} border-slate-300 my-0.5 space-y-0.5`}>
            {item.children.map((child) => (
              <SubMenuItemRow
                key={child.id}
                item={child}
                level={level + 1}
                pathname={pathname}
                currentQuery={currentQuery}
                expandedIds={expandedIds}
                onToggle={onToggle}
                onAction={onAction}
                isAr={isAr}
                forceExpand={forceExpand}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (item.action) {
    return (
      <button
        type="button"
        onClick={() => {
          if (onAction) onAction(item.action!)
          if (onNavigate) onNavigate()
        }}
        className={`w-full flex items-center justify-between rounded px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium transition cursor-pointer ${
          isAr ? 'text-right' : 'text-left'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {ItemIcon && <ItemIcon className="h-4 w-4 shrink-0 text-slate-500" />}
          <span className="truncate">{displayLabel}</span>
        </div>
      </button>
    )
  }

  return (
    <Link
      href={item.href || '#'}
      prefetch={false}
      onClick={(e) => {
        e.preventDefault()
        if (item.href && item.href !== '#' && !item.href.startsWith('http')) {
          router.push(item.href)
        }
        if (onNavigate) onNavigate()
      }}
      onMouseEnter={() => {
        if (item.href && item.href !== '#' && !item.href.startsWith('http')) {
          router.prefetch(item.href)
        }
      }}
      className={`flex items-center justify-between rounded px-2.5 py-1.5 text-xs transition ${
        isItemActive
          ? 'bg-[#e0f2fe] text-[#0369a1] font-bold shadow-2xs'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
      }`}
    >
      <div className="flex items-center gap-2 truncate">
        {ItemIcon && (
          <ItemIcon
            className={`h-4 w-4 shrink-0 ${
              isItemActive ? 'text-[#0284c7]' : 'text-slate-500'
            }`}
          />
        )}
        <span className="truncate">{displayLabel}</span>
      </div>
    </Link>
  )
}

export default function SalgesDesktopShell({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const mainRef = useRef<HTMLDivElement>(null)
  const { language, setLanguage } = useLanguage()
  const isAr = language === 'ar'

  const [currentQuery, setCurrentQuery] = useState<string>('')
  const [activeSectionId, setActiveSectionId] = useState<MainSectionId>(() =>
    resolveSectionFromPath(pathname)
  )
  const [secondaryCollapsed, setSecondaryCollapsed] = useState<boolean>(false)
  const [searchScreenText, setSearchScreenText] = useState<string>('')
  const [currentTime, setCurrentTime] = useState<string>('')
  const [formattedToday, setFormattedToday] = useState<string>('')
  const [currentAgency, setCurrentAgency] = useState<string>('027:ABDELAILAH BOUKATCHA')
  const [changeAgencyModalOpen, setChangeAgencyModalOpen] = useState(false)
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
  const [userCardOpen, setUserCardOpen] = useState<boolean>(true)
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
      if (sectionContainsHref(prev, pathname, currentQuery)) return prev
      return explicitResolved
    })
  }, [pathname, currentQuery])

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
      const currentUser = (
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
          if (seller && seller.seller_code) {
            setActiveUserCode(String(seller.seller_code))
          } else if (seller && seller.id) {
            setActiveUserCode(String(seller.id))
          }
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
          fetch(`/api/sync-permissions?user=${encodeURIComponent(currentUser)}`, {
            cache: 'no-store',
          }),
          fetch(`/api/sync-user-credentials?user=${encodeURIComponent(currentUser)}`, {
            cache: 'no-store',
          }),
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
          if (Array.isArray(parsedRoles) && parsedRoles.length > 0) {
            setUserAssignedRoles(parsedRoles)
          }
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
    const syncAgenciesList = () => {
      setAvailableAgenciesList(getAllSystemAgencies())
    }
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
    const updateDateLabel = () => {
      const now = new Date()
      setFormattedToday(
        now.toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })
      )
    }
    updateDateLabel()
  }, [isAr])

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => (prev[id] ? {} : { [id]: true }))
  }

  const handleAction = (actionName: string) => {
    if (actionName === 'openChangeAgency') {
      setTempAgencySelect(currentAgency)
      setChangeAgencyModalOpen(true)
    }
  }

  const handleConfirmChangeAgency = () => {
    setCurrentAgency(tempAgencySelect)
    safeLocalStorageSetItem('salges_active_agency_v1', tempAgencySelect)
    window.dispatchEvent(new CustomEvent('salges-agency-change', { detail: { agency: tempAgencySelect } }))
    setChangeAgencyModalOpen(false)
    toast.success(isAr ? `تم تغيير وكالة SALGES : ${tempAgencySelect}` : `Agence SALGES changée avec succès : ${tempAgencySelect}`)
  }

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
    const onTelegramAlert = () => {
      setTelegramAlertCount(getTelegramAlerts().length)
    }
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'f' || e.key === 'F')) {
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
      const hours = String(now.getHours()).padStart(2, '0')
      const minutes = String(now.getMinutes()).padStart(2, '0')
      setCurrentTime(`${hours}:${minutes}`)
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

  const handleSwitchRole = (role: SmartRoleId) => {
    if (role === 'vendeur_pda') {
      router.push('/sales/new')
      return
    }
    setActiveSmartRole(role)
    setWorkspaceMode('smart')
    setSavedWorkspaceMode('smart')
    setSavedSmartRole(role)
    if (pathname !== '/admin') {
      router.push('/admin')
    }
  }

  const handleToggleWorkspaceMode = () => {
    const next: WorkspaceUiMode = workspaceMode === 'smart' ? 'classic' : 'smart'
    setWorkspaceMode(next)
    setSavedWorkspaceMode(next)
    toast.info(
      next === 'smart'
        ? isAr
          ? 'SALGES — تم تفعيل الواجهة العصرية الحديثة (Style Moderne)'
          : 'SALGES — Style Moderne activé (Interface épurée & dynamique)'
        : isAr
        ? 'SALGES — تم تفعيل النمط المكتبي الكلاسيكي'
        : 'SALGES — Mode Desktop Classique activé (Interface dense multi-fenêtres)'
    )
  }

  const handleToggleDensity = () => {
    const next: WorkspaceDensity = density === 'compact' ? 'comfortable' : 'compact'
    setDensity(next)
    setSavedWorkspaceDensity(next)
  }

  const handleToggleFocusMode = () => {
    setFocusMode((prev) => {
      const next = !prev
      if (next) setSecondaryCollapsed(true)
      return next
    })
  }

  const handleCloseProgram = () => {
    try {
      // Clear stored authentication data so user must log in again
      safeLocalStorageRemoveItem('salges_active_user')
      safeLocalStorageRemoveItem('salges_logged_user')
      safeLocalStorageRemoveItem('salges_active_agency_v1')
      safeLocalStorageRemoveItem('salges_user_menutree_' + activeUsername)
    } catch {}
    try {
      window.close()
    } catch {}
    try {
      router.push('/admin/login')
    } catch {}
  }

  const isAdminAccount = useMemo(
    () =>
      activeUsername.trim().toLowerCase() === 'admin' ||
      userAssignedRoles.includes('admin'),
    [activeUsername, userAssignedRoles]
  )

  const visibleTopRoles = useMemo(() => {
    const desktopRoles = definedRoles.filter((r) => r.id !== 'vendeur_pda')
    if (isAdminAccount) return desktopRoles
    const granted = definedRoles.filter((r) => userAssignedRoles.includes(r.id))
    if (granted.length > 0) return granted
    const nonAdminFallback = desktopRoles.find((r) => r.id === 'magasinier') || desktopRoles.find((r) => r.id !== 'admin')
    return nonAdminFallback ? [nonAdminFallback] : []
  }, [definedRoles, isAdminAccount, userAssignedRoles])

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
    return (
      definedRoles.find((r) => r.id === activeRoleId) ||
      visibleTopRoles[0] ||
      fallback
    )
  }, [definedRoles, activeRoleId, visibleTopRoles, isAdminAccount])

  const effectiveUserRoleResult = useMemo(() => {
    if (isAdminAccount && activeRoleDef) {
      return computeEffectivePermissionsForRoles([activeRoleDef.id], definedRoles)
    }
    return computeEffectivePermissionsForRoles(userAssignedRoles, definedRoles)
  }, [isAdminAccount, activeRoleDef, userAssignedRoles, definedRoles])

  const effectiveMenuTree = useMemo(() => {
    if (isAdminAccount && activeRoleDef) {
      return activeRoleDef.menuTree
    }
    if (userMenuPermissions && userMenuPermissions.length > 0) {
      return userMenuPermissions
    }
    return effectiveUserRoleResult.menuTree
  }, [isAdminAccount, activeRoleDef, userMenuPermissions, effectiveUserRoleResult])

  const currentScreenCrud = useMemo(() => {
    const effectiveUserForGuard =
      isAdminAccount && activeRoleDef?.id === 'admin' ? 'admin' : activeUsername
    return resolveScreenCrudFromMenuTree(
      effectiveMenuTree,
      pathname,
      currentQuery,
      effectiveUserForGuard
    )
  }, [isAdminAccount, activeRoleDef, activeUsername, effectiveMenuTree, pathname, currentQuery])

  const activeRoleDisplayLabel = useMemo(() => {
    if (!activeRoleDef) return 'SALGES Admin'
    return isAr ? activeRoleDef.nameAr || activeRoleDef.name : activeRoleDef.name
  }, [activeRoleDef, isAr])

  const handleSelectSalgesRole = (roleDef: SalgesRoleDefinition) => {
    if (roleDef.id === 'vendeur_pda') {
      router.push('/sales/new')
      return
    }
    setActiveRoleId(roleDef.id)
    setActiveSmartRole(roleDef.workspaceCockpit)
    setWorkspaceMode('smart')
    setSavedWorkspaceMode('smart')
    setSavedSmartRole(roleDef.workspaceCockpit)
    if (pathname !== '/admin') {
      router.push('/admin')
    }
  }

  const localizedSections = useMemo(() => {
    const allowedSectionSet = new Set<string>(effectiveUserRoleResult.allowedSections || [])
    const bypassAdmin = isAdminAccount && activeRoleDef?.id === 'admin'

    const allowedSections = SECTIONS.filter((sec) => {
      if (bypassAdmin) return true
      if (allowedSectionSet.size > 0 && !allowedSectionSet.has(sec.id)) return false
      return isSectionAllowedByMenuTree(effectiveMenuTree, sec.id, bypassAdmin ? 'admin' : activeUsername)
    })

    const resultSections = allowedSections.map((sec) => {
      const mapItems = (items: SubMenuItem[]): SubMenuItem[] => {
        return items
          .filter((item) => {
            if (bypassAdmin) return true
            if (item.children && item.children.length > 0) return true
            return isSubMenuAllowedByMenuTree(
              effectiveMenuTree,
              item.id,
              item.href,
              bypassAdmin ? 'admin' : activeUsername
            )
          })
          .map((it) => ({
            ...it,
            label: isAr ? AR_MENU_LABELS[it.id] || it.label : it.label,
            children: it.children ? mapItems(it.children) : undefined,
          }))
          .filter((it) => !it.children || it.children.length > 0)
      }

      return {
        ...sec,
        label: isAr ? AR_MENU_LABELS[sec.id] || sec.label : sec.label,
        items: sec.items ? mapItems(sec.items) : undefined,
      }
    })

    return resultSections
  }, [isAr, effectiveUserRoleResult, effectiveMenuTree, isAdminAccount, activeRoleDef, activeUsername])

  const currentSection = useMemo(() => {
    return localizedSections.find((s) => s.id === activeSectionId) || localizedSections[0] || undefined
  }, [activeSectionId, localizedSections])

  const filteredItems = useMemo(() => {
    const baseItems = currentSection?.items || []
    if (!searchScreenText.trim()) return baseItems

    const filterTree = (items: SubMenuItem[]): SubMenuItem[] => {
      const result: SubMenuItem[] = []
      for (const item of items) {
        const matchesSelf = item.label
          .toLowerCase()
          .includes(searchScreenText.toLowerCase())
        const filteredChildren = item.children ? filterTree(item.children) : []
        if (matchesSelf || filteredChildren.length > 0) {
          result.push({
            ...item,
            children: filteredChildren.length > 0 ? filteredChildren : item.children,
          })
        }
      }
      return result
    }

    return filterTree(currentSection?.items || [])
  }, [currentSection, searchScreenText])

  if (pathname === '/admin/login') {
    return <>{children}</>
  }

  const showClassicHomeBanner = pathname === '/admin' && workspaceMode === 'classic'

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`flex flex-col h-screen w-screen overflow-hidden bg-[#f0f4f8] font-sans text-slate-800 antialiased select-none ${isAr ? 'text-right' : 'text-left'} ${workspaceMode === 'classic' ? 'ms-access-classic-shell' : 'ms-access-modern-shell'} ${density === 'compact' ? 'salges-density-compact' : ''}`}>
      <Suspense fallback={null}>
        <ShellSearchObserver onQueryChange={setCurrentQuery} />
          </Suspense>
            {/* ================= TOP BAR: SALGES ROLE-BASED SMART WORKSPACES (full width, top of desktop screen) ================= */}
            {!focusMode && (
              <div className="w-full shrink-0 bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white border-b border-slate-700/80 px-3 sm:px-5 py-2.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 xl:gap-4 shadow-sm z-30 print:hidden">
                <Link
                  href="/admin"
                  className="flex items-center gap-3 min-w-0 group"
                >
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center font-black text-lg shadow-md border border-white/15 shrink-0 group-hover:scale-105 transition">
                    S
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                        {isAr ? 'فضاءات عمل SALGES الذكية' : 'SALGES Role-Based Smart Workspaces'}
                      </span>
                      <span className="text-[11px] text-slate-300 font-medium hidden sm:inline">
                        {isAr ? 'فضاءات العمل الذكية حسب الدور' : 'Espaces de Travail Intelligents par Rôle'}
                      </span>
                    </div>
                    <h1 className="text-sm sm:text-base font-extrabold tracking-tight mt-0.5 truncate">
                      {activeSmartRole === 'magasinier'
                        ? isAr
                          ? 'SALGES المستودع — رصيف الشحن والتفريغ السريع'
                          : 'SALGES Magasin — Quai de Chargement & Déchargement Rapide'
                        : activeSmartRole === 'comptable'
                        ? isAr
                          ? 'SALGES المالية — شباك الإغلاق الموحد (60 ث) ورادار الشيكات'
                          : 'SALGES Finance — Guichet de Clôture Unifié (60s) & Radar Chèques'
                        : activeSmartRole === 'superviseur'
                        ? isAr
                          ? 'SALGES المشرف — القيادة الميدانية المباشرة والأهداف'
                          : 'SALGES Superviseur — Pilotage Terrain en Direct & Objectifs'
                        : isAr
                        ? 'SALGES الإدارة — مركز التحكم والحكامة'
                        : 'SALGES Admin — Centre de Contrôle & Gouvernance'}
                    </h1>
                  </div>
                </Link>

                {/* Dynamic Role Pills (Filtered by Assigned Roles in Utilisateur) + DB Sync */}
                <div className="flex flex-wrap items-center gap-1.5 xl:justify-end min-w-0">
                  {visibleTopRoles.map((roleDef) => {
                    const Icon =
                      roleDef.workspaceCockpit === 'magasinier'
                        ? Warehouse
                        : roleDef.workspaceCockpit === 'comptable'
                        ? Calculator
                        : roleDef.workspaceCockpit === 'superviseur'
                        ? Radar
                        : ShieldCheck
                    const isActive = activeRoleDef?.id === roleDef.id
                    return (
                      <button
                        key={roleDef.id}
                        type="button"
                        onClick={() => handleSelectSalgesRole(roleDef)}
                        className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
                          isActive
                            ? 'bg-[#0284c7] text-white shadow-sm ring-2 ring-sky-300/50'
                            : 'bg-white/10 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <div className={`${isAr ? 'text-right' : 'text-left'} leading-tight`}>
                          <div>{isAr ? roleDef.nameAr || roleDef.name : roleDef.name}</div>
                          <div className="text-[10px] font-normal opacity-80 max-w-[140px] truncate">
                            {isAr ? roleDef.subtitleAr || roleDef.subtitle : roleDef.subtitle}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                  <div
                    className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 shadow-sm shrink-0"
                    title={
                      isAr
                        ? 'مزامنة حصرية عبر قاعدة البيانات المشتركة Supabase'
                        : 'Synchronisation exclusive via la base de données partagée Supabase'
                    }
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
                    <div className={`${isAr ? 'text-right' : 'text-left'} leading-tight`}>
                      <div>{isAr ? 'مزامنة القاعدة (Mobile)' : 'DB Sync (Mobile)'}</div>
                      <div className="text-[10px] font-normal opacity-90">
                        {isAr ? 'متصل عبر قاعدة البيانات' : 'Connecté via Base de Données'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {/* ================= UPPER WORKSPACE ROW (SIDEBARS + MAIN PANE) ================= */}
        <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-row flex-1 min-h-0 min-w-0 overflow-hidden relative">

        {/* ================= TIER 1: SALGES PRIMARY ICON RAIL ================= */}
        <aside className={`w-14 xl:w-16 shrink-0 bg-[#f8fafc] ${isAr ? 'border-l' : 'border-r'} border-slate-200 flex flex-col justify-between items-center py-2.5 z-30 shadow-2xs`}>
          {/* Top: SALGES Brand Monogram + Section Icons */}
          <div className="flex flex-col items-center gap-1 w-full px-1 overflow-y-auto no-scrollbar">
            <Link
              href="/admin"
              title={isAr ? 'SALGES DESKTOP — الرئيسية ولوحات الأدوار' : 'SALGES DESKTOP — Accueil & Cockpits'}
              className="mb-1.5 flex items-center justify-center shrink-0 hover:scale-105 transition"
            >
              <SalgesDesktopIcon className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 drop-shadow-2xs" />
            </Link>

            {localizedSections.map((sec) => {
              const Icon = sec.icon
              const isActive = activeSectionId === sec.id
              return (
                <button
                  key={sec.id}
                  onClick={() => {
                    setActiveSectionId(sec.id)
                    setSecondaryCollapsed(false)
                  }}
                  title={sec.label}
                  className={`relative flex flex-col items-center justify-center w-full py-1.5 px-0.5 rounded-lg text-[10px] font-semibold transition group cursor-pointer ${
                    isActive
                      ? 'bg-[#e0f2fe] text-[#0284c7] font-bold shadow-2xs'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <span className={`absolute ${isAr ? 'right-0 rounded-l' : 'left-0 rounded-r'} top-1.5 bottom-1.5 w-1 bg-[#0284c7]`} />
                  )}
                  <Icon className={`h-4 w-4 xl:h-4.5 xl:w-4.5 shrink-0 mb-0.5 transition-transform group-hover:scale-110 ${isActive ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600'}`} />
                  <span className="truncate max-w-[50px]">
                    {sec.label}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Bottom: Collapse toggle & SALGES User badge */}
          <div className="flex flex-col items-center gap-2 pt-2 border-t border-slate-200 w-full px-1">
            <button
              type="button"
              onClick={() => setSecondaryCollapsed(!secondaryCollapsed)}
              title={secondaryCollapsed ? (isAr ? 'توسيع القائمة' : 'Déplier le volet') : (isAr ? 'طي القائمة' : 'Replier le volet')}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              {secondaryCollapsed ? (isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : (isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />)}
            </button>
          </div>
        </aside>

        {/* ================= TIER 2: SECONDARY COLLAPSIBLE SIDEBAR ================= */}
        {!secondaryCollapsed && (
          <aside className={`w-56 2xl:w-60 shrink-0 bg-white ${isAr ? 'border-l' : 'border-r'} border-slate-200 flex flex-col z-20 shadow-xs max-lg:absolute max-lg:top-0 max-lg:bottom-0 ${isAr ? 'max-lg:right-14' : 'max-lg:left-14'} max-lg:shadow-2xl`}>
            <div className="p-2.5 border-b border-slate-100">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 truncate">
                  {currentSection?.label || ''}
                </h2>
                <span className="text-[9px] font-bold text-sky-700 bg-sky-50 px-1 py-0.2 rounded border border-sky-200">
                  SALGES
                </span>
              </div>

              <div className="relative">
                <Search className={`absolute ${isAr ? 'right-2.5' : 'left-2.5'} top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400`} />
                <input
                  type="text"
                  placeholder={isAr ? 'بحث في القائمة...' : 'Filtrer les écrans...'}
                  value={searchScreenText}
                  onChange={(e) => setSearchScreenText(e.target.value)}
                  className={`w-full rounded-md border border-slate-200 bg-[#f8fafc] ${isAr ? 'pr-7 pl-2' : 'pl-7 pr-2'} py-1 text-xs text-slate-800 placeholder-slate-400 focus:border-[#0284c7] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0284c7]`}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto win-scrollbar px-1.5 py-1.5 space-y-0.5">
              {filteredItems.map((item) => (
                <SubMenuItemRow
                  key={item.id}
                  item={item}
                  pathname={pathname}
                  currentQuery={currentQuery}
                  expandedIds={expandedIds}
                  onToggle={toggleExpand}
                  onAction={handleAction}
                  isAr={isAr}
                  forceExpand={Boolean(searchScreenText.trim())}
                  onNavigate={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setSecondaryCollapsed(true)
                    }
                  }}
                />
              ))}
            </div>
          </aside>
        )}

        {/* ================= MAIN CONTENT PANE ================= */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#f1f5f9]">
          {/* ================= SALGES DESKTOP TOP SMART BAR ================= */}
          {!focusMode && (
          <header className="shrink-0 bg-white border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 z-20 shadow-2xs">
            {/* Left: Sidebar toggle + SALGES DESKTOP Badge + Mode Switcher + Role Workspace Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSecondaryCollapsed(!secondaryCollapsed)}
                title={isAr ? 'إظهار / إخفاء القائمة الجانبية' : 'Afficher / Masquer le menu'}
                className="flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
              <Link
                href="/admin"
                className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-900 text-white text-[11px] font-black tracking-wide"
              >
                <SalgesDesktopIcon className="h-4 w-4 shrink-0" />
                <span className="text-emerald-400">SALGES</span>
                <span className="font-semibold text-slate-300 hidden 2xl:inline">
                  {isAr
                    ? 'DESKTOP — نظام التدبير والتوزيع'
                    : 'DESKTOP — Système de Gestion & Distribution'}
                </span>
              </Link>
            </div>

            {/* Right: SALGES Command Bar (Ctrl+K) + Telegram + Merged UTILISATEUR & Controls (far right) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#f8fafc] hover:bg-white hover:border-[#0284c7] px-2.5 py-1 text-xs text-slate-600 shadow-2xs transition cursor-pointer"
              >
                <Search className="h-3.5 w-3.5 text-[#0284c7]" />
                <span className="hidden lg:inline text-[11px] text-slate-500">
                  {isAr ? 'بحث SALGES...' : 'Recherche SALGES...'}
                </span>
                <kbd className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-700">
                  <Command className="h-2.5 w-2.5" /> Ctrl+K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => router.push('/admin/settings?view=telegram')}
                title={
                  isAr
                    ? 'SALGES — مركز التنبيهات الذكية تيليغرام'
                    : "SALGES — Centre d'Alertes Intelligentes Telegram"
                }
                className="relative flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[11px] font-bold text-rose-700 transition cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-rose-600" />
                <span className="hidden md:inline">Telegram</span>
                <span className="rounded-full bg-rose-600 text-white text-[10px] px-1.5 py-0.2 font-mono">
                  {telegramAlertCount}
                </span>
              </button>

              {/* Merged UTILISATEUR + controls card at far right */}
              <div className="flex flex-col items-stretch gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-1 shadow-sm [&>button]:w-full [&>button]:justify-start [&>span]:text-center">
                {/* UTILISATEUR card */}
                {userCardOpen && (
                  <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-white border border-amber-100 shadow-xs relative">
                    <div
                      className="flex items-center gap-2 px-1.5 py-0.5 rounded-lg bg-slate-950/60 border border-amber-400/45"
                      title={isAr ? `المستخدم المتصل: ${activeUsername}` : `Utilisateur connecté : ${activeUsername}`}
                    >
                      <UserCheck className="h-3 w-3 text-amber-300 shrink-0" />
                      <div className="leading-tight">
                        <div className="text-[8px] uppercase tracking-wider font-bold text-amber-200/85">
                          {isAr ? 'المستخدم' : 'Utilisateur'}
                        </div>
                        <div className="text-[10px] font-black text-amber-300 max-w-[120px] truncate">
                          {activeUsername}
                        </div>
                        {activeUserCode && (
                          <div className="text-[8px] uppercase tracking-wider font-bold text-amber-200/85 mt-0.5">
                            {isAr ? 'رقم المستخدم' : 'Numéro utilisateur'}
                          </div>
                        )}
                        {activeUserCode && (
                          <div className="text-[10px] font-mono font-bold text-amber-300 max-w-[120px] truncate">
                            {activeUserCode}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUserCardOpen(false)}
                      title={isAr ? 'إغلاق البطاقة' : 'Fermer la carte'}
                      className="absolute top-1 right-1 p-0.5 rounded hover:bg-amber-50 text-amber-500 hover:text-amber-700 transition cursor-pointer"
                    >
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  </div>
                )}

                {/* CLASSIQUE button */}
                <button
                  type="button"
                  onClick={handleToggleWorkspaceMode}
                  title={isAr ? 'التبديل إلى النمط المكتبي الكلاسيكي' : 'Basculer vers le Mode Desktop Classique'}
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 transition cursor-pointer"
                >
                  <Monitor className="h-2.5 w-2.5" />
                  <span className="hidden sm:inline">{isAr ? 'كلاسيكي' : 'Classique'}</span>
                </button>

                {/* CONFORT COMPACT (density) button */}
                {handleToggleDensity && (
                  <button
                    type="button"
                    onClick={handleToggleDensity}
                    title={
                      density === 'compact'
                        ? isAr
                          ? 'الانتقال للعرض المريح'
                          : 'Passer en affichage Confort'
                        : isAr
                        ? 'الانتقال للعرض المضغوط للشاشات الكثيفة'
                        : 'Passer en affichage Compact (écrans denses)'
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                      density === 'compact'
                        ? 'bg-sky-500/25 border-sky-400/50 text-sky-100 hover:bg-sky-500/35'
                        : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    <SlidersHorizontal className="h-2.5 w-2.5" />
                    <span className="hidden sm:inline">
                      {density === 'compact'
                        ? isAr
                          ? 'مضغوط'
                          : 'Compact'
                        : isAr
                        ? 'مريح'
                        : 'Confort'}
                    </span>
                  </button>
                )}

                {/* PLEIN ESPACE button */}
                {handleToggleFocusMode && (
                  <button
                    type="button"
                    onClick={handleToggleFocusMode}
                    title={isAr ? 'وضع ملء المساحة (Alt+F)' : 'Mode Plein Espace (Alt+F)'}
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                      focusMode
                        ? 'bg-amber-500 hover:bg-amber-600 border-amber-300 text-slate-950 shadow-xs'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-amber-200'
                    }`}
                  >
                    {focusMode ? <Minimize2 className="h-2.5 w-2.5" /> : <Maximize2 className="h-2.5 w-2.5" />}
                    <span className="hidden sm:inline">
                      {focusMode
                        ? isAr
                          ? 'إنهاء التركيز'
                          : 'Quitter focus'
                        : isAr
                        ? 'ملء المساحة'
                        : 'Plein espace'}
                    </span>
                  </button>
                )}

                {/* Version card (SALGES V3.x) */}
                <span
                  className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300"
                  title={`Build #${APP_BUILD_NUMBER} • ${APP_VERSION_UPDATED_AT}`}
                >
                  v{APP_VERSION}
                </span>

                {/* Close button */}
                <button
                  type="button"
                  onClick={handleCloseProgram}
                  title={isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-rose-300 text-[9px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                >
                  <Power className="h-2.5 w-2.5 shrink-0" />
                  <span className="hidden sm:inline">{isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}</span>
                  <span className="sm:hidden">{isAr ? 'إغلاق' : 'Fermer'}</span>
                </button>

                {/* Language toggle (AR | FR) */}
                <div
                  className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[9px] font-bold shadow-2xs [&>button]:flex-1"
                  title={isAr ? 'التبديل بين العربية والفرنسية' : 'Basculer entre Français et Arabe'}
                >
                  <button
                    type="button"
                    data-no-translate="true"
                    onClick={() => setLanguage('ar')}
                    className={`px-1.5 py-0.5 rounded-md transition cursor-pointer ${
                      isAr
                        ? 'bg-[#0284c7] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    AR · العربية
                  </button>
                  <button
                    type="button"
                    data-no-translate="true"
                    onClick={() => setLanguage('fr')}
                    className={`px-1.5 py-0.5 rounded-md transition cursor-pointer ${
                      !isAr
                        ? 'bg-[#0284c7] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    FR · Français
                  </button>
                </div>
              </div>
            </div>
          </header>
          )}

          {/* Scrollable Center Pane */}
          <main ref={mainRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-[#f1f5f9] flex flex-col relative">
            {/* Show Top Greeting + 6 Accès Rapide ONLY on Classic Home (/admin in classic mode) */}
            {showClassicHomeBanner && (
              <>
                <div className="px-4 lg:px-6 pt-3 pb-1.5 z-10 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div>
                    <h1 className="text-lg lg:text-xl font-bold tracking-tight text-slate-900">
                      {isAr ? 'SALGES DESKTOP — مرحباً، المشرف العام' : 'SALGES DESKTOP — Bonjour, ADMIN'}
                    </h1>
                    <p className="text-[11px] font-medium text-slate-500">
                      {currentAgency} · admin@salges.ma · {formattedToday}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/comptabilite/cloture')} onClick={() => router.push('/admin/comptabilite/cloture')}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>{isAr ? 'شباك إغلاق البائع (60 ثانية)' : 'Guichet Clôture Vendeur (60s)'}</span>
                    </button>
                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/sales?mode=consultations')} onClick={() => router.push('/admin/sales?mode=consultations')}
                      className="flex items-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white px-3 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      <span>{isAr ? 'تدفق قاعدة بيانات البائعين' : 'Flux Base de Données Vendeurs'}</span>
                    </button>
                  </div>
                </div>

                <div className="px-4 lg:px-6 py-2 z-10 shrink-0">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    {isAr ? 'وصول سريع SALGES' : 'ACCÈS RAPIDE SALGES'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/products')} onClick={() => router.push('/admin/products')}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
                        <Boxes className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'المواد — التجارة والتسعير' : 'Articles (Commerce)'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{isAr ? 'التسعيرات والعروض' : 'Tarifs & Promotions'}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/achats?mode=consultations')} onClick={() => router.push('/admin/achats?mode=consultations')}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
                        <ShoppingBag className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'وصولات الاستلام' : 'Bons de Réception'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المشتريات > وصولات الاستلام' : 'Achats > Bons de Réception'}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/sales?mode=designation')} onClick={() => router.push('/admin/sales?mode=designation')}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
                        <ShoppingCart className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'بيع حسب التسمية' : 'Vente par désignation'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المبيعات > وصولات التسليم' : 'Ventes > Bons de Livraison'}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/sales?mode=consultations')} onClick={() => router.push('/admin/sales?mode=consultations')}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
                        <Truck className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'استشارة الوصولات' : 'Consultation des BL'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المبيعات > وصولات التسليم' : 'Ventes > Bons de Livraison'}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/transfers?mode=preparations')} onClick={() => router.push('/admin/transfers?mode=preparations')}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
                        <Warehouse className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'تحضير الشحن' : 'Prépa. Chargement'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{isAr ? 'SALGES المستودع' : 'SALGES Magasin'}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => router.prefetch('/admin/comptabilite/cloture')} onClick={() => router.push('/admin/comptabilite/cloture')}
                      className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 shadow-2xs transition hover:border-emerald-300 hover:shadow-xs text-left group cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 group-hover:scale-105 transition">
                        <Wallet className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-emerald-950 truncate">{isAr ? 'إغلاق البائع 60 ث' : 'Clôture Vendeur 60s'}</p>
                        <p className="text-[10px] text-emerald-700 truncate">{isAr ? 'SALGES المالية' : 'SALGES Finance'}</p>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Clean SALGES Brand Emblem in Background */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.03] z-0">
              <div className="flex flex-col items-center">
                <div className="flex h-36 w-36 items-center justify-center rounded-3xl border-8 border-[#0284c7] text-7xl font-black text-[#0284c7]">
                  S
                </div>
                <span className="text-6xl font-black tracking-widest text-slate-900 mt-3">
                  SALGES
                </span>
              </div>
            </div>

            {/* Render children inside Unified SALGES Screen Template (Classic & Moderne) */}
            <div
              className={`flex-1 flex flex-col min-h-0 min-w-0 z-10 print:p-0 print:overflow-visible ${
                showClassicHomeBanner ? 'px-4 lg:px-6 pb-3' : workspaceMode === 'classic' ? 'p-1.5' : 'p-2 sm:p-2.5'
              }`}
            >
              <SalgesScreenTemplate
                pathname={pathname}
                searchQuery={currentQuery}
                isAr={isAr}
                workspaceMode={workspaceMode}
                density={density}
                focusMode={focusMode}
                activeUsername={activeUsername}
                currentAgency={currentAgency}
                currentTime={currentTime}
                secondaryCollapsed={secondaryCollapsed}
                scrollContainerRef={mainRef}
                screenPermissions={currentScreenCrud}
                activeRoleLabel={activeRoleDisplayLabel}
                onToggleSidebar={() => setSecondaryCollapsed(!secondaryCollapsed)}
                onMaximizePane={() => setSecondaryCollapsed(true)}
                onCloseToHome={() => router.push('/admin')}
                onToggleWorkspaceMode={handleToggleWorkspaceMode}
                onToggleDensity={handleToggleDensity}
                onToggleFocusMode={handleToggleFocusMode}
              >
                {children}
              </SalgesScreenTemplate>
            </div>
          </main>
        </div>
      </div>

      {/* ================= GLOBAL SALGES COMMAND PALETTE (CTRL+K) ================= */}
      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onSelectAgency={(ag) => {
          setCurrentAgency(ag)
          toast.success(isAr ? `وكالة SALGES النشطة : ${ag}` : `Agence SALGES active : ${ag}`)
        }}
      />

      {/* ================= CHANGER AGENCE DIALOG MODAL ================= */}
      {changeAgencyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-2xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-lg border border-slate-300 bg-[#edf3f8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="bg-[#f0f4f8] border-b border-slate-300 px-3.5 py-2 flex items-center justify-between select-none">
              <span className="text-xs font-bold text-slate-800">
                {isAr ? 'SALGES — تغيير الوكالة' : 'SALGES — Changer d’Agence'}
              </span>
              <button
                type="button"
                onClick={() => setChangeAgencyModalOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Fermer'}
                className="w-5 h-5 rounded border border-slate-300 text-slate-500 hover:bg-rose-500 hover:border-rose-500 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <label
                  htmlFor="salges-change-agency-select"
                  className="text-xs font-semibold text-slate-800 min-w-[60px]"
                >
                  {isAr ? 'الوكالة :' : 'Agence :'}
                </label>
                <select
                  id="salges-change-agency-select"
                  aria-label={isAr ? 'الوكالة' : 'Agence'}
                  value={tempAgencySelect}
                  onChange={(e) => setTempAgencySelect(e.target.value)}
                  className="flex-1 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
                >
                  {availableAgenciesList.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setChangeAgencyModalOpen(false)}
                  className="px-4 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmChangeAgency}
                  className="px-6 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-md text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  {isAr ? 'تأكيد' : 'Valider'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= SALGES DESKTOP BOTTOM STATUS BAR ================= */}
      <footer className="h-6 shrink-0 bg-white border-t border-slate-200 px-3 flex items-center justify-between text-[11px] text-slate-500 z-30 font-medium">
        <div className="flex items-center gap-2 truncate">
          <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
          <span className="font-bold text-sky-700 truncate">
            {isAr ? 'SALGES DESKTOP — نظام التدبير والتوزيع' : 'SALGES DESKTOP — Système de Gestion & Distribution'}
          </span>
          <span className="hidden sm:inline">&nbsp;·&nbsp;</span>
          <span className="hidden sm:inline">{currentAgency}</span>
          <span className="hidden md:inline">&nbsp;·&nbsp;</span>
          <span
            className="hidden md:inline font-mono text-slate-600"
            title={`Updated ${APP_VERSION_UPDATED_AT}`}
          >
            v{APP_VERSION} (#{APP_BUILD_NUMBER})
          </span>
          <span className="hidden lg:inline">&nbsp;·&nbsp;</span>
          <span className="font-bold text-slate-700 hidden lg:inline">admin@salges.ma</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-slate-400 text-[10px] hidden sm:inline">
            SALGES-CLOUD-SYNC
          </span>
          <span className="font-mono text-slate-700 font-bold">
            {currentTime || '--:--'}
          </span>
        </div>
      </footer>
    </div>
  )
}

