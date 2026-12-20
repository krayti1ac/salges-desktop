'use client'

import {
  getUserAuthorizedAgenciesMap,
  getUserAuthorizedAgenciesList,
  saveUserAuthorizedAgencies,
  getUserIdentifierVariants,
  ALL_SALGES_AGENCIES,
  getAllSystemAgencies,
  getAllSystemUsers,
  type SystemUser,
} from '@/lib/user-agencies'
import { getUsersForAdmin } from '@/lib/actions/admin'
import { NoSavePasswordInput } from '@/components/common/NoSavePasswordInput'
import {
  MenuItemNode,
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  mergeMenuTreeWithMaster,
  toggleLevel1,
  toggleLevel2,
  toggleLevel3,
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
  summarizeRolePermissions,
  inferRoleIdFromLegacyPosType,
  ROLE_COLOR_STYLES,
  type SalgesRoleDefinition,
} from '@/lib/salges-roles-engine'

import React, { useState, useMemo, Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Search,
  Save,
  RefreshCw,
  UserPlus,
  Shield,
  Users,
  Link2,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Smartphone,
  Monitor,
  Lock,
  X,
  KeyRound,
} from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLiveAgencies, useLiveArticles, useLiveClientTypes, mergeStringOptions } from '@/lib/use-live-master-data'
import { useLanguage } from '@/lib/context/LanguageContext'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'


interface PermissionOptionItem {
  key: string
  label: string
  desc: string
  hasSearch?: boolean
  searchLabel?: string
  modalTarget?: 'usersQuotas' | 'quotaCmds' | 'caisses' | 'banques' | 'clientTypes'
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
    title: 'Opérations de Vente & Documents',
    items: [
      {
        key: 'venteDirect',
        label: 'Vente Directe',
        desc: 'Facturer et encaisser directement sur le terrain',
      },
      {
        key: 'prevente',
        label: 'Prévente (Prise de commandes)',
        desc: 'Enregistrer des commandes avant chargement',
      },
      {
        key: 'livraisonCmds',
        label: 'Livraison des Commandes',
        desc: 'Valider et livrer les commandes préparées',
      },
      {
        key: 'avoir',
        label: 'Création d’Avoir / Retour',
        desc: 'Autoriser les retours marchandise et avoirs clients',
      },
      {
        key: 'modifierCmds',
        label: 'Modifier Commandes (CMDS)',
        desc: 'Éditer les lignes ou quantités d’une commande',
      },
    ],
  },
  {
    id: 'mob-payments',
    title: 'Paiements, Crédit & Remises',
    items: [
      {
        key: 'reglement',
        label: 'Encaissement / Règlement',
        desc: 'Encaisser les règlements clients sur mobile',
      },
      {
        key: 'credit',
        label: 'Vente à Crédit',
        desc: 'Autoriser les ventes non réglées immédiatement',
      },
      {
        key: 'modeReglement',
        label: 'Chèque & Effet de commerce',
        desc: 'Accepter les paiements par chèque ou effet',
      },
      {
        key: 'remiseClient',
        label: 'Remise Client',
        desc: 'Appliquer des remises commerciales au client',
      },
    ],
  },
  {
    id: 'mob-clients',
    title: 'Gestion Clients & Confidentialité',
    items: [
      {
        key: 'ajClient',
        label: 'Ajouter un Client',
        desc: 'Créer de nouveaux clients depuis l’application',
      },
      {
        key: 'modifierClient',
        label: 'Modifier Fiche Client',
        desc: 'Mettre à jour les infos d’un client existant',
      },
      {
        key: 'cacherCA',
        label: 'Masquer le Chiffre d’Affaires',
        desc: 'Cache le total CA affiché sur le terminal mobile',
        isRestriction: true,
        badge: 'Confidentialité',
      },
    ],
  },
  {
    id: 'mob-stock',
    title: 'Stock, Quotas, Frais & Annulation',
    items: [
      {
        key: 'affectationArticles',
        label: 'Affectation Articles (Mobile)',
        desc: 'Restreindre ou lister les articles visibles sur Mobile',
        hasSearch: true,
        searchLabel: 'Articles',
        modalTarget: 'usersQuotas',
      },
      {
        key: 'quotaCmds',
        label: 'Quota Commandes activé',
        desc: 'Limiter les quantités commandées par article',
        hasSearch: true,
        searchLabel: 'Quotas',
        modalTarget: 'quotaCmds',
      },
      {
        key: 'changesMobile',
        label: 'Changes / Produits avariés',
        desc: 'Saisir les échanges et retours d’avariés mobile',
      },
      {
        key: 'saisirCharges',
        label: 'Saisir les Charges de route',
        desc: 'Enregistrer carburant, frais et dépenses terrain',
      },
      {
        key: 'suppTicket',
        label: 'Supprimer un Ticket (BL)',
        desc: 'Annuler ou supprimer un ticket déjà validé',
        isRestriction: true,
        badge: 'Sensible',
      },
    ],
  },
]

const DESKTOP_PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'desk-roles',
    title: 'Rôles Système, POS & Entrepôt',
    items: [
      {
        key: 'userAdmin',
        label: 'Utilisateur Admin',
        desc: 'Accès administrateur complet au back-office',
      },
      {
        key: 'userPos',
        label: 'Utilisateur POS / Caisse',
        desc: 'Autoriser la connexion aux terminaux Point de Vente',
      },
      {
        key: 'validerPrepaChargement',
        label: 'Valider Préparations de Chargement',
        desc: 'Confirmer les bons de chargement (Magasinier)',
      },
    ],
  },
  {
    id: 'desk-finance',
    title: 'Trésorerie, Caisses & Banques',
    items: [
      {
        key: 'allCaisses',
        label: 'Autoriser toutes les Caisses',
        desc: 'Accès global ou sélection ciblée des caisses',
        hasSearch: true,
        searchLabel: 'Caisses',
        modalTarget: 'caisses',
      },
      {
        key: 'allBanques',
        label: 'Autoriser toutes les Banques',
        desc: 'Accès global ou sélection des comptes bancaires',
        hasSearch: true,
        searchLabel: 'Banques',
        modalTarget: 'banques',
      },
      {
        key: 'validationChequesCS',
        label: 'Validation Chèques / Effets (> CS)',
        desc: 'Valider les remises et encaissements chèques/effets',
      },
    ],
  },
  {
    id: 'desk-commercial',
    title: 'Commercial, Achats & Stock',
    items: [
      {
        key: 'modifierPvRemise',
        label: 'Modifier PV / Remise (Vente)',
        desc: 'Changer les prix de vente et remises en facturation',
      },
      {
        key: 'modifMasseQtPackCmd',
        label: 'Modification en masse QTPack CMD',
        desc: 'Ajuster rapidement les quantités pack des commandes',
      },
      {
        key: 'affectationTypeClient',
        label: 'Affectation Type Client',
        desc: 'Filtrer l’accès selon la catégorie de clientèle',
        hasSearch: true,
        searchLabel: 'Types',
        modalTarget: 'clientTypes',
      },
      {
        key: 'transfertAllAgencies',
        label: 'Transferts vers toutes les Agences',
        desc: 'Transférer du stock vers n’importe quel dépôt',
      },
      {
        key: 'consultationPA',
        label: 'Consultation Prix d’Achat (PA)',
        desc: 'Afficher les coûts d’achat et marges réelles',
      },
      {
        key: 'suggestionPA',
        label: 'Suggestion PA (Achats / Avoirs / CMDS)',
        desc: 'Proposer le dernier prix d’achat lors de la saisie',
      },
      {
        key: 'consultationEtatFournisseur',
        label: 'Consultation État Fournisseur',
        desc: 'Consulter les soldes et situations fournisseurs',
      },
    ],
  },
  {
    id: 'desk-locks',
    title: 'Restrictions & Verrouillages (Blocages)',
    subtitle: 'Cocher ces cases empêche l’utilisateur d’effectuer l’action',
    isRestrictionGroup: true,
    items: [
      {
        key: 'bloquerModifBLOld',
        label: "Bloquer modif BL (Date < aujourd'hui)",
        desc: 'Empêche de modifier les bons des journées passées',
        isRestriction: true,
        badge: 'Blocage',
      },
      {
        key: 'bloquerModifBLRegle',
        label: 'Bloquer modif des BL déjà réglés',
        desc: 'Verrouille toute modification après encaissement',
        isRestriction: true,
        badge: 'Blocage',
      },
      {
        key: 'bloquerRegBanque',
        label: 'Bloquer Règlement Banque (Virement...)',
        desc: 'Interdit la saisie des virements et dépôts banque',
        isRestriction: true,
        badge: 'Blocage',
      },
      {
        key: 'bloquerRegEffetCheque',
        label: 'Bloquer Règlement (Effet / Chèque)',
        desc: 'Restreint les règlements aux espèces uniquement',
        isRestriction: true,
        badge: 'Blocage',
      },
      {
        key: 'bloquerModifMvmsCaisse',
        label: 'Bloquer modif des Mouvements Caisse',
        desc: 'Empêche d’éditer ou supprimer les opérations caisse',
        isRestriction: true,
        badge: 'Blocage',
      },
    ],
  },
]

const ROLE_TEMPLATE_CARDS: {
  id: 'VENDEUR_GROS' | 'VENDEUR_DETAIL' | 'MAGASINIER' | 'COMPTABLE' | 'ADMIN'
  label: string
  subtitle: string
  activeBg: string
  idleBorder: string
}[] = [
  {
    id: 'VENDEUR_GROS',
    label: 'Vendeur Gros',
    subtitle: 'Crédit + Chèque + Remise',
    activeBg: 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-300',
    idleBorder: 'border-sky-200 bg-white text-sky-900 hover:border-sky-400 hover:bg-sky-50/70',
  },
  {
    id: 'VENDEUR_DETAIL',
    label: 'Vendeur Détail',
    subtitle: 'Espèces + Prix fixe',
    activeBg: 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300',
    idleBorder: 'border-amber-200 bg-white text-amber-900 hover:border-amber-400 hover:bg-amber-50/70',
  },
  {
    id: 'MAGASINIER',
    label: 'Magasinier',
    subtitle: 'Quai + Chargement + Stock',
    activeBg: 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-300',
    idleBorder: 'border-emerald-200 bg-white text-emerald-900 hover:border-emerald-400 hover:bg-emerald-50/70',
  },
  {
    id: 'COMPTABLE',
    label: 'Comptable',
    subtitle: 'Caisses + Banques + Chèques',
    activeBg: 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300',
    idleBorder: 'border-purple-200 bg-white text-purple-900 hover:border-purple-400 hover:bg-purple-50/70',
  },
  {
    id: 'ADMIN',
    label: 'Admin Général',
    subtitle: 'Accès total sans restriction',
    activeBg: 'bg-slate-800 text-white border-slate-900 ring-2 ring-slate-300',
    idleBorder: 'border-slate-300 bg-white text-slate-900 hover:border-slate-500 hover:bg-slate-50',
  },
]


const INITIAL_MENU_TREE: MenuItemNode[] = SALGES_MENU_PERMISSIONS_TREE

const AGENCIES: string[] = new Proxy([] as string[], {
  get(target, prop) {
    const live = getAllSystemAgencies()
    if (prop === 'length') return live.length
    if (prop === Symbol.iterator) return live[Symbol.iterator].bind(live)
    if (typeof prop === 'string' && !isNaN(Number(prop))) return live[Number(prop)]
    const val = (live as any)[prop]
    return typeof val === 'function' ? val.bind(live) : val
  },
})

const ALL_USERS = getAllSystemUsers()

const USERS_STORAGE_KEY = 'salges_users_list'

function getSavedUsersList(): SystemUser[] {
  return getAllSystemUsers()
}

interface CaisseAuthItem {
  id: string
  nom: string
  acces: boolean
  receptionSeulement: boolean
  envoiSeulement: boolean
}


interface BanqueAuthItem {
  id: string
  nom: string
  acces: boolean
}


interface ClientTypeAuthItem {
  id: string
  nom: string
  acces: boolean
}



interface QuotaCommandeItem {
  id: string
  nom: string
  famille: string
  quota: string | number
  consomme: number
  reste: string | number
  erreur: string
}

interface QuotaArticleItem {
  id: string
  nom: string
  famille: string
  erreur: string
}

const DEFAULT_QUOTA_ARTICLES: QuotaArticleItem[] = [
  { id: '1', nom: '1010  LP SALIM ELO 47CL', famille: 'LAIT', erreur: "" },
  { id: '2', nom: '1011 LAIT DEMI-ECREME 200ML', famille: 'LAIT', erreur: "" },
  { id: '3', nom: '1022 CENTRALE JIBI *24', famille: 'YAOURT', erreur: "" },
  { id: '4', nom: '1022 CENTRALE JIBI CHOCO *24', famille: 'YAOURT', erreur: "" },
  { id: '5', nom: '1023 CENTRALE JIBI FRAISE *24', famille: 'YAOURT', erreur: "" },
  { id: '6', nom: '1024 MOUFID JIBI PECHE ABRICOT', famille: 'YAOURT', erreur: "" },
  { id: '7', nom: '1030 LAIT DE CROISSANCE  500ML', famille: 'LAIT', erreur: "" },
  { id: '8', nom: '1040  SALIM 1L  ENTIER', famille: 'LAIT', erreur: "" },
  { id: '9', nom: '1041 UHT ENTIER SALIM 1L SQUAR', famille: 'LAIT', erreur: "" },
  { id: '10', nom: '1050 SALIM  1/2L ENTIER', famille: 'LAIT', erreur: "" },
  { id: '11', nom: '1051 SALIM UHT ECREME 1L', famille: 'LAIT', erreur: "" },
  { id: '12', nom: '1052 SALIM UHT DEMI ECREME 1L', famille: 'LAIT', erreur: "" },
  { id: '13', nom: '1060 GERVAIS LAIT UHT ENTIER 1l', famille: 'LAIT', erreur: "" },
  { id: '14', nom: '1061 GERVAIS LAIT UHT DEMI-ECREME 1L', famille: 'LAIT', erreur: "" },
  { id: '15', nom: '1070 DANONE MAX 250G', famille: 'YAOURT', erreur: "" },
  { id: '16', nom: '1071 DANONE MAX 250G VANILLE', famille: 'YAOURT', erreur: "" },
  { id: '17', nom: '1072 DANONE MAX 440G', famille: 'YAOURT', erreur: "" },
  { id: '18', nom: '1080 DANONE A BOIRE   170 G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '19', nom: '1081 DANONE A BOIRE  170 G  FRAISE', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '20', nom: '1082 DANONE A BOIRE  170G PECHE ABRI', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '21', nom: "1090 P'TIT DANUP 130G", famille: 'YAOURT', erreur: "" },
  { id: '22', nom: "1091 PETIT DAN'UP 130G VANILLE", famille: 'YAOURT', erreur: "" },
  { id: '23', nom: '1092 DANUP BUBBLES', famille: 'YAOURT', erreur: "" },
  { id: '24', nom: '1100 ACTIMEL PROTECT   100G', famille: 'YAOURT', erreur: "" },
  { id: '25', nom: '1101 ACTIMEL PROTECT  100G GING-CITR', famille: 'YAOURT', erreur: "" },
  { id: '26', nom: '1111 DANAO  240ML', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '27', nom: '1112 DANAO 240ML  ORANGE ANANAS', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '28', nom: '1113 DANAO 240ML FRAISE ORANGE', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '29', nom: '1120 DANAO 150ML', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '30', nom: '1121 DANONE ASSIRI SACHE 700G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '31', nom: '1125  DANAO 440G  TROPICAL', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '32', nom: '1133 DANONE SACHET 200G FRAISE', famille: 'YAOURT', erreur: "" },
  { id: '33', nom: '1134 DANONE SACHET 200G', famille: 'YAOURT', erreur: "" },
  { id: '34', nom: '1141 ASSIRI 440G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '35', nom: '1142 ASSIRI AVOCAT 440G AMANDE', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '36', nom: '1143 DAN,ASSIRI 440G  PANACHE', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '37', nom: '1150 SALIM RAIB A BOIRE 440G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '38', nom: '1151 DANONE RAIBI A BOIRE BANAN 440G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '39', nom: '1152 SALIM RAIBI A BOIRE VANILLE 440G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '40', nom: '1153 SALIM RAIBI A BOIRE BANANE 440G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '41', nom: '1160 JAMILA GRENADINE 165G', famille: 'YAOURT', erreur: "" },
  { id: '42', nom: '1161 JAMILA ELOPAK 440G', famille: 'YAOURT', erreur: "" },
  { id: '43', nom: '1170 JAMILA CUP 220G', famille: 'YAOURT', erreur: "" },
  { id: '44', nom: '1180 JAMILA MINI 75G', famille: 'YAOURT', erreur: "" },
  { id: '45', nom: '1191 ASSIL 110G', famille: 'YAOURT', erreur: "" },
  { id: '46', nom: '1192 DANONE ASSIL COCO 110G', famille: 'YAOURT', erreur: "" },
  { id: '47', nom: '1193 DANONE ASSIL VANILLE 110G', famille: 'YAOURT', erreur: "" },
  { id: '48', nom: '1194 DANONE CEREALES 110G', famille: 'YAOURT', erreur: "" },
  { id: '49', nom: '1195  NATURE 110G', famille: 'YAOURT', erreur: "" },
  { id: '50', nom: '1195.1 VELOUTE 110g', famille: 'YAOURT', erreur: "" },
  { id: '51', nom: '1196 DANONE ASSIL NAT,S 105G', famille: 'YAOURT', erreur: "" },
  { id: '52', nom: '1197 DANONE VELOUTE FRAM MYRTI 110G', famille: 'YAOURT', erreur: "" },
  { id: '53', nom: '1200 DANONE 00% ANANAS-COCO 105G', famille: 'YAOURT', erreur: "" },
  { id: '54', nom: '1200 DANONE 00% NATURE 105G', famille: 'YAOURT', erreur: "" },
  { id: '55', nom: '1200 DANONE 000% CERISE 105G', famille: 'YAOURT', erreur: "" },
  { id: '56', nom: '1201 DANONE 000% POMME-KIWI', famille: 'YAOURT', erreur: "" },
  { id: '57', nom: '1210 DAN XTRA CRE DAT FRAM CRL 110G', famille: 'YAOURT', erreur: "" },
  { id: '58', nom: '1210 DANONE XTRA CREM NATU SUC 110G', famille: 'YAOURT', erreur: "" },
  { id: '59', nom: '1220 MOUFID PECHE ABRICOT 50G', famille: 'YAOURT', erreur: "" },
  { id: '60', nom: '1220 MOUFID VIT,FRAISE 50G', famille: 'YAOURT', erreur: "" },
  { id: '61', nom: '1220 MOUFID VIT,VANILLE  50g', famille: 'YAOURT', erreur: "" },
  { id: '62', nom: '1230 ACTIVIA  110G', famille: 'YAOURT', erreur: "" },
  { id: '63', nom: '1240 ACTIVIA SELECTI GRENADE FRAMBO', famille: 'YAOURT', erreur: "" },
  { id: '64', nom: '1240 ACTIVIA SELECTION', famille: 'YAOURT', erreur: "" },
  { id: '65', nom: '1250 ACTIVIA A BOIRE 240G ANA FRAIS', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '66', nom: '1250 ACTIVIA COCO 110G', famille: 'YAOURT', erreur: "" },
  { id: '67', nom: '1251 ACTIVIA A BOIRE 240G', famille: 'YAOURT BOISSON', erreur: "" },
  { id: '68', nom: '1252  FAWAKIH BLADI', famille: 'YAOURT', erreur: "" },
  { id: '69', nom: '1260 DAN VELOUTE FRUITS EXOTIQ 110 G', famille: 'YAOURT', erreur: "" },
  { id: '70', nom: '1260 DANONE VELOUTE  PISTACHE  110g', famille: 'YAOURT', erreur: "" },
  { id: '71', nom: '1260 DANONE VELOUTE  VANILLE    110g', famille: 'YAOURT', erreur: "" },
  { id: '72', nom: '1270 BEURRE  CL 2,5 Kg', famille: 'BEURRE', erreur: "" },
  { id: '73', nom: '1280 BEURRE  CL  1 Kg', famille: 'BEURRE', erreur: "" },
  { id: '74', nom: '1290 DANETTE CREME CHOC 80 G', famille: 'DESSERT', erreur: "" },
  { id: '75', nom: '1300 DANETTE FLAN CARA 80G', famille: 'DESSERT', erreur: "" },
  { id: '76', nom: '1310 DANETTE CREME DESS CARA', famille: 'DESSERT', erreur: "" },
  { id: '77', nom: '1311 DANETTE FLAN MHALABYA 80G', famille: 'DESSERT', erreur: "" },
  { id: '78', nom: '1312 DANETTE STYLE CHOCO DUBAI', famille: 'DESSERT', erreur: "" },
  { id: '79', nom: '1312.1 DANETTE TIRAMISU 80G', famille: 'DESSERT', erreur: "" },
  { id: '80', nom: '1313 DANETTE PANACOTTA', famille: 'DESSERT', erreur: "" },
  { id: '81', nom: '1319 CREME DESSERT FRAISE', famille: 'YAOURT', erreur: "" },
  { id: '82', nom: '1326 MINI DANETTE CHOCOLAT 50G', famille: 'DESSERT', erreur: "" },
  { id: '83', nom: '1327 MINI DANETTE CARAMEL 50G', famille: 'DESSERT', erreur: "" },
  { id: '84', nom: '1330 DANINO N,S 40G', famille: 'ENFANTS', erreur: "" },
  { id: '85', nom: '1340 DANINO FRAISE 40G', famille: 'ENFANTS', erreur: "" },
  { id: '86', nom: '1350 DANINO  FRAISE 80 G', famille: 'ENFANTS', erreur: "" },
  { id: '87', nom: '1360 DANINO A BOIRE FRAISE 130G', famille: 'ENFANTS', erreur: "" },
  { id: '88', nom: '1370 SALIM LBEN ELO', famille: 'YAOURT', erreur: "" },
  { id: '89', nom: '1380 SALIM LBEN SACHET 440G', famille: 'YAOURT', erreur: "" },
  { id: '90', nom: '1390 GERVAIS FROMAGE 80 GR', famille: 'FROMAGE', erreur: "" },
  { id: '91', nom: '1400 CDL  96P', famille: 'FROMAGE', erreur: "" },
  { id: '92', nom: '1401   CREMIO 96P', famille: 'FROMAGE', erreur: "" },
  { id: '93', nom: '1402 CREMIO CARRE 40P', famille: 'YAOURT', erreur: "" },
  { id: '94', nom: '1420 JEBLI 190G', famille: 'FROMAGE', erreur: "" },
  { id: '95', nom: '1421 JEBLI 190G PROMO', famille: 'FROMAGE', erreur: "" },
  { id: '96', nom: '1422 JEBLI MINI ORIGINAL 120G', famille: 'LAIT', erreur: "" },
  { id: '97', nom: '1423 GERVAIS CARRE CREMLE 8P', famille: 'YAOURT', erreur: "" },
  { id: '98', nom: '1990 PALETTE EN BOIS', famille: 'EMBALLAGES', erreur: "" },
  { id: '99', nom: '1991CASIER A LAIT VIERGE', famille: 'LAIT', erreur: "" },
  { id: '100', nom: '1992 CASIER 24 VIERGE', famille: 'EMBALLAGES', erreur: "" },
  { id: '101', nom: '1993 CASSIER PLF D40 HAUT', famille: 'EMBALLAGES', erreur: "" },
]


const CLIENT_TYPE_DISPLAY_MAP: Record<string, { fr: string; ar: string }> = {
  'BOUCHERIE مجزرة': { fr: 'BOUCHERIE', ar: 'BOUCHERIE مجزرة' },
  BOUCHERIE: { fr: 'BOUCHERIE', ar: 'BOUCHERIE مجزرة' },
  'BOUTIQUE حانوت': { fr: 'BOUTIQUE', ar: 'BOUTIQUE حانوت' },
  BOUTIQUE: { fr: 'BOUTIQUE', ar: 'BOUTIQUE حانوت' },
  'CAFEE مقهى': { fr: 'CAFÉ', ar: 'CAFEE مقهى' },
  'CAFÉ': { fr: 'CAFÉ', ar: 'CAFEE مقهى' },
  'GROSSISTE بائع الجملة': { fr: 'GROSSISTE', ar: 'GROSSISTE بائع الجملة' },
  GROSSISTE: { fr: 'GROSSISTE', ar: 'GROSSISTE بائع الجملة' },
  'LAITIER محلبة': { fr: 'LAITIER', ar: 'LAITIER محلبة' },
  LAITIER: { fr: 'LAITIER', ar: 'LAITIER محلبة' },
  'PATESSERIE مخبزة': { fr: 'PÂTISSERIE', ar: 'PATESSERIE مخبزة' },
  'PÂTISSERIE': { fr: 'PÂTISSERIE', ar: 'PATESSERIE مخبزة' },
  'SAKA بائع الدخان': { fr: 'SAKA (Tabac)', ar: 'SAKA بائع الدخان' },
  'SAKA (Tabac)': { fr: 'SAKA (Tabac)', ar: 'SAKA بائع الدخان' },
  'STATION GAZOIL محطة وقود': { fr: 'STATION GASOIL', ar: 'STATION GAZOIL محطة وقود' },
  'STATION GASOIL': { fr: 'STATION GASOIL', ar: 'STATION GAZOIL محطة وقود' },
  'زبناء الشاحنة': { fr: 'Clients Camion', ar: 'زبناء الشاحنة' },
  'Clients Camion': { fr: 'Clients Camion', ar: 'زبناء الشاحنة' },
  'زبناء سليم فقط': { fr: 'Clients Salim uniquement', ar: 'زبناء سليم فقط' },
  'Clients Salim uniquement': { fr: 'Clients Salim uniquement', ar: 'زبناء سليم فقط' },
}

function formatUserClientTypeNom(nom: string, isAr: boolean): string {
  const entry = CLIENT_TYPE_DISPLAY_MAP[nom]
  if (!entry) return nom
  return isAr ? entry.ar : entry.fr
}

const DEFAULT_CLIENT_TYPES: ClientTypeAuthItem[] = [
  { id: '5', nom: 'BOUCHERIE', acces: false },
  { id: '2', nom: 'BOUTIQUE', acces: false },
  { id: '8', nom: 'CAFÉ', acces: false },
  { id: '1', nom: 'Diver', acces: false },
  { id: '10', nom: 'GROSSISTE', acces: false },
  { id: '4', nom: 'LAITIER', acces: false },
  { id: '12', nom: 'LIVRE SERVICE', acces: false },
  { id: '7', nom: 'PÂTISSERIE', acces: false },
  { id: '13', nom: 'PETITE BOUTIQUE', acces: false },
  { id: '3', nom: 'QUESQUE', acces: false },
  { id: '15', nom: 'REMISE 1%', acces: false },
  { id: '16', nom: 'REMISE 1.5%', acces: false },
  { id: '6', nom: 'SAKA (Tabac)', acces: true },
  { id: '9', nom: 'STATION GASOIL', acces: false },
  { id: '14', nom: 'Clients Camion', acces: false },
  { id: '11', nom: 'Clients Salim uniquement', acces: false },
]

const DEFAULT_BANQUES: BanqueAuthItem[] = [
  { id: '8', nom: 'AL BARID BANK', acces: false },
  { id: '3', nom: 'ATTIJARIWAFA BANK', acces: false },
  { id: '1', nom: 'Banque Centrale', acces: false },
  { id: '4', nom: 'BMCE BANK OF AFRICA', acces: false },
  { id: '2', nom: 'BP (Banque Populaire)', acces: false },
  { id: '5', nom: 'CIH BANK', acces: false },
  { id: '6', nom: 'CREDIT AGRICOLE DU MAROC', acces: false },
  { id: '7', nom: 'SOCIETE GENERALE', acces: false },
]

const DEFAULT_CAISSES: CaisseAuthItem[] = [
  { id: '1', nom: 'Caisse centrale', acces: true, receptionSeulement: false, envoiSeulement: false },
  { id: '2', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '3', nom: 'DEPOT', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '4', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '5', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '6', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '7', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '8', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '9', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '10', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '11', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '12', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '13', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '14', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
  { id: '15', nom: 'x', acces: false, receptionSeulement: false, envoiSeulement: false },
]

function EditUserContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isAr } = useLanguage()
  const initialTab = searchParams.get('tab')
  type UsersHubTab = 'profil' | 'agences' | 'mobile' | 'desktop' | 'menus' | 'new'
  const resolveInitialTab = (tab: string | null): UsersHubTab => {
    if (tab === 'new') return 'new'
    if (tab === 'menus') return 'menus'
    if (tab === 'agences') return 'agences'
    if (tab === 'mobile') return 'mobile'
    if (tab === 'desktop') return 'desktop'
    return 'profil'
  }
  const [activeHubTab, setActiveHubTab] = useState<UsersHubTab>(() => resolveInitialTab(initialTab))
  const [showUsersListView, setShowUsersListView] = useState<boolean>(searchParams.get('mode') === 'liste')
  const [usersTableSearch, setUsersTableSearch] = useState<string>('')
  const [usersRoleFilter, setUsersRoleFilter] = useState<string>('ALL')

  const [usersList, setUsersList] = useState<SystemUser[]>(ALL_USERS)
  const liveAgencies = useLiveAgencies()
  const { families: liveFamilies } = useLiveArticles()
  const liveClientTypes = useLiveClientTypes(true)
  const liveClientTypeOptions = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.code || ct.nom),
        ['DETAIL', 'GROS', 'DEMI_GROS']
      ),
    [liveClientTypes]
  )
  const liveAgenciesOptions = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, Array.from(AGENCIES)),
    [liveAgencies.allAgencies]
  )
  const liveFamilyOptions = useMemo(
    () =>
      mergeStringOptions(
        liveFamilies,
        ['LAIT', 'YAOURT', 'YAOURT BOISSON', 'FROMAGE', 'DESSERT', 'BEURRE', 'ENFANTS', 'EMBALLAGES']
      ),
    [liveFamilies]
  )

  useEffect(() => {
    setUsersList(getSavedUsersList())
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
  const [definedRoles, setDefinedRoles] = useState<SalgesRoleDefinition[]>(() => getDefaultSalgesRoles())
  const [assignedRoles, setAssignedRoles] = useState<string[]>(['admin'])
  const [usersRoleMap, setUsersRoleMap] = useState<Record<string, string[]>>({})
  const [rfid, setRfid] = useState('')
  const [posType, setPosType] = useState('VENDEUR')

  // Load dynamic SALGES roles defined in /admin/roles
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
      fetch(`/api/sync-user-credentials?user=${encodeURIComponent(selectedUser)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch(`/api/sync-permissions?user=${encodeURIComponent(selectedUser)}`, { cache: 'no-store' })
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
                      type: cu.type || (cu.role === 'admin' ? 'ADMIN' : cu.role === 'seller' ? 'VENDEUR' : 'OPERATEUR'),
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
        } else if (Array.isArray(permSetting?.assignedRoles) && permSetting.assignedRoles.length > 0) {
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
  }, [selectedUser])
  const [selectedAgencyAuth, setSelectedAgencyAuth] = useState('Toutes les agences')
  const [permSearchQuery, setPermSearchQuery] = useState('')
  const [mobileTab, setMobileTab] = useState<string>('all')
  const [desktopTab, setDesktopTab] = useState<string>('all')
  const [agencySearchQuery, setAgencySearchQuery] = useState('')
  // State for UsersCaisses Modal matching user screenshot
    // State for UsersBanques Modal matching user screenshot
    // State for UsersClientsTypes Modal matching user screenshot
    // State for UsersQuotas (Affectation Articles Mobile) Modal matching user screenshot
    // State for Quota Commandes Modal matching user screenshot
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

  const handleLoadAllCmdArticles = () => {
    setSelectedCmdsFamily('')
    const all = DEFAULT_QUOTA_ARTICLES.map((a) => ({
      id: a.id,
      nom: a.nom,
      famille: a.famille,
      quota: '0',
      consomme: 0,
      reste: '0',
      erreur: '',
    }))
    setQuotaCmdsList(all)
    toast.info('Tous les 101 articles ont été chargés pour la saisie des quotas.')
  }

  const handleLoadCmdFamily = () => {
    if (!selectedCmdsFamily) {
      toast.error('Veuillez sélectionner une famille')
      return
    }
    const filtered = DEFAULT_QUOTA_ARTICLES.filter((a) => a.famille === selectedCmdsFamily).map(
      (a) => ({
        id: a.id,
        nom: a.nom,
        famille: a.famille,
        quota: '0',
        consomme: 0,
        reste: '0',
        erreur: '',
      })
    )
    setQuotaCmdsList(filtered)
    setSelectedCmdRowIdx(0)
    toast.success(`${filtered.length} articles chargés pour la famille "${selectedCmdsFamily}".`)
  }

  const handleSaveQuotaCommandes = () => {
    try {
      safeLocalStorageSetItem('salges_quota_commandes_' + selectedUser, JSON.stringify(quotaCmdsList))
    } catch {}
    setShowQuotaCommandesModal(false)
    toast.success(`Quotas des commandes pour "${selectedUser}" enregistrés avec succès !`)
  }

  const handleResetQuotaCommandes = () => {
    setQuotaCmdsList([])
    try {
      localStorage.removeItem('salges_quota_commandes_' + selectedUser)
    } catch {}
    toast.info('Quotas de commandes réinitialisés.')
  }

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

  const handleLoadAllArticles = () => {
    setSelectedQuotaFamily('')
    setQuotaArticles(DEFAULT_QUOTA_ARTICLES)
    toast.info('Tous les 101 articles ont été chargés.')
  }

  const handleLoadFamily = () => {
    if (!selectedQuotaFamily) {
      toast.error('Veuillez sélectionner une famille')
      return
    }
    const filtered = DEFAULT_QUOTA_ARTICLES.filter((a) => a.famille === selectedQuotaFamily)
    setQuotaArticles(filtered)
    setSelectedQuotaArticleIdx(0)
    toast.success(`${filtered.length} articles chargés pour la famille "${selectedQuotaFamily}".`)
  }

  const handleSaveUsersQuotas = () => {
    try {
      safeLocalStorageSetItem('salges_user_quotas_' + selectedUser, JSON.stringify(quotaArticles))
    } catch {}
    setShowUsersQuotasModal(false)
    toast.success(`Affectation des articles pour "${selectedUser}" enregistrée avec succès !`)
  }

const [showUsersClientTypesModal, setShowUsersClientTypesModal] = useState<boolean>(false)
  const [usersClientTypes, setUsersClientTypes] = useState<ClientTypeAuthItem[]>(DEFAULT_CLIENT_TYPES)
  const [selectedClientTypeIdx, setSelectedClientTypeIdx] = useState<number>(5) // default to 'SAKA بائع الدخان' as in screenshot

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

  const toggleClientTypeAuth = (id: string) => {
    setUsersClientTypes((prev) =>
      prev.map((t) => (t.id === id ? { ...t, acces: !t.acces } : t))
    )
  }

  const handleSaveUsersClientTypes = () => {
    try {
      safeLocalStorageSetItem('salges_users_client_types', JSON.stringify(usersClientTypes))
    } catch {}
    setShowUsersClientTypesModal(false)
    toast.success('Affectation des types de clients enregistrée avec succès !')
  }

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

  const toggleBanqueAuth = (id: string) => {
    setUsersBanques((prev) =>
      prev.map((b) => (b.id === id ? { ...b, acces: !b.acces } : b))
    )
  }

  const handleSaveUsersBanques = () => {
    try {
      safeLocalStorageSetItem('salges_users_banques', JSON.stringify(usersBanques))
    } catch {}
    setShowUsersBanquesModal(false)
    toast.success('Autorisations des banques enregistrées avec succès !')
  }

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

  const handleSaveUsersCaisses = () => {
    try {
      safeLocalStorageSetItem('salges_users_caisses', JSON.stringify(usersCaisses))
    } catch {}
    setShowUsersCaissesModal(false)
    toast.success('Autorisations des caisses enregistrées avec succès !')
  }

  const [prixType, setPrixType] = useState('-1')

  // State for Tab 2: Nouveau Compte Utilisateur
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

  const toggleNewAgency = (ag: string) => {
    setNewAuthorizedAgencies((prev) => ({
      ...prev,
      [ag]: !prev[ag],
    }))
  }

  const cleanNewUsername = newUsername.trim()
  const cleanNewUsernameLower = cleanNewUsername.toLowerCase()

  // Selected agencies in Tab 2
  const selectedNewAgenciesList = AGENCIES.filter((ag: string) => Boolean(newAuthorizedAgencies[ag]))

  // 1. Global duplicate check: does this username/code already exist anywhere in usersList?
  const globalDuplicate = cleanNewUsernameLower
    ? usersList.find((u) => u.username.toLowerCase() === cleanNewUsernameLower)
    : null

  // 2. Company / Agency duplicate check: does any user already exist with this name/code for the selected company?
  const companyDuplicate = cleanNewUsernameLower
    ? usersList.find((u) => {
        if (u.username.toLowerCase() !== cleanNewUsernameLower) return false
        const uAgMap = getUserAuthorizedAgenciesMap(u.username)
        return selectedNewAgenciesList.some((ag) => Boolean(uAgMap[ag]) || u.defaultAgency === ag)
      })
    : null

  // State for Tab 3: Menu Tree Permissions (Hydration-safe)
  const [menuTree, setMenuTree] = useState<MenuItemNode[]>(() =>
    cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE)
  )
  const [selectedL1, setSelectedL1] = useState<string>('gestion')
  const [selectedL2, setSelectedL2] = useState<string>('g-cockpit')
  const [allowAllMenus, setAllowAllMenus] = useState(true)

  // Authorized Agencies state - initialized dynamically based on selectedUser
  const [authorizedAgencies, setAuthorizedAgencies] = useState<Record<string, boolean>>(() =>
    getUserAuthorizedAgenciesMap(selectedUser)
  )

  // Keep authorized agencies and permissions synced with selectedUser
  useEffect(() => {
    const agMap = getUserAuthorizedAgenciesMap(selectedUser)
    setAuthorizedAgencies(agMap)
    const validList = AGENCIES.filter((ag: string) => Boolean(agMap[ag]))
    if (validList.length === AGENCIES.length) {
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
    const handleAgenciesSync = (e: any) => {
      const u = e?.detail?.username
      if (!u || getUserIdentifierVariants(selectedUser).some((uv) => getUserIdentifierVariants(u).includes(uv))) {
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

  // Derived list of currently authorized agencies for the selected user
  const authorizedAgenciesList = AGENCIES.filter((ag: string) => Boolean(authorizedAgencies[ag]))

  // Mobile Permissions (Red/Orange text)
  const [mobilePerms, setMobilePerms] = useState<Record<string, boolean>>({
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
  })

  // Desktop Permissions
  const [desktopPerms, setDesktopPerms] = useState<Record<string, boolean>>({
    allCaisses: true,
    allBanques: true,
    consultationPA: true,
    userAdmin: true,
    modifierPvRemise: true,
    transfertAllAgencies: true,
    suggestionPA: true,
    userPos: true,
    consultationEtatFournisseur: true,
    bloquerModifBLOld: true,
    bloquerRegBanque: false,
    bloquerRegEffetCheque: false,
    bloquerModifBLRegle: false,
    modifMasseQtPackCmd: true,
    validationChequesCS: true,
    affectationTypeClient: false,
    bloquerModifMvmsCaisse: false,
    validerPrepaChargement: true,
  })

  const [saving, setSaving] = useState(false)

  const applyRoleTemplate = (
    templateId: 'VENDEUR_GROS' | 'VENDEUR_DETAIL' | 'MAGASINIER' | 'COMPTABLE' | 'ADMIN'
  ) => {
    setActiveTemplate(templateId)
    if (templateId === 'VENDEUR_GROS') {
      setClientTypeDefault('GROS')
      setPosType('VENDEUR')
      setPrixType('2')
      setTransferLimit('25000')
      setQuotaChangeLimit('500')
      setMobilePerms({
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
        quotaCmds: true,
      })
      setDesktopPerms({
        allCaisses: false,
        allBanques: false,
        consultationPA: false,
        userAdmin: false,
        modifierPvRemise: true,
        transfertAllAgencies: false,
        suggestionPA: false,
        userPos: true,
        consultationEtatFournisseur: false,
        bloquerModifBLOld: true,
        bloquerRegBanque: true,
        bloquerRegEffetCheque: false,
        bloquerModifBLRegle: true,
        modifMasseQtPackCmd: false,
        validationChequesCS: false,
        affectationTypeClient: false,
        bloquerModifMvmsCaisse: true,
        validerPrepaChargement: false,
      })
      toast.success('Modèle [Vendeur Gros] appliqué automatiquement (16 permissions Mobile + Quota Change 500 DH)')
    } else if (templateId === 'VENDEUR_DETAIL') {
      setClientTypeDefault('DETAIL')
      setPosType('VENDEUR')
      setPrixType('1')
      setTransferLimit('10000')
      setQuotaChangeLimit('200')
      setMobilePerms({
        suppTicket: false,
        credit: false,
        prevente: true,
        venteDirect: true,
        avoir: false,
        reglement: true,
        livraisonCmds: true,
        ajClient: true,
        modeReglement: false,
        remiseClient: false,
        cacherCA: true,
        modifierClient: false,
        affectationArticles: true,
        changesMobile: true,
        modifierCmds: false,
        saisirCharges: true,
        quotaCmds: true,
      })
      setDesktopPerms({
        allCaisses: false,
        allBanques: false,
        consultationPA: false,
        userAdmin: false,
        modifierPvRemise: false,
        transfertAllAgencies: false,
        suggestionPA: false,
        userPos: true,
        consultationEtatFournisseur: false,
        bloquerModifBLOld: true,
        bloquerRegBanque: true,
        bloquerRegEffetCheque: true,
        bloquerModifBLRegle: true,
        modifMasseQtPackCmd: false,
        validationChequesCS: false,
        affectationTypeClient: false,
        bloquerModifMvmsCaisse: true,
        validerPrepaChargement: false,
      })
      toast.success('Modèle [Vendeur Détail] appliqué automatiquement (Espèce uniquement + Blocage Supp.Ticket + Change 200 DH)')
    } else if (templateId === 'MAGASINIER') {
      setClientTypeDefault('')
      setPosType('MAGASINIER')
      setPrixType('-1')
      setTransferLimit('-1')
      setQuotaChangeLimit('2500')
      setMobilePerms({
        suppTicket: false,
        credit: false,
        prevente: false,
        venteDirect: false,
        avoir: false,
        reglement: false,
        livraisonCmds: true,
        ajClient: false,
        modeReglement: false,
        remiseClient: false,
        cacherCA: true,
        modifierClient: false,
        affectationArticles: true,
        changesMobile: true,
        modifierCmds: true,
        saisirCharges: false,
        quotaCmds: false,
      })
      setDesktopPerms({
        allCaisses: false,
        allBanques: false,
        consultationPA: false,
        userAdmin: false,
        modifierPvRemise: false,
        transfertAllAgencies: true,
        suggestionPA: false,
        userPos: false,
        consultationEtatFournisseur: false,
        bloquerModifBLOld: true,
        bloquerRegBanque: true,
        bloquerRegEffetCheque: true,
        bloquerModifBLRegle: true,
        modifMasseQtPackCmd: true,
        validationChequesCS: false,
        affectationTypeClient: false,
        bloquerModifMvmsCaisse: true,
        validerPrepaChargement: true,
      })
      toast.success('Modèle [Magasinier] appliqué automatiquement (Validation chargement + Transferts + Inventaire)')
    } else if (templateId === 'COMPTABLE') {
      setClientTypeDefault('')
      setPosType('ADMIN')
      setPrixType('-1')
      setTransferLimit('0')
      setQuotaChangeLimit('0')
      setMobilePerms({
        suppTicket: false,
        credit: false,
        prevente: false,
        venteDirect: false,
        avoir: false,
        reglement: true,
        livraisonCmds: false,
        ajClient: false,
        modeReglement: true,
        remiseClient: false,
        cacherCA: false,
        modifierClient: true,
        affectationArticles: false,
        changesMobile: false,
        modifierCmds: false,
        saisirCharges: true,
        quotaCmds: false,
      })
      setDesktopPerms({
        allCaisses: true,
        allBanques: true,
        consultationPA: true,
        userAdmin: false,
        modifierPvRemise: false,
        transfertAllAgencies: false,
        suggestionPA: true,
        userPos: false,
        consultationEtatFournisseur: true,
        bloquerModifBLOld: true,
        bloquerRegBanque: false,
        bloquerRegEffetCheque: false,
        bloquerModifBLRegle: true,
        modifMasseQtPackCmd: false,
        validationChequesCS: true,
        affectationTypeClient: true,
        bloquerModifMvmsCaisse: false,
        validerPrepaChargement: false,
      })
      toast.success('Modèle [Comptable] appliqué automatiquement (Caisses + Banques + Chèques + Lettrage)')
    } else {
      setClientTypeDefault('')
      setPosType('ADMIN')
      setPrixType('-1')
      setTransferLimit('-1')
      setQuotaChangeLimit('9999')
      setMobilePerms({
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
        cacherCA: false,
        modifierClient: true,
        affectationArticles: true,
        changesMobile: true,
        modifierCmds: true,
        saisirCharges: true,
        quotaCmds: false,
      })
      setDesktopPerms({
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
      })
      toast.success('Modèle [Admin Complet] appliqué intégralement')
    }

        // Synchronize Menu Tree Permissions with the chosen role template
    setAllowAllMenus(templateId === 'ADMIN')
    setMenuTree((prev) => applyRoleMenuTemplate(prev, templateId === 'ADMIN' ? 'admin' : templateId === 'MAGASINIER' ? 'magasinier' : templateId === 'COMPTABLE' ? 'comptable' : 'vendeur_pda'))
  }

  const handleUserChange = (u: string) => {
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
    const validList = AGENCIES.filter((ag: string) => Boolean(agMap[ag]))
    if (validList.length === AGENCIES.length) {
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
  }

  const toggleAgency = (ag: string) => {
    setAuthorizedAgencies((prev) => {
      const nextVal = !prev[ag]
      const nextMap = { ...prev, [ag]: nextVal }
      const code = ag.split(':')[0]?.trim()
      if (code) {
        nextMap[code] = nextVal
      }
      return nextMap
    })
  }

  const toggleMobile = (key: string) => {
    setMobilePerms((keyPrev) => ({ ...keyPrev, [key]: !keyPrev[key] }))
  }

  const toggleDesktop = (key: string) => {
    setDesktopPerms((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleSelectAllAgencies = (allow: boolean) => {
    setAuthorizedAgencies((prev) => {
      const nextMap = { ...prev }
      liveAgenciesOptions.forEach((ag: string) => {
        nextMap[ag] = allow
        const code = ag.split(':')[0]?.trim()
        if (code) {
          nextMap[code] = allow
        }
      })
      return nextMap
    })
  }

  const handleSetAllMobilePerms = (allow: boolean) => {
    setMobilePerms((prev) => {
      const next = { ...prev }
      Object.keys(next).forEach((k) => {
        next[k] = allow
      })
      return next
    })
  }

  const handleToggleMobileGroup = (keys: string[]) => {
    setMobilePerms((prev) => {
      const allActive = keys.every((k) => Boolean(prev[k]))
      const next = { ...prev }
      keys.forEach((k) => {
        next[k] = !allActive
      })
      return next
    })
  }

  const handleSetAllDesktopPerms = (allow: boolean) => {
    setDesktopPerms((prev) => {
      const next = { ...prev }
      Object.keys(next).forEach((k) => {
        next[k] = allow
      })
      return next
    })
  }

  const handleToggleDesktopGroup = (keys: string[]) => {
    setDesktopPerms((prev) => {
      const allActive = keys.every((k) => Boolean(prev[k]))
      const next = { ...prev }
      keys.forEach((k) => {
        next[k] = !allActive
      })
      return next
    })
  }

  const applyAssignedRolesToEditor = (nextRoleIds: string[]) => {
    const cleanIds = nextRoleIds.length > 0 ? Array.from(new Set(nextRoleIds)) : ['vendeur_pda']
    setAssignedRoles(cleanIds)
    const effective = computeEffectivePermissionsForRoles(cleanIds, definedRoles)
    setMenuTree(effective.menuTree)
    setDesktopPerms(effective.desktopPerms)
    setMobilePerms(effective.mobilePerms)
    setPosType(effective.primaryRole.posTypeDefault || 'OPERATEUR')
    setAllowAllMenus(effective.roleIds.includes('admin'))
    const roleNames = effective.roles.map((r) => (isAr ? r.nameAr || r.name : r.name)).join(' + ')
    toast.success(
      isAr
        ? `تم منح الدور (${roleNames}) وتحديث شاشات وصلاحيات الولوج والتعديل والحذف`
        : `Rôle(s) attribué(s) : ${roleNames} (Écrans, Accès/Modif/Supp et permissions appliqués)`
    )
  }

  const handleToggleAssignedRole = (roleId: string) => {
    const exists = assignedRoles.includes(roleId)
    if (exists && assignedRoles.length === 1) {
      toast.info(
        isAr
          ? 'يجب أن يحتفظ المستعمل بدور واحد على الأقل'
          : 'Un utilisateur doit conserver au moins un rôle attribué'
      )
      return
    }
    const next = exists ? assignedRoles.filter((id) => id !== roleId) : [...assignedRoles, roleId]
    applyAssignedRolesToEditor(next)
  }

  const handleAssignSingleRole = (roleId: string) => {
    applyAssignedRolesToEditor([roleId])
  }

  const handleCreateNewUser = async () => {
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
      toast.error(`Erreur doublon : le nom d'utilisateur "${clean}" est déjà utilisé dans le système !`)
      return
    }

    if (selectedNewAgenciesList.length === 0) {
      toast.error("Veuillez autoriser au moins une agence SALGES pour cet utilisateur.")
      return
    }

    const cleanNewPass = newPassword.trim()
    const cleanNewConfirm = newConfirmPassword.trim()
    if ((cleanNewPass || cleanNewConfirm) && cleanNewPass !== cleanNewConfirm) {
      toast.error('Les mots de passe ne correspondent pas')
      return
    }

    const firstAgency = selectedNewAgenciesList[0] || AGENCIES[0]
    const chosenRoleDef = definedRoles.find((r) => r.id === newAssignedRoleId) || definedRoles[0]
    const effectiveNew = computeEffectivePermissionsForRoles([chosenRoleDef.id], definedRoles)
    const resolvedNewPosType = chosenRoleDef?.posTypeDefault || newPosType
    const createdRole: 'admin' | 'seller' | 'operator' =
      chosenRoleDef.id === 'admin' || resolvedNewPosType === 'ADMIN'
        ? 'admin'
        : chosenRoleDef.id === 'vendeur_pda' || resolvedNewPosType === 'VENDEUR'
        ? 'seller'
        : 'operator'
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
          password: cleanNewPass || undefined,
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
      safeLocalStorageSetItem('salges_user_menutree_' + clean, JSON.stringify(effectiveNew.menuTree))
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
    setHasSavedPassword(Boolean(cleanNewPass))
    setNewUsername('')
    setNewPassword('')
    setNewConfirmPassword('')
    setActiveHubTab('profil')
    setShowUsersListView(false)
    toast.success(
      `Utilisateur "${created.username}" créé avec le rôle [${chosenRoleDef.name}] pour "${firstAgency}" et chargé dans l'éditeur !`
    )
  }

  const currentL1Node = menuTree.find((n) => n.id === selectedL1) || menuTree[0]
  const currentL2Node =
    currentL1Node?.children?.find((n) => n.id === selectedL2) || currentL1Node?.children?.[0]

  const toggleL1 = (id: string, action: CrudPermAction = 'view') => {
    setMenuTree((prev) => toggleNodeCrud(prev, 1, { l1Id: id }, action))
  }

  const toggleL2 = (id: string, action: CrudPermAction = 'view') => {
    setMenuTree((prev) => toggleNodeCrud(prev, 2, { l1Id: selectedL1, l2Id: id }, action))
  }

  const toggleL3 = (id: string, action: CrudPermAction = 'view') => {
    if (!currentL2Node) return
    setMenuTree((prev) =>
      toggleNodeCrud(prev, 3, { l1Id: selectedL1, l2Id: currentL2Node.id, l3Id: id }, action)
    )
  }

  const handleToggleAllMenus = (val: boolean) => {
    setAllowAllMenus(val)
    setMenuTree((prev) => setAllMenuPermissions(prev, val))
  }

  const handleSave = async () => {
    const targetUser = (username || '').trim() || selectedUser
    const nextPass = password.trim()
    const nextConfirm = confirmPassword.trim()

    if ((nextPass || nextConfirm) && nextPass !== nextConfirm) {
      toast.error('Les mots de passe ne correspondent pas !')
      return
    }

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

    const effectiveRoleIds = assignedRoles.length > 0 ? assignedRoles : [inferRoleIdFromLegacyPosType(posType)]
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
    const authorizedList = AGENCIES.filter((ag: string) => Boolean(authorizedAgencies[ag]))
    const primaryAg = authorizedList[0] || '027:ABDELAILAH BOUKATCHA'
    const matchedUser = usersList.find((usr) => {
      const uVars = getUserIdentifierVariants(usr.username)
      return Array.from(variants).some((v) => uVars.includes(v))
    })
    const resolvedRole: 'admin' | 'seller' | 'operator' =
      primaryRoleId === 'admin' || posType === 'ADMIN'
        ? 'admin'
        : primaryRoleId === 'vendeur_pda' || posType === 'VENDEUR'
        ? 'seller'
        : 'operator'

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
  }

  const openPermissionModal = (target?: PermissionOptionItem['modalTarget'], label?: string) => {
    if (target === 'usersQuotas') setShowUsersQuotasModal(true)
    else if (target === 'quotaCmds') setShowQuotaCommandesModal(true)
    else if (target === 'caisses') setShowUsersCaissesModal(true)
    else if (target === 'banques') setShowUsersBanquesModal(true)
    else if (target === 'clientTypes') setShowUsersClientTypesModal(true)
    else if (label) toast.info(`Configuration: ${label}`)
  }

  const normalizedPermQuery = permSearchQuery.trim().toLowerCase()
  const normalizedAgencyQuery = agencySearchQuery.trim().toLowerCase()
  const filteredAgenciesOptions = normalizedAgencyQuery
    ? liveAgenciesOptions.filter((ag: string) => ag.toLowerCase().includes(normalizedAgencyQuery))
    : liveAgenciesOptions
  const activeAgenciesCount = liveAgenciesOptions.filter((ag: string) =>
    Boolean(authorizedAgencies[ag])
  ).length
  const totalMobileCount = Object.keys(mobilePerms).length
  const activeMobileCount = Object.values(mobilePerms).filter(Boolean).length
  const totalDesktopCount = Object.keys(desktopPerms).length
  const activeDesktopCount = Object.values(desktopPerms).filter(Boolean).length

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

  const filteredDesktopGroups = DESKTOP_PERMISSION_GROUPS.map((group) => ({
    ...group,
    items: filterPermissionGroup(group),
  })).filter((group) => group.items.length > 0)

  const visibleMobileGroups =
    normalizedPermQuery || mobileTab === 'all'
      ? filteredMobileGroups
      : filteredMobileGroups.filter((g) => g.id === mobileTab)

  const visibleDesktopGroups =
    normalizedPermQuery || desktopTab === 'all'
      ? filteredDesktopGroups
      : filteredDesktopGroups.filter((g) => g.id === desktopTab)

  const sortedUsersList = useMemo(() => {
    return usersList.slice().sort((a, b) => {
      if (a.username.toLowerCase() === 'admin') return -1
      if (b.username.toLowerCase() === 'admin') return 1
      return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [usersList])

  const filteredUsersTable = useMemo(() => {
    const q = usersTableSearch.trim().toLowerCase()
    return sortedUsersList.filter((u) => {
      const uType = String(u.type || '').toUpperCase()
      if (usersRoleFilter !== 'ALL' && uType !== usersRoleFilter) return false
      if (!q) return true
      return (
        u.username.toLowerCase().includes(q) ||
        String(u.fullName || '').toLowerCase().includes(q) ||
        uType.toLowerCase().includes(q) ||
        String(u.defaultAgency || '').toLowerCase().includes(q)
      )
    })
  }, [sortedUsersList, usersTableSearch, usersRoleFilter])

  const renderPermissionRow = (
    item: PermissionOptionItem,
    isChecked: boolean,
    onToggle: (key: string) => void,
    variant: 'mobile' | 'desktop',
    isRestrictionGroup?: boolean
  ) => {
    const isWarn = Boolean(item.isRestriction || isRestrictionGroup)
    const rowTone = isChecked
      ? isWarn
        ? 'border-amber-300 bg-amber-50/90 text-amber-950 shadow-2xs'
        : variant === 'mobile'
        ? 'border-sky-300 bg-sky-50/80 text-slate-900 shadow-2xs'
        : 'border-emerald-300 bg-emerald-50/70 text-slate-900 shadow-2xs'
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
            id={`${variant}-${item.key}`}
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
                    item.badge === 'Sensible'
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
              openPermissionModal(item.modalTarget, item.label)
            }}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10px] font-bold shadow-2xs transition cursor-pointer active:scale-95"
            title={`Configurer ${item.searchLabel || item.label}`}
          >
            <Search className="h-3 w-3 stroke-[2.5]" />
            <span>{item.searchLabel || 'Configurer'}</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="w-full flex justify-center items-start pt-1 pb-8 font-sans select-none text-slate-800">
      {/* Unified SALGES Users & Permissions Hub Window */}
      <div className="w-full max-w-7xl rounded-lg border border-slate-300 bg-white shadow-md overflow-hidden">
        {/* Title Bar + Active User Selector + Mode Saisie / Mode Liste */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
              SALGES — Centre Unifié Utilisateurs &amp; Autorisations
            </span>

            {!showUsersListView && activeHubTab !== 'new' && (
              <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-md px-2.5 py-1 shadow-2xs">
                <Users className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                <span className="text-[11px] font-bold text-slate-600">Utilisateur :</span>
                <select
                  value={
                    usersList.find((u) => u.username === selectedUser)?.username ||
                    usersList.find((u) => getUserIdentifierVariants(u.username).includes(selectedUser.toLowerCase()))?.username ||
                    selectedUser
                  }
                  onChange={(e) => handleUserChange(e.target.value)}
                  className="bg-sky-50/50 border border-slate-300 rounded px-2 py-0.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 min-w-[180px]"
                >
                  {sortedUsersList.map((u) => (
                    <option key={u.username} value={u.username}>
                      {u.username}{u.fullName && u.fullName !== u.username ? ` : ${u.fullName}` : ''} ({u.type})
                    </option>
                  ))}
                </select>
                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-extrabold uppercase">
                  {posType}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ModeSaisieListeToggle
              isListMode={showUsersListView}
              onToggle={() => setShowUsersListView((v) => !v)}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={usersList.length}
            />
            <button
              type="button"
              onClick={() => router.push('/admin/roles')}
              className="px-2.5 py-1 rounded border border-sky-300 bg-sky-50 text-[11px] font-bold flex items-center gap-1 text-sky-900 hover:bg-sky-100 transition cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 text-sky-700" />
              <span>{isAr ? 'تعريف الأدوار' : 'Définir les Rôles'}</span>
            </button>
            <button
              type="button"
              onClick={() => router.push('/admin/affectation')}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold flex items-center gap-1 text-slate-700 hover:bg-sky-50 hover:text-[#0284c7] transition cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Affectations</span>
            </button>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
              <span
                onClick={() => router.push('/admin')}
                className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
              >
                ✕
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Multi-Tab Navigation Strip (hidden only when viewing Mode Liste table) */}
        {!showUsersListView && (
          <div className="bg-slate-100 border-b border-slate-300 px-3 pt-2 flex flex-wrap items-end gap-1">
            {[
              { id: 'profil' as const, label: '1. Profil & POS', icon: KeyRound, badge: posType },
              {
                id: 'agences' as const,
                label: '2. Agences',
                icon: Building2,
                badge: `${activeAgenciesCount}/${liveAgenciesOptions.length}`,
              },
              {
                id: 'mobile' as const,
                label: '3. Permissions Mobile',
                icon: Smartphone,
                badge: `${activeMobileCount}/${totalMobileCount}`,
              },
              {
                id: 'desktop' as const,
                label: '4. Permissions Desktop',
                icon: Monitor,
                badge: `${activeDesktopCount}/${totalDesktopCount}`,
              },
              { id: 'menus' as const, label: '5. Menus (3 Niveaux)', icon: Shield, badge: null },
              { id: 'new' as const, label: '6. Nouvel Utilisateur', icon: UserPlus, badge: null },
            ].map((tab) => {
              const Icon = tab.icon
              const isActive = activeHubTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-state={isActive ? 'active' : 'inactive'}
                  onClick={() => setActiveHubTab(tab.id)}
                  className={`px-3 py-2 rounded-t-md border-t border-l border-r text-[11.5px] font-bold flex items-center gap-1.5 transition cursor-pointer -mb-px ${
                    isActive
                      ? 'bg-white text-[#0284c7] border-slate-300 border-b-2 border-b-white shadow-2xs z-10'
                      : 'bg-slate-200/70 text-slate-600 border-transparent hover:bg-white/80 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                        isActive
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-slate-300/80 text-slate-700'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* ================= MODE LISTE: TABLEAU DE RECHERCHE UTILISATEURS ================= */}
        {showUsersListView && (
          <div className="p-4 bg-[#f8fafc] space-y-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={usersTableSearch}
                  onChange={(e) => setUsersTableSearch(e.target.value)}
                  placeholder="Rechercher par code, nom, rôle ou agence..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
                {usersTableSearch && (
                  <button
                    type="button"
                    onClick={() => setUsersTableSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['ALL', 'ADMIN', 'VENDEUR', 'MAGASINIER', 'OPERATEUR'].map((roleKey) => (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => setUsersRoleFilter(roleKey)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-bold transition cursor-pointer ${
                      usersRoleFilter === roleKey
                        ? 'bg-[#0284c7] text-white border-[#0284c7]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {roleKey === 'ALL' ? `Tous (${usersList.length})` : roleKey}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setShowUsersListView(false)
                    setActiveHubTab('new')
                  }}
                  className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Nouveau</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-2xs">
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300 sticky top-0 z-10">
                    <tr>
                      <th className="w-8 py-2 px-2 text-center">#</th>
                      <th className="py-2 px-3 text-left font-bold">Code / Login</th>
                      <th className="py-2 px-3 text-left font-bold">Nom Complet</th>
                      <th className="py-2 px-3 text-left font-bold">Rôle POS</th>
                      <th className="py-2 px-3 text-left font-bold">Agence par défaut</th>
                      <th className="py-2 px-3 text-center font-bold">Agences Autorisées</th>
                      <th className="py-2 px-3 text-right font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsersTable.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                          Aucun utilisateur trouvé pour &quot;{usersTableSearch}&quot;
                        </td>
                      </tr>
                    ) : (
                      filteredUsersTable.map((u, idx) => {
                        const isCurrent = u.username.toLowerCase() === selectedUser.toLowerCase()
                        const authCount = getUserAuthorizedAgenciesList(u.username).length
                        return (
                          <tr
                            key={u.username}
                            onClick={() => {
                              handleUserChange(u.username)
                              setShowUsersListView(false)
                              setActiveHubTab('profil')
                            }}
                            className={`cursor-pointer transition ${
                              isCurrent ? 'bg-sky-100/90 font-bold text-sky-950' : 'hover:bg-sky-50/70 text-slate-800'
                            }`}
                          >
                            <td className="py-2 px-2 text-center text-slate-500 font-mono">
                              {isCurrent ? '▶' : idx + 1}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-sky-900">{u.username}</td>
                            <td className="py-2 px-3 font-semibold">{u.fullName || u.username}</td>
                            <td className="py-2 px-3">
                              <div className="flex flex-wrap items-center gap-1">
                                {(usersRoleMap[u.username.toLowerCase()] || [inferRoleIdFromLegacyPosType(u.type, u.role)]).map((rId) => {
                                  const rDef = definedRoles.find((r) => r.id === rId)
                                  const badgeStyle = rDef
                                    ? (ROLE_COLOR_STYLES[rDef.color] || ROLE_COLOR_STYLES.sky).badge
                                    : 'bg-slate-100 text-slate-700 border-slate-300'
                                  return (
                                    <span
                                      key={rId}
                                      className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${badgeStyle}`}
                                    >
                                      {rDef ? (isAr ? rDef.nameAr || rDef.name : rDef.name) : u.type}
                                    </span>
                                  )
                                })}
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                              {u.defaultAgency || '—'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                                {authCount} agence(s)
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleUserChange(u.username)
                                  setShowUsersListView(false)
                                  setActiveHubTab('profil')
                                }}
                                className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                Ouvrir
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 6: NOUVEAU COMPTE UTILISATEUR ================= */}
        {!showUsersListView && activeHubTab === 'new' && (
          <div className="p-6 bg-[#f8fafc] flex justify-center">
            <div className="w-full max-w-lg rounded-md border border-slate-300 bg-[#e2ecf5] p-5 shadow-xs space-y-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                <span className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  ➕ Création Rapide d&apos;un Nouveau Compte Utilisateur / Vendeur
                </span>
                <span className="text-[11px] text-sky-700 font-semibold">SALGES Identity</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-800">Utilisateur (Code / Login) :</label>
                    {companyDuplicate && (
                      <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded border border-red-300">
                        Doublon Société !
                      </span>
                    )}
                    {!companyDuplicate && globalDuplicate && (
                      <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded border border-red-300">
                        Nom déjà pris !
                      </span>
                    )}
                    {!globalDuplicate && cleanNewUsername && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
                        Disponible ✓
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Ex: 088 ou said_nador"
                    className={`w-full bg-white border rounded px-2.5 py-1.5 text-xs font-semibold ${
                      companyDuplicate || globalDuplicate
                        ? 'border-red-500 bg-red-50 text-red-900 focus:ring-1 focus:ring-red-500'
                        : cleanNewUsername
                        ? 'border-emerald-500 bg-emerald-50/40 text-slate-900 focus:ring-1 focus:ring-emerald-500'
                        : 'border-slate-400 text-slate-900'
                    }`}
                  />

                  {/* Duplicate warning banners */}
                  {companyDuplicate && (
                    <div className="mt-1 flex items-start gap-1.5 rounded bg-red-100/90 border border-red-300 p-2 text-[11px] text-red-800">
                      <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          ⛔ Ce nom existe déjà pour la même société (${companyDuplicate.defaultAgency || selectedNewAgenciesList[0] || 'Société'}) !
                        </p>
                        <p className="text-[10px] text-red-700 mt-0.5">
                          {isAr
                            ? 'تنبيه: هذا الاسم مسجل مسبقاً لنفس الشركة. يُمنع التكرار لتفادي تعارض صلاحيات وحسابات البائعين.'
                            : "Attention : ce nom est déjà enregistré pour cette société. Les doublons sont interdits afin d'éviter tout conflit de permissions et de comptes vendeurs."}
                        </p>
                      </div>
                    </div>
                  )}

                  {!companyDuplicate && globalDuplicate && (
                    <div className="mt-1 flex items-start gap-1.5 rounded bg-red-100/90 border border-red-300 p-2 text-[11px] text-red-800">
                      <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          ⛔ Le nom d&apos;utilisateur &quot;${cleanNewUsername}&quot; est déjà utilisé dans le système !
                        </p>
                        <p className="text-[10px] text-red-700 mt-0.5">
                          {isAr
                            ? 'اسم المستخدم هذا محجوز مسبقاً. يرجى اختيار اسم آخر.'
                            : "Ce nom d'utilisateur est déjà réservé. Veuillez en choisir un autre."}
                        </p>
                      </div>
                    </div>
                  )}

                  {!globalDuplicate && cleanNewUsername && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>✓ Nom d&apos;utilisateur disponible pour cette société</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-800">
                      {isAr ? 'الدور الممنوح (Rôle SALGES) :' : 'Rôle SALGES Attribué :'}
                    </label>
                    <Link href="/admin/roles" className="text-[10px] font-bold text-sky-700 hover:underline">
                      {isAr ? 'تعريف الأدوار ↗' : 'Gérer rôles ↗'}
                    </Link>
                  </div>
                  <select
                    value={newAssignedRoleId}
                    onChange={(e) => {
                      const rId = e.target.value
                      setNewAssignedRoleId(rId)
                      const found = definedRoles.find((r) => r.id === rId)
                      if (found) {
                        setNewPosType(found.posTypeDefault || 'OPERATEUR')
                        setNewIsAdmin(found.id === 'admin')
                      }
                    }}
                    className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {definedRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isAr ? r.nameAr || r.name : r.name} — {isAr ? r.subtitleAr || r.subtitle : r.subtitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-800">Mot de Passe :</label>
                  <NoSavePasswordInput
                    name="salges_create_key_a"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-800">Vérification Mot de Passe :</label>
                  <NoSavePasswordInput
                    name="salges_create_key_b"
                    value={newConfirmPassword}
                    onChange={(e) => setNewConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsAdmin}
                    onChange={(e) => setNewIsAdmin(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600"
                  />
                  <span>Utilisateur Admin</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsPosUser}
                    onChange={(e) => setNewIsPosUser(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600"
                  />
                  <span>Utilisateur POS / Mobile</span>
                </label>
                <div className="flex items-center gap-1.5 flex-1">
                  <span className="font-semibold text-slate-800">Badge RFID :</span>
                  <input
                    type="text"
                    value={newRfid}
                    onChange={(e) => setNewRfid(e.target.value)}
                    placeholder="Optionnel"
                    className="flex-1 bg-white border border-slate-400 rounded px-2 py-1 text-xs"
                  />
                </div>
              </div>

              {/* Table of Agencies for the new user */}
              <div className="border border-slate-400 rounded bg-white overflow-hidden">
                <div className="bg-[#f0f4f8] px-3 py-1.5 text-[11px] font-semibold text-slate-700 border-b border-slate-300 flex justify-between items-center">
                  <span>Autoriser Agence SALGES ({selectedNewAgenciesList.length} cochée(s)) :</span>
                  {selectedNewAgenciesList.length === 0 ? (
                    <span className="text-red-600 font-bold text-[10px]">⚠️ Au moins une agence requise</span>
                  ) : (
                    <span className="text-emerald-700 font-bold text-[10px]">✓ Agence principale: {selectedNewAgenciesList[0]?.split(':')[0]}</span>
                  )}
                </div>
                <div className="max-h-36 overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-[#f0f4f8] sticky top-0 border-b border-slate-300">
                      <tr>
                        <th className="w-20 py-1.5 px-2 text-center font-semibold border-r border-slate-300">
                          Autoriser
                        </th>
                        <th className="py-1.5 px-3 text-left font-semibold">Agence SALGES</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {AGENCIES.map((ag: string) => (
                        <tr
                          key={ag}
                          onClick={() => toggleNewAgency(ag)}
                          className="hover:bg-sky-50 cursor-pointer"
                        >
                          <td className="py-1 px-2 text-center border-r border-slate-200">
                            <input
                              type="checkbox"
                              checked={Boolean(newAuthorizedAgencies[ag])}
                              onChange={() => toggleNewAgency(ag)}
                              onClick={(e) => e.stopPropagation()}
                              className="h-3 w-3 rounded border-slate-300 text-sky-600"
                            />
                          </td>
                          <td className="py-1 px-3 font-mono text-[11px]">{ag}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCreateNewUser}
                  disabled={Boolean(companyDuplicate || globalDuplicate || !cleanNewUsername)}
                  className={`px-6 py-2 rounded font-bold text-xs flex items-center gap-2 shadow-xs transition ${
                    companyDuplicate || globalDuplicate || !cleanNewUsername
                      ? 'bg-slate-400 text-slate-200 cursor-not-allowed opacity-70'
                      : 'bg-[#0284c7] hover:bg-[#0369a1] text-white cursor-pointer active:scale-95'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Créer &amp; Configurer ses Permissions</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: AUTORISATIONS DES MENUS (3 NIVEAUX) ================= */}
        {!showUsersListView && activeHubTab === 'menus' && (
          <div className="p-5 bg-white space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-3 rounded border border-slate-200">
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-700">Utilisateur :</span>
                <select
                  value={
                    usersList.find((u) => u.username === selectedUser)?.username ||
                    usersList.find((u) => getUserIdentifierVariants(u.username).includes(selectedUser.toLowerCase()))?.username ||
                    selectedUser
                  }
                  onChange={(e) => handleUserChange(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-3 py-1 text-xs font-bold"
                >
                  {usersList.slice().sort((a, b) => {
                    if (a.username.toLowerCase() === 'admin') return -1;
                    if (b.username.toLowerCase() === 'admin') return 1;
                    return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' });
                  }).map((u) => (
                    <option key={u.username} value={u.username}>
                      {u.username} ({u.type}){u.fullName && u.fullName !== u.username ? ` - ${u.fullName}` : ''}
                    </option>
                  ))}
                </select>
                <span className="font-bold text-slate-700 ml-2">Agence :</span>
                <select
                  value={selectedAgencyAuth}
                  onChange={(e) => setSelectedAgencyAuth(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-3 py-1 text-xs font-semibold"
                >
                  {authorizedAgenciesList.length === AGENCIES.length && (
                    <option value="Toutes les agences">Toutes les agences</option>
                  )}
                  {authorizedAgenciesList.slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).map((ag: string) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 font-bold text-sky-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAllMenus}
                  onChange={(e) => handleToggleAllMenus(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <span>Autoriser toutes les rubriques</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* TABLE 1: NIVEAU 1 */}
              <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
                <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
                  Niveau 1 : Rubriques Principales
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f8fafc] text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="w-6 py-1 px-1 text-center"></th>
                      <th className="py-1 px-2 text-left font-semibold">Menu</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-sky-800 border-l border-slate-200">Accès</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">Modif</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-rose-800 border-l border-slate-200">Supp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {menuTree.map((l1) => {
                      const isSelected = selectedL1 === l1.id
                      const canEdit = Boolean(l1.allowed && (l1.canEdit ?? l1.allowed))
                      const canDelete = Boolean(l1.allowed && (l1.canDelete ?? false))
                      return (
                        <tr
                          key={l1.id}
                          onClick={() => {
                            setSelectedL1(l1.id)
                            if (l1.children?.[0]) setSelectedL2(l1.children[0].id)
                          }}
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-sky-100 font-bold text-sky-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <td className="py-1.5 px-1 text-center text-sky-700 font-bold text-[10px]">
                            {isSelected && '▶'}
                          </td>
                          <td className="py-1.5 px-2">{l1.label}</td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={l1.allowed}
                              onChange={() => toggleL1(l1.id, 'view')}
                              className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={canEdit}
                              onChange={() => toggleL1(l1.id, 'edit')}
                              className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={canDelete}
                              onChange={() => toggleL1(l1.id, 'delete')}
                              className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* TABLE 2: NIVEAU 2 */}
              <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
                <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
                  Niveau 2 : Modules ({currentL1Node?.label})
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f8fafc] text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="w-6 py-1 px-1 text-center"></th>
                      <th className="py-1 px-2 text-left font-semibold">Menu</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-sky-800 border-l border-slate-200">Accès</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">Modif</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-rose-800 border-l border-slate-200">Supp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {currentL1Node?.children?.map((l2) => {
                      const isSelected = selectedL2 === l2.id
                      const canEdit = Boolean(l2.allowed && (l2.canEdit ?? l2.allowed))
                      const canDelete = Boolean(l2.allowed && (l2.canDelete ?? false))
                      return (
                        <tr
                          key={l2.id}
                          onClick={() => setSelectedL2(l2.id)}
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-sky-100 font-bold text-sky-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <td className="py-1.5 px-1 text-center text-sky-700 font-bold text-[10px]">
                            {isSelected && '▶'}
                          </td>
                          <td className="py-1.5 px-2">{l2.label}</td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={l2.allowed}
                              onChange={() => toggleL2(l2.id, 'view')}
                              className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={canEdit}
                              onChange={() => toggleL2(l2.id, 'edit')}
                              className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center border-l border-slate-100" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={canDelete}
                              onChange={() => toggleL2(l2.id, 'delete')}
                              className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* TABLE 3: NIVEAU 3 */}
              <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
                <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
                  Niveau 3 : Sous-écrans ({currentL2Node?.label})
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f8fafc] text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="w-6 py-1 px-1 text-center"></th>
                      <th className="py-1 px-2 text-left font-semibold">Menu</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-sky-800 border-l border-slate-200">Accès</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">Modif</th>
                      <th className="w-10 py-1 px-1 text-center font-bold text-rose-800 border-l border-slate-200">Supp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {currentL2Node?.children && currentL2Node.children.length > 0 ? (
                      currentL2Node.children.map((l3) => {
                        const canEdit = Boolean(l3.allowed && (l3.canEdit ?? l3.allowed))
                        const canDelete = Boolean(l3.allowed && (l3.canDelete ?? false))
                        return (
                          <tr
                            key={l3.id}
                            className="hover:bg-slate-50 text-slate-700 transition"
                          >
                            <td className="py-1.5 px-1 text-center text-slate-300 text-[10px]">
                              •
                            </td>
                            <td className="py-1.5 px-2">{l3.label}</td>
                            <td className="py-1.5 px-1 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={l3.allowed}
                                onChange={() => toggleL3(l3.id, 'view')}
                                className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
                              />
                            </td>
                            <td className="py-1.5 px-1 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={canEdit}
                                onChange={() => toggleL3(l3.id, 'edit')}
                                className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td className="py-1.5 px-1 text-center border-l border-slate-100">
                              <input
                                type="checkbox"
                                checked={canDelete}
                                onChange={() => toggleL3(l3.id, 'delete')}
                                className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
                              />
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400 italic">
                          Accès direct (aucun sous-menu supplémentaire)
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 1: PROFIL, CONNEXION, PLAFONDS & MODÈLES DE RÔLES ================= */}
        {!showUsersListView && activeHubTab === 'profil' && (
          <div className="p-4 bg-[#f8fafc] space-y-4 text-xs">
            {/* Dynamic SALGES Roles Assignment Card */}
            <div className="rounded-lg border border-sky-200 bg-gradient-to-r from-sky-50 via-indigo-50/40 to-white p-3.5 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-sky-950">
                    🛡️ {isAr ? 'الأدوار الممنوحة للمستعمل (Rôles SALGES)' : 'Attribution des Rôles SALGES à l’Utilisateur'}
                  </span>
                  <span className="text-[11px] text-slate-500 hidden md:inline">
                    {isAr
                      ? 'انقر لتعيين الدور، أو فعّل أكثر من دور لدمج شاشاته وصلاحيات (الولوج / التعديل / الحذف)'
                      : 'Cliquez pour attribuer un rôle, ou cochez plusieurs rôles pour cumuler leurs écrans et droits (Accès / Modif / Supp)'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/admin/roles"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-white hover:bg-sky-100 border border-sky-300 px-2.5 py-1 rounded-md transition"
                  >
                    <Shield className="h-3 w-3" />
                    <span>{isAr ? 'تعريف وتعديل الأدوار ↗' : 'Définir / Modifier les Rôles ↗'}</span>
                  </Link>
                  <span className="text-[10.5px] font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                    {isAr ? 'المستعمل :' : 'Utilisateur :'} <strong className="text-sky-700">{selectedUser}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {definedRoles.map((roleDef) => {
                  const isAssigned = assignedRoles.includes(roleDef.id)
                  const styles = ROLE_COLOR_STYLES[roleDef.color] || ROLE_COLOR_STYLES.sky
                  const sum = summarizeRolePermissions(roleDef)
                  return (
                    <div
                      key={roleDef.id}
                      onClick={() => handleAssignSingleRole(roleDef.id)}
                      className={`flex flex-col justify-between gap-1.5 rounded-lg border px-3 py-2 text-left transition cursor-pointer shadow-2xs ${
                        isAssigned ? styles.activeCard : styles.idleCard
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-extrabold leading-tight truncate">
                            {isAr ? roleDef.nameAr || roleDef.name : roleDef.name}
                          </div>
                          <div
                            className={`text-[10px] mt-0.5 truncate ${
                              isAssigned ? 'text-white/90' : 'text-slate-500'
                            }`}
                          >
                            {isAr ? roleDef.subtitleAr || roleDef.subtitle : roleDef.subtitle}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isAssigned}
                          title={isAr ? 'تفعيل / إلغاء دمج هذا الدور' : 'Ajouter / Retirer ce rôle'}
                          onChange={() => handleToggleAssignedRole(roleDef.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="h-4 w-4 rounded border-white/60 accent-sky-500 cursor-pointer shrink-0 mt-0.5"
                        />
                      </div>
                      <div
                        className={`pt-1 border-t flex items-center justify-between text-[9.5px] font-bold ${
                          isAssigned ? 'border-white/25 text-white/95' : 'border-slate-100 text-slate-600'
                        }`}
                      >
                        <span>👁️ {sum.viewScreens}</span>
                        <span>✏️ {sum.editScreens}</span>
                        <span>🗑️ {sum.deleteScreens}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {/* Card 1: Identité & Connexion */}
              <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <KeyRound className="h-3.5 w-3.5 text-sky-600" />
                    <span>Identité &amp; Connexion</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-extrabold uppercase">
                    {posType}
                  </span>
                </div>

                <div className="p-3.5 space-y-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-slate-700">Utilisateur (Code / Login) :</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-white border border-sky-400 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <label className="text-[11px] font-semibold text-slate-700">Mot de Passe :</label>
                        {hasSavedPassword && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                            Actif
                          </span>
                        )}
                      </div>
                      <NoSavePasswordInput
                        name="salges_edit_key_a"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={hasSavedPassword ? '•••• (modifier)' : 'Nouveau mot de passe'}
                        className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-700">Vérification :</label>
                      <NoSavePasswordInput
                        name="salges_edit_key_b"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirmer"
                        className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">Client Type par défaut :</label>
                      <Link href="/admin/finance/types-clients" className="text-[10px] font-semibold text-sky-700 hover:underline">Gérer ↗</Link>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={clientTypeDefault}
                        onChange={(e) => setClientTypeDefault(e.target.value)}
                        className="flex-1 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                      >
                        <option value="">(Tous types)</option>
                        {liveClientTypeOptions.map((ct) => {
                          const found = liveClientTypes.find((t) => (t.code || t.nom) === ct)
                          return (
                            <option key={ct} value={ct}>
                              {found ? found.nom : ct}
                            </option>
                          )
                        })}
                        {clientTypeDefault && !liveClientTypeOptions.includes(clientTypeDefault) && (
                          <option value={clientTypeDefault}>{clientTypeDefault}</option>
                        )}
                      </select>
                      <button
                        type="button"
                        onClick={() => toast.success(`Type client par défaut: ${clientTypeDefault || 'Tous types'}`)}
                        className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-md text-[11px] font-bold cursor-pointer"
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => setClientTypeDefault('')}
                        title="Réinitialiser à Tous types"
                        className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-md text-[11px] font-bold cursor-pointer"
                      >
                        *
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-slate-700">Agence CMDS :</label>
                    <select
                      value={agencyCmds}
                      onChange={(e) => setAgencyCmds(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="">(Sélectionner)</option>
                      {liveAgenciesOptions.map((ag: string) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Card 2: Plafonds, Quotas & Terminal POS */}
              <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 font-bold text-slate-800">
                  Plafonds, Quotas &amp; Terminal POS
                </div>

                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700 block">
                        Plafond (Transfert Stock) :
                      </label>
                      <span className="text-[10px] text-slate-400">-1 = Illimité</span>
                    </div>
                    <input
                      type="text"
                      value={transferLimit}
                      onChange={(e) => setTransferLimit(e.target.value)}
                      className="w-32 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-right text-slate-800 font-mono font-semibold"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-amber-800">
                      Quota Change (DH/Jour) :
                    </label>
                    <input
                      type="text"
                      value={quotaChangeLimit}
                      onChange={(e) => setQuotaChangeLimit(e.target.value)}
                      className="w-32 bg-amber-50/80 border border-amber-300 rounded-md px-2.5 py-1.5 text-xs text-right text-amber-950 font-mono font-bold"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-700">Type POS :</label>
                      <select
                        value={posType}
                        onChange={(e) => setPosType(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="VENDEUR">VENDEUR</option>
                        <option value="MAGASINIER">MAGASINIER</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-700">Badge RFID :</label>
                      <NoSavePasswordInput
                        name="salges_rfid_code"
                        value={rfid}
                        onChange={(e) => setRfid(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block">
                        Tarif par défaut (PrixType) :
                      </label>
                      <span className="text-[10px] text-slate-400">-1 = Vide / Selon fiche client</span>
                    </div>
                    <select
                      value={prixType}
                      onChange={(e) => setPrixType(e.target.value)}
                      className="w-44 bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      <option value="-1">-1 : Par défaut (Vide)</option>
                      <option value="1">1 : Tarif 1</option>
                      <option value="2">2 : Tarif 2</option>
                      <option value="3">3 : Tarif 3</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: AGENCES AUTORISÉES ================= */}
        {!showUsersListView && activeHubTab === 'agences' && (
          <div className="p-4 bg-[#f8fafc] text-xs">
            <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Building2 className="h-4 w-4 text-sky-600" />
                  <span>Agences Autorisées pour {selectedUser}</span>
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">
                    {activeAgenciesCount}/{liveAgenciesOptions.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[220px]">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={agencySearchQuery}
                      onChange={(e) => setAgencySearchQuery(e.target.value)}
                      placeholder="Filtrer les agences..."
                      className="w-full pl-8 pr-6 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-sky-500"
                    />
                    {agencySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAgencySearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectAllAgencies(true)}
                    className="px-2.5 py-1 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-bold cursor-pointer transition"
                  >
                    Tout cocher
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAllAgencies(false)}
                    className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
                  >
                    Aucun
                  </button>
                </div>
              </div>

              <div className="p-4">
                {filteredAgenciesOptions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 italic">
                    Aucune agence ne correspond à &quot;{agencySearchQuery}&quot;
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {filteredAgenciesOptions.map((ag: string) => {
                      const isChecked = Boolean(authorizedAgencies[ag])
                      return (
                        <div
                          key={ag}
                          onClick={() => toggleAgency(ag)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-md border cursor-pointer transition ${
                            isChecked
                              ? 'border-sky-300 bg-sky-50/90 text-sky-950 font-semibold shadow-2xs'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={ag}
                            checked={isChecked}
                            onChange={() => toggleAgency(ag)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-4 w-4 rounded border-slate-300 accent-[#0284c7] text-sky-600 cursor-pointer shrink-0"
                          />
                          <span className="text-[11.5px] font-mono truncate">{ag}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: AUTORISATIONS APP MOBILE ================= */}
        {!showUsersListView && activeHubTab === 'mobile' && (
          <div className="p-4 bg-[#f8fafc] text-xs space-y-3">
            <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="bg-gradient-to-r from-sky-50 to-indigo-50/70 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-sky-600" />
                  <h3 className="text-xs font-extrabold text-slate-900">Autorisations App Mobile</h3>
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">
                    {activeMobileCount}/{totalMobileCount}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[220px]">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={permSearchQuery}
                      onChange={(e) => setPermSearchQuery(e.target.value)}
                      placeholder="Rechercher permission mobile..."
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
                    title="Agence cible"
                  >
                    <option value="Toutes les agences">Toutes les agences</option>
                    {authorizedAgenciesList.map((ag: string) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSetAllMobilePerms(true)}
                    className="px-2.5 py-1 rounded border border-sky-200 bg-white hover:bg-sky-100 text-sky-800 text-[11px] font-bold cursor-pointer transition"
                  >
                    Tout cocher
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllMobilePerms(false)}
                    className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
                  >
                    Aucun
                  </button>
                </div>
              </div>

              {/* Sub-tabs for Mobile Permission Categories */}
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
                  Toutes ({activeMobileCount}/{totalMobileCount})
                </button>
                {MOBILE_PERMISSION_GROUPS.map((g) => {
                  const activeInG = g.items.filter((it) => Boolean(mobilePerms[it.key])).length
                  const isSelectedSub = mobileTab === g.id
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setMobileTab(g.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                        isSelectedSub
                          ? 'bg-[#0284c7] text-white border-[#0284c7]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                      }`}
                    >
                      {g.title} ({activeInG}/{g.items.length})
                    </button>
                  )
                })}
              </div>

              <div className="p-4 space-y-4">
                {visibleMobileGroups.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 italic">
                    Aucune permission mobile trouvée pour &quot;{permSearchQuery}&quot;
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
                            {allInGroupChecked ? 'Décocher tout' : 'Tout cocher'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {group.items.map((item) =>
                            renderPermissionRow(
                              item,
                              Boolean(mobilePerms[item.key]),
                              toggleMobile,
                              'mobile'
                            )
                          )}
                        </div>
                      </div>
                    )
                  })
                )}

                {/* PrixType */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Tarif par défaut (PrixType) :
                    </label>
                    <span className="text-[10px] text-slate-400">-1 = Vide / Selon fiche client</span>
                  </div>
                  <select
                    value={prixType}
                    onChange={(e) => setPrixType(e.target.value)}
                    className="w-44 bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-semibold text-slate-800"
                  >
                    <option value="-1">-1 : Par défaut (Vide)</option>
                    <option value="1">1 : Tarif 1</option>
                    <option value="2">2 : Tarif 2</option>
                    <option value="3">3 : Tarif 3</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: PERMISSIONS GÉNÉRALES (DESKTOP & SÉCURITÉ) ================= */}
        {!showUsersListView && activeHubTab === 'desktop' && (
          <div className="p-4 bg-[#f8fafc] text-xs space-y-3">
            <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-50 to-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-emerald-600" />
                  <h3 className="text-xs font-extrabold text-slate-900">Permissions Générales (Desktop &amp; Sécurité)</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold">
                    {activeDesktopCount}/{totalDesktopCount}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[220px]">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={permSearchQuery}
                      onChange={(e) => setPermSearchQuery(e.target.value)}
                      placeholder="Rechercher permission desktop..."
                      className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-emerald-500"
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
                  <button
                    type="button"
                    onClick={() => handleSetAllDesktopPerms(true)}
                    className="px-2.5 py-1 rounded border border-emerald-200 bg-white hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer transition"
                  >
                    Tout cocher
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllDesktopPerms(false)}
                    className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
                  >
                    Aucun
                  </button>
                </div>
              </div>

              {/* Sub-tabs for Desktop Permission Categories */}
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDesktopTab('all')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                    desktopTab === 'all'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  Toutes ({activeDesktopCount}/{totalDesktopCount})
                </button>
                {DESKTOP_PERMISSION_GROUPS.map((g) => {
                  const activeInG = g.items.filter((it) => Boolean(desktopPerms[it.key])).length
                  const isSelectedSub = desktopTab === g.id
                  const isLock = Boolean(g.isRestrictionGroup)
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setDesktopTab(g.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer inline-flex items-center gap-1 ${
                        isSelectedSub
                          ? isLock
                            ? 'bg-amber-600 text-white border-amber-700'
                            : 'bg-emerald-600 text-white border-emerald-600'
                          : isLock
                            ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                      }`}
                    >
                      {isLock && <Lock className="h-3 w-3" />}
                      <span>
                        {g.title} ({activeInG}/{g.items.length})
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="p-4 space-y-4">
                {visibleDesktopGroups.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 italic">
                    Aucune permission bureau trouvée pour &quot;{permSearchQuery}&quot;
                  </div>
                ) : (
                  visibleDesktopGroups.map((group) => {
                    const groupKeys = group.items.map((it) => it.key)
                    const activeInGroup = groupKeys.filter((k) => Boolean(desktopPerms[k])).length
                    const allInGroupChecked = groupKeys.every((k) => Boolean(desktopPerms[k]))
                    const isLockGroup = Boolean(group.isRestrictionGroup)

                    return (
                      <div
                        key={group.id}
                        className={
                          isLockGroup
                            ? 'rounded-lg border border-amber-200 bg-amber-50/50 p-3 space-y-2.5'
                            : 'space-y-2'
                        }
                      >
                        <div className="flex items-start justify-between gap-2 px-1">
                          <div>
                            <div
                              className={`flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide ${
                                isLockGroup ? 'text-amber-900' : 'text-slate-600'
                              }`}
                            >
                              {isLockGroup && <Lock className="h-3.5 w-3.5 text-amber-700" />}
                              <span>
                                {group.title} ({activeInGroup}/{group.items.length})
                              </span>
                            </div>
                            {group.subtitle && (
                              <p className="text-[10.5px] text-amber-800/90 mt-0.5">{group.subtitle}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleDesktopGroup(groupKeys)}
                            className={`text-[11px] font-bold hover:underline cursor-pointer shrink-0 ${
                              isLockGroup ? 'text-amber-800' : 'text-emerald-700 hover:text-emerald-900'
                            }`}
                          >
                            {allInGroupChecked ? 'Décocher tout' : 'Tout cocher'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {group.items.map((item) =>
                            renderPermissionRow(
                              item,
                              Boolean(desktopPerms[item.key]),
                              toggleDesktop,
                              'desktop',
                              isLockGroup
                            )
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        )}


      {/* ================= MODAL: Quota Commandes (Exact matching user screenshot) ================= */}
      {showQuotaCommandesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[840px] max-w-[96vw] h-[580px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            {/* Modal Titlebar matching Image: Quota Commandes ==> admin */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wide">
                Quota Commandes ==&gt; {selectedUser}
              </span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowQuotaCommandesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  _
                </button>
                <button
                  type="button"
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuotaCommandesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Top Toolbar matching Image: Charger tous les articles | Charger cette famille | Famille: [ ] */}
            <div className="p-3 bg-[#eef4f9] border-b border-[#cbd5e1] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLoadAllCmdArticles}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger tous les articles
              </button>

              <button
                type="button"
                onClick={handleLoadCmdFamily}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger cette famille
              </button>

              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs font-semibold text-slate-700">Famille:</span>
                <select
                  value={selectedCmdsFamily}
                  onChange={(e) => setSelectedCmdsFamily(e.target.value)}
                  className="w-48 h-7 px-2 border border-[#8faec7] bg-white rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0284c7]"
                >
                  <option value="">(Toutes les familles)</option>
                  {liveFamilyOptions.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Modal Body: DataGrid Container matching Image */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-y-scroll overflow-x-hidden win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[260px]">
                        Article
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Quota
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Consommé
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Reste
                      </th>
                      <th className="px-3 py-1.5 text-left font-semibold min-w-[100px]">
                        Erreur
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotaCmdsList.length === 0 ? (
                      /* Matching screenshot empty row with asterisk (*) */
                      <tr className="bg-white">
                        <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] font-bold text-slate-500 text-sm">
                          *
                        </td>
                        <td className="px-3 py-2 border-r border-[#cbd5e1] text-slate-400 italic" colSpan={4}>
                          Cliquez sur &quot;Charger tous les articles&quot; ou &quot;Charger cette famille&quot; pour définir les quotas
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className="w-4 h-4 inline-block border border-slate-300 rounded-2xs bg-slate-100 shadow-2xs"></span>
                        </td>
                      </tr>
                    ) : (
                      quotaCmdsList.map((item, idx) => {
                        const isSelected = selectedCmdRowIdx === idx
                        return (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedCmdRowIdx(idx)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#dcebfa] text-slate-900 font-medium'
                                : 'hover:bg-[#f0f7fd] text-slate-800'
                            }`}
                          >
                            <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-sky-800 text-[10px]">
                              {isSelected ? '▶' : ''}
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans font-bold">
                              {item.nom}
                            </td>
                            <td className="px-2 py-1 border-r border-[#cbd5e1] text-center">
                              <input
                                type="text"
                                value={item.quota}
                                onChange={(e) => {
                                  const updated = [...quotaCmdsList]
                                  updated[idx].quota = e.target.value
                                  const qVal = Number(e.target.value) || 0
                                  updated[idx].reste = qVal - item.consomme
                                  setQuotaCmdsList(updated)
                                }}
                                className="w-20 px-1 py-0.5 border border-slate-300 focus:border-[#0284c7] focus:bg-white rounded-xs text-xs font-mono text-center font-bold outline-none"
                              />
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] text-center font-mono font-bold text-slate-600">
                              {item.consomme}
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] text-center font-mono font-bold text-emerald-700">
                              {item.reste}
                            </td>
                            <td className="px-3 py-1.5 text-slate-400 font-mono text-[11px]">
                              {item.erreur || ''}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Centered "💾 Enregistrer" Button and "Réinitialiser" matching Image */}
              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-28"></div>
                <button
                  type="button"
                  onClick={handleSaveQuotaCommandes}
                  className="px-16 py-2 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white font-bold text-xs rounded-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer min-w-[240px]"
                >
                  <Save className="w-3.5 h-3.5 text-white" />
                  <span>Enregistrer</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetQuotaCommandes}
                    className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xs shadow-2xs transition cursor-pointer"
                  >
                    Réinitialiser
                  </button>
                  <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: UsersQuotas (Exact matching user screenshot) ================= */}
      {showUsersQuotasModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[780px] max-w-[96vw] h-[580px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            {/* Modal Titlebar matching Image: UsersQuotas==>admin */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wide">
                UsersQuotas==&gt;{selectedUser}
              </span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowUsersQuotasModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  _
                </button>
                <button
                  type="button"
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowUsersQuotasModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Top Toolbar matching Image: Charger tous les articles | Charger cette famille | Famille: [ ] */}
            <div className="p-3 bg-[#eef4f9] border-b border-[#cbd5e1] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLoadAllArticles}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger tous les articles
              </button>

              <button
                type="button"
                onClick={handleLoadFamily}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger cette famille
              </button>

              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs font-semibold text-slate-700">Famille:</span>
                <select
                  value={selectedQuotaFamily}
                  onChange={(e) => setSelectedQuotaFamily(e.target.value)}
                  className="w-48 h-7 px-2 border border-[#8faec7] bg-white rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0284c7]"
                >
                  <option value="">(Toutes les familles)</option>
                  {liveFamilyOptions.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Modal Body: DataGrid Container matching Image */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-y-scroll overflow-x-hidden win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[380px]">
                        Article
                      </th>
                      <th className="px-3 py-1.5 text-left font-semibold min-w-[120px]">
                        Erreur
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotaArticles.map((art, idx) => {
                      const isSelected = selectedQuotaArticleIdx === idx
                      return (
                        <tr
                          key={art.id}
                          onClick={() => setSelectedQuotaArticleIdx(idx)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#dcebfa] text-slate-900 font-bold'
                              : 'hover:bg-[#f0f7fd] text-slate-800 font-semibold'
                          }`}
                        >
                          {/* Row Indicator with ▶ */}
                          <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-sky-800 text-[10px]">
                            {isSelected ? '▶' : ''}
                          </td>
                          <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans">
                            {art.nom}
                          </td>
                          <td className="px-3 py-1.5 text-slate-400 font-mono text-[11px]">
                            {art.erreur || ''}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Centered "💾 Enregistrer" Button matching Image */}
              <div className="flex items-center justify-center pt-1 pb-1 relative">
                <button
                  type="button"
                  onClick={handleSaveUsersQuotas}
                  className="px-10 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[160px] flex items-center justify-center gap-2"
                >
                  <Save className="w-3.5 h-3.5 text-slate-700" />
                  <span>Enregistrer</span>
                </button>
                {/* Resize grip */}
                <div className="absolute right-0 bottom-0 text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: UsersClientsTypes (Exact matching user screenshot) ================= */}
      {showUsersClientTypesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[500px] max-w-[95vw] h-[520px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            {/* Modal Titlebar */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wide">UsersClientsTypes</span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowUsersClientTypesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  _
                </button>
                <button
                  type="button"
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowUsersClientTypesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: Checkbox List Container */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs p-1.5 overflow-y-scroll win-scrollbar shadow-inner flex flex-col">
                {usersClientTypes.map((typeItem, idx) => {
                  const isSelected = selectedClientTypeIdx === idx
                  return (
                    <div
                      key={typeItem.id}
                      onClick={() => setSelectedClientTypeIdx(idx)}
                      className={`flex items-center gap-2.5 py-1 px-2 rounded-2xs cursor-pointer select-none transition ${
                        isSelected
                          ? 'bg-[#0078d7] text-white font-bold'
                          : 'hover:bg-[#f0f7fd] text-slate-800 font-semibold'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={typeItem.acces}
                        onChange={(e) => {
                          e.stopPropagation()
                          toggleClientTypeAuth(typeItem.id)
                        }}
                        className={`w-4 h-4 rounded-xs cursor-pointer ${
                          isSelected ? 'accent-white' : 'border-slate-400 text-sky-600 focus:ring-0'
                        }`}
                      />
                      <span className={`text-xs ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                        {formatUserClientTypeNom(typeItem.nom, isAr)}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Bottom Centered "✓ OK" Button matching Image */}
              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={handleSaveUsersClientTypes}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                {/* Resize grip */}
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: UsersCaisses (Banques - Exact matching user screenshot) ================= */}
      {showUsersBanquesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[480px] max-w-[95vw] h-[500px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            {/* Modal Titlebar */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wide">UsersCaisses</span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowUsersBanquesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  _
                </button>
                <button
                  type="button"
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowUsersBanquesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: Checkbox List Container */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs p-3 overflow-y-scroll win-scrollbar shadow-inner flex flex-col gap-1.5">
                {usersBanques.map((banque) => (
                  <div
                    key={banque.id}
                    onClick={() => toggleBanqueAuth(banque.id)}
                    className="flex items-center gap-2.5 py-1 px-1.5 hover:bg-[#f0f7fd] rounded-xs cursor-pointer select-none transition"
                  >
                    <input
                      type="checkbox"
                      checked={banque.acces}
                      onChange={(e) => {
                        e.stopPropagation()
                        toggleBanqueAuth(banque.id)
                      }}
                      className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">{banque.nom}</span>
                  </div>
                ))}
              </div>

              {/* Bottom Centered "✓ OK" Button matching Image */}
              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={handleSaveUsersBanques}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                {/* Resize grip */}
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: UsersCaisses (Exact matching user screenshot) ================= */}
      {showUsersCaissesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[660px] max-w-[95vw] h-[480px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            {/* Modal Titlebar */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wide">UsersCaisses</span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowUsersCaissesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  _
                </button>
                <button
                  type="button"
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowUsersCaissesModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: DataGrid Container */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-y-scroll overflow-x-hidden win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-20 border-r border-[#cbd5e1] px-2 py-1.5 text-center font-semibold">
                        Accès
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[200px]">
                        Caisse
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[150px]">
                        Réception seulement
                      </th>
                      <th className="px-3 py-1.5 text-center font-semibold min-w-[150px]">
                        envoi seulement
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {usersCaisses.map((caisse, idx) => {
                      const isSelected = selectedCaisseIdx === idx
                      return (
                        <tr
                          key={caisse.id}
                          onClick={() => setSelectedCaisseIdx(idx)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#dcebfa] text-slate-900 font-medium'
                              : 'hover:bg-[#f0f7fd] text-slate-800'
                          }`}
                        >
                          {/* Column 1: Accès */}
                          <td className="w-20 border-r border-[#cbd5e1] p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.acces}
                              onChange={(e) => {
                                const updated = [...usersCaisses]
                                updated[idx].acces = e.target.checked
                                setUsersCaisses(updated)
                              }}
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>

                          {/* Column 2: Caisse Name */}
                          <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans">
                            {caisse.nom}
                          </td>

                          {/* Column 3: Réception seulement */}
                          <td className="border-r border-[#cbd5e1] p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.receptionSeulement}
                              onChange={(e) => {
                                const updated = [...usersCaisses]
                                updated[idx].receptionSeulement = e.target.checked
                                setUsersCaisses(updated)
                              }}
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>

                          {/* Column 4: envoi seulement */}
                          <td className="p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.envoiSeulement}
                              onChange={(e) => {
                                const updated = [...usersCaisses]
                                updated[idx].envoiSeulement = e.target.checked
                                setUsersCaisses(updated)
                              }}
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Centered "✓ OK" Button matching Image */}
              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={handleSaveUsersCaisses}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                {/* Resize grip */}
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* Bottom Action Button */}
        {!showUsersListView && activeHubTab !== 'new' && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
              <span>
                Profil en cours d&apos;édition : <strong className="text-slate-900">{selectedUser}</strong>
              </span>
              <span className="text-slate-300">•</span>
              <span>
                {activeAgenciesCount} agence(s) · {activeMobileCount} mobile · {activeDesktopCount} desktop
              </span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-w-[220px] px-6 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white rounded-md shadow-xs text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Enregistrer Profil &amp; Autorisations</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function EditUserDesktopPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-slate-500">Chargement...</div>}>
      <EditUserContent />
    </Suspense>
  )
}

