import type { SystemUser } from '@/lib/user-agencies'

export type UsersHubTab = 'profil' | 'agences' | 'mobile' | 'desktop' | 'menus' | 'new'

export type RoleTemplateId =
  | 'VENDEUR_GROS'
  | 'VENDEUR_DETAIL'
  | 'MAGASINIER'
  | 'COMPTABLE'
  | 'ADMIN'

export type PermissionModalTarget =
  | 'usersQuotas'
  | 'quotaCmds'
  | 'caisses'
  | 'banques'
  | 'clientTypes'

export interface PermissionOptionItem {
  key: string
  label: string
  desc: string
  hasSearch?: boolean
  searchLabel?: string
  modalTarget?: PermissionModalTarget
  isRestriction?: boolean
  badge?: string
}

export interface PermissionGroup {
  id: string
  title: string
  subtitle?: string
  isRestrictionGroup?: boolean
  items: PermissionOptionItem[]
}

export interface CaisseAuthItem {
  id: string
  nom: string
  acces: boolean
  receptionSeulement: boolean
  envoiSeulement: boolean
}

export interface BanqueAuthItem {
  id: string
  nom: string
  acces: boolean
}

export interface ClientTypeAuthItem {
  id: string
  nom: string
  acces: boolean
}

export interface QuotaCommandeItem {
  id: string
  nom: string
  famille: string
  quota: string | number
  consomme: number
  reste: string | number
  erreur: string
}

export interface QuotaArticleItem {
  id: string
  nom: string
  famille: string
  erreur: string
}

export interface RoleTemplatePreset {
  clientTypeDefault: string
  posType: string
  prixType: string
  transferLimit: string
  quotaChangeLimit: string
  mobilePerms: Record<string, boolean>
  desktopPerms: Record<string, boolean>
  allowAllMenus: boolean
  menuRoleKey: 'admin' | 'magasinier' | 'comptable' | 'vendeur_pda'
  toastMessage: string
}

export const USERS_STORAGE_KEY = 'salges_users_list'

export const FALLBACK_CLIENT_TYPE_OPTIONS: string[] = ['DETAIL', 'GROS', 'DEMI_GROS']

export const FALLBACK_FAMILY_OPTIONS: string[] = [
  'LAIT',
  'YAOURT',
  'YAOURT BOISSON',
  'FROMAGE',
  'DESSERT',
  'BEURRE',
  'ENFANTS',
  'EMBALLAGES',
]

export const DEFAULT_MOBILE_PERMS: Record<string, boolean> = {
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

export const DEFAULT_DESKTOP_PERMS: Record<string, boolean> = {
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
}

export const MOBILE_PERMISSION_GROUPS: PermissionGroup[] = [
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

export const DESKTOP_PERMISSION_GROUPS: PermissionGroup[] = [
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

export const ROLE_TEMPLATE_CARDS: {
  id: RoleTemplateId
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

export const DEFAULT_QUOTA_ARTICLES: QuotaArticleItem[] = [
  { id: '1', nom: '1010  LP SALIM ELO 47CL', famille: 'LAIT', erreur: '' },
  { id: '2', nom: '1011 LAIT DEMI-ECREME 200ML', famille: 'LAIT', erreur: '' },
  { id: '3', nom: '1022 CENTRALE JIBI *24', famille: 'YAOURT', erreur: '' },
  { id: '4', nom: '1022 CENTRALE JIBI CHOCO *24', famille: 'YAOURT', erreur: '' },
  { id: '5', nom: '1023 CENTRALE JIBI FRAISE *24', famille: 'YAOURT', erreur: '' },
  { id: '6', nom: '1024 MOUFID JIBI PECHE ABRICOT', famille: 'YAOURT', erreur: '' },
  { id: '7', nom: '1030 LAIT DE CROISSANCE  500ML', famille: 'LAIT', erreur: '' },
  { id: '8', nom: '1040  SALIM 1L  ENTIER', famille: 'LAIT', erreur: '' },
  { id: '9', nom: '1041 UHT ENTIER SALIM 1L SQUAR', famille: 'LAIT', erreur: '' },
  { id: '10', nom: '1050 SALIM  1/2L ENTIER', famille: 'LAIT', erreur: '' },
  { id: '11', nom: '1051 SALIM UHT ECREME 1L', famille: 'LAIT', erreur: '' },
  { id: '12', nom: '1052 SALIM UHT DEMI ECREME 1L', famille: 'LAIT', erreur: '' },
  { id: '13', nom: '1060 GERVAIS LAIT UHT ENTIER 1l', famille: 'LAIT', erreur: '' },
  { id: '14', nom: '1061 GERVAIS LAIT UHT DEMI-ECREME 1L', famille: 'LAIT', erreur: '' },
  { id: '15', nom: '1070 DANONE MAX 250G', famille: 'YAOURT', erreur: '' },
  { id: '16', nom: '1071 DANONE MAX 250G VANILLE', famille: 'YAOURT', erreur: '' },
  { id: '17', nom: '1072 DANONE MAX 440G', famille: 'YAOURT', erreur: '' },
  { id: '18', nom: '1080 DANONE A BOIRE   170 G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '19', nom: '1081 DANONE A BOIRE  170 G  FRAISE', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '20', nom: '1082 DANONE A BOIRE  170G PECHE ABRI', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '21', nom: "1090 P'TIT DANUP 130G", famille: 'YAOURT', erreur: '' },
  { id: '22', nom: "1091 PETIT DAN'UP 130G VANILLE", famille: 'YAOURT', erreur: '' },
  { id: '23', nom: '1092 DANUP BUBBLES', famille: 'YAOURT', erreur: '' },
  { id: '24', nom: '1100 ACTIMEL PROTECT   100G', famille: 'YAOURT', erreur: '' },
  { id: '25', nom: '1101 ACTIMEL PROTECT  100G GING-CITR', famille: 'YAOURT', erreur: '' },
  { id: '26', nom: '1111 DANAO  240ML', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '27', nom: '1112 DANAO 240ML  ORANGE ANANAS', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '28', nom: '1113 DANAO 240ML FRAISE ORANGE', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '29', nom: '1120 DANAO 150ML', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '30', nom: '1121 DANONE ASSIRI SACHE 700G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '31', nom: '1125  DANAO 440G  TROPICAL', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '32', nom: '1133 DANONE SACHET 200G FRAISE', famille: 'YAOURT', erreur: '' },
  { id: '33', nom: '1134 DANONE SACHET 200G', famille: 'YAOURT', erreur: '' },
  { id: '34', nom: '1141 ASSIRI 440G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '35', nom: '1142 ASSIRI AVOCAT 440G AMANDE', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '36', nom: '1143 DAN,ASSIRI 440G  PANACHE', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '37', nom: '1150 SALIM RAIB A BOIRE 440G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '38', nom: '1151 DANONE RAIBI A BOIRE BANAN 440G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '39', nom: '1152 SALIM RAIBI A BOIRE VANILLE 440G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '40', nom: '1153 SALIM RAIBI A BOIRE BANANE 440G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '41', nom: '1160 JAMILA GRENADINE 165G', famille: 'YAOURT', erreur: '' },
  { id: '42', nom: '1161 JAMILA ELOPAK 440G', famille: 'YAOURT', erreur: '' },
  { id: '43', nom: '1170 JAMILA CUP 220G', famille: 'YAOURT', erreur: '' },
  { id: '44', nom: '1180 JAMILA MINI 75G', famille: 'YAOURT', erreur: '' },
  { id: '45', nom: '1191 ASSIL 110G', famille: 'YAOURT', erreur: '' },
  { id: '46', nom: '1192 DANONE ASSIL COCO 110G', famille: 'YAOURT', erreur: '' },
  { id: '47', nom: '1193 DANONE ASSIL VANILLE 110G', famille: 'YAOURT', erreur: '' },
  { id: '48', nom: '1194 DANONE CEREALES 110G', famille: 'YAOURT', erreur: '' },
  { id: '49', nom: '1195  NATURE 110G', famille: 'YAOURT', erreur: '' },
  { id: '50', nom: '1195.1 VELOUTE 110g', famille: 'YAOURT', erreur: '' },
  { id: '51', nom: '1196 DANONE ASSIL NAT,S 105G', famille: 'YAOURT', erreur: '' },
  { id: '52', nom: '1197 DANONE VELOUTE FRAM MYRTI 110G', famille: 'YAOURT', erreur: '' },
  { id: '53', nom: '1200 DANONE 00% ANANAS-COCO 105G', famille: 'YAOURT', erreur: '' },
  { id: '54', nom: '1200 DANONE 00% NATURE 105G', famille: 'YAOURT', erreur: '' },
  { id: '55', nom: '1200 DANONE 000% CERISE 105G', famille: 'YAOURT', erreur: '' },
  { id: '56', nom: '1201 DANONE 000% POMME-KIWI', famille: 'YAOURT', erreur: '' },
  { id: '57', nom: '1210 DAN XTRA CRE DAT FRAM CRL 110G', famille: 'YAOURT', erreur: '' },
  { id: '58', nom: '1210 DANONE XTRA CREM NATU SUC 110G', famille: 'YAOURT', erreur: '' },
  { id: '59', nom: '1220 MOUFID PECHE ABRICOT 50G', famille: 'YAOURT', erreur: '' },
  { id: '60', nom: '1220 MOUFID VIT,FRAISE 50G', famille: 'YAOURT', erreur: '' },
  { id: '61', nom: '1220 MOUFID VIT,VANILLE  50g', famille: 'YAOURT', erreur: '' },
  { id: '62', nom: '1230 ACTIVIA  110G', famille: 'YAOURT', erreur: '' },
  { id: '63', nom: '1240 ACTIVIA SELECTI GRENADE FRAMBO', famille: 'YAOURT', erreur: '' },
  { id: '64', nom: '1240 ACTIVIA SELECTION', famille: 'YAOURT', erreur: '' },
  { id: '65', nom: '1250 ACTIVIA A BOIRE 240G ANA FRAIS', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '66', nom: '1250 ACTIVIA COCO 110G', famille: 'YAOURT', erreur: '' },
  { id: '67', nom: '1251 ACTIVIA A BOIRE 240G', famille: 'YAOURT BOISSON', erreur: '' },
  { id: '68', nom: '1252  FAWAKIH BLADI', famille: 'YAOURT', erreur: '' },
  { id: '69', nom: '1260 DAN VELOUTE FRUITS EXOTIQ 110 G', famille: 'YAOURT', erreur: '' },
  { id: '70', nom: '1260 DANONE VELOUTE  PISTACHE  110g', famille: 'YAOURT', erreur: '' },
  { id: '71', nom: '1260 DANONE VELOUTE  VANILLE    110g', famille: 'YAOURT', erreur: '' },
  { id: '72', nom: '1270 BEURRE  CL 2,5 Kg', famille: 'BEURRE', erreur: '' },
  { id: '73', nom: '1280 BEURRE  CL  1 Kg', famille: 'BEURRE', erreur: '' },
  { id: '74', nom: '1290 DANETTE CREME CHOC 80 G', famille: 'DESSERT', erreur: '' },
  { id: '75', nom: '1300 DANETTE FLAN CARA 80G', famille: 'DESSERT', erreur: '' },
  { id: '76', nom: '1310 DANETTE CREME DESS CARA', famille: 'DESSERT', erreur: '' },
  { id: '77', nom: '1311 DANETTE FLAN MHALABYA 80G', famille: 'DESSERT', erreur: '' },
  { id: '78', nom: '1312 DANETTE STYLE CHOCO DUBAI', famille: 'DESSERT', erreur: '' },
  { id: '79', nom: '1312.1 DANETTE TIRAMISU 80G', famille: 'DESSERT', erreur: '' },
  { id: '80', nom: '1313 DANETTE PANACOTTA', famille: 'DESSERT', erreur: '' },
  { id: '81', nom: '1319 CREME DESSERT FRAISE', famille: 'YAOURT', erreur: '' },
  { id: '82', nom: '1326 MINI DANETTE CHOCOLAT 50G', famille: 'DESSERT', erreur: '' },
  { id: '83', nom: '1327 MINI DANETTE CARAMEL 50G', famille: 'DESSERT', erreur: '' },
  { id: '84', nom: '1330 DANINO N,S 40G', famille: 'ENFANTS', erreur: '' },
  { id: '85', nom: '1340 DANINO FRAISE 40G', famille: 'ENFANTS', erreur: '' },
  { id: '86', nom: '1350 DANINO  FRAISE 80 G', famille: 'ENFANTS', erreur: '' },
  { id: '87', nom: '1360 DANINO A BOIRE FRAISE 130G', famille: 'ENFANTS', erreur: '' },
  { id: '88', nom: '1370 SALIM LBEN ELO', famille: 'YAOURT', erreur: '' },
  { id: '89', nom: '1380 SALIM LBEN SACHET 440G', famille: 'YAOURT', erreur: '' },
  { id: '90', nom: '1390 GERVAIS FROMAGE 80 GR', famille: 'FROMAGE', erreur: '' },
  { id: '91', nom: '1400 CDL  96P', famille: 'FROMAGE', erreur: '' },
  { id: '92', nom: '1401   CREMIO 96P', famille: 'FROMAGE', erreur: '' },
  { id: '93', nom: '1402 CREMIO CARRE 40P', famille: 'YAOURT', erreur: '' },
  { id: '94', nom: '1420 JEBLI 190G', famille: 'FROMAGE', erreur: '' },
  { id: '95', nom: '1421 JEBLI 190G PROMO', famille: 'FROMAGE', erreur: '' },
  { id: '96', nom: '1422 JEBLI MINI ORIGINAL 120G', famille: 'LAIT', erreur: '' },
  { id: '97', nom: '1423 GERVAIS CARRE CREMLE 8P', famille: 'YAOURT', erreur: '' },
  { id: '98', nom: '1990 PALETTE EN BOIS', famille: 'EMBALLAGES', erreur: '' },
  { id: '99', nom: '1991CASIER A LAIT VIERGE', famille: 'LAIT', erreur: '' },
  { id: '100', nom: '1992 CASIER 24 VIERGE', famille: 'EMBALLAGES', erreur: '' },
  { id: '101', nom: '1993 CASSIER PLF D40 HAUT', famille: 'EMBALLAGES', erreur: '' },
]

export const CLIENT_TYPE_DISPLAY_MAP: Record<string, { fr: string; ar: string }> = {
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

export function formatUserClientTypeNom(nom: string, isAr: boolean): string {
  const entry = CLIENT_TYPE_DISPLAY_MAP[nom]
  if (!entry) return nom
  return isAr ? entry.ar : entry.fr
}

export const DEFAULT_CLIENT_TYPES: ClientTypeAuthItem[] = [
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

export const DEFAULT_BANQUES: BanqueAuthItem[] = [
  { id: '8', nom: 'AL BARID BANK', acces: false },
  { id: '3', nom: 'ATTIJARIWAFA BANK', acces: false },
  { id: '1', nom: 'Banque Centrale', acces: false },
  { id: '4', nom: 'BMCE BANK OF AFRICA', acces: false },
  { id: '2', nom: 'BP (Banque Populaire)', acces: false },
  { id: '5', nom: 'CIH BANK', acces: false },
  { id: '6', nom: 'CREDIT AGRICOLE DU MAROC', acces: false },
  { id: '7', nom: 'SOCIETE GENERALE', acces: false },
]

export const DEFAULT_CAISSES: CaisseAuthItem[] = [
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

export function resolveInitialUsersHubTab(tab: string | null): UsersHubTab {
  if (tab === 'new') return 'new'
  if (tab === 'menus') return 'menus'
  if (tab === 'agences') return 'agences'
  if (tab === 'mobile') return 'mobile'
  if (tab === 'desktop') return 'desktop'
  return 'profil'
}

export function validatePasswordPair(
  password: string,
  confirmPassword: string
): { valid: boolean; cleanPassword: string; error?: string } {
  const cleanPass = (password || '').trim()
  const cleanConfirm = (confirmPassword || '').trim()
  if ((cleanPass || cleanConfirm) && cleanPass !== cleanConfirm) {
    return {
      valid: false,
      cleanPassword: cleanPass,
      error: 'Les mots de passe ne correspondent pas',
    }
  }
  return { valid: true, cleanPassword: cleanPass }
}

/**
 * Least-privilege safeguard: never fall back to 'admin' when assigned role list is empty.
 */
export function resolveLeastPrivilegeRoleIds(nextRoleIds: string[]): string[] {
  const cleaned = Array.from(
    new Set(
      (nextRoleIds || [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  )
  return cleaned.length > 0 ? cleaned : ['vendeur_pda']
}

export function resolveAccountSystemRole(
  roleId: string,
  posType: string
): 'admin' | 'seller' | 'operator' {
  if (roleId === 'admin' || posType === 'ADMIN') return 'admin'
  if (roleId === 'vendeur_pda' || posType === 'VENDEUR') return 'seller'
  return 'operator'
}

export function normalizeAgencySelection(
  prev: Record<string, boolean>,
  ag: string
): Record<string, boolean> {
  const nextVal = !prev[ag]
  const nextMap: Record<string, boolean> = { ...prev, [ag]: nextVal }
  const code = ag.split(':')[0]?.trim()
  if (code) {
    nextMap[code] = nextVal
  }
  return nextMap
}

export function setAllAgenciesSelection(
  prev: Record<string, boolean>,
  agencies: string[],
  allow: boolean
): Record<string, boolean> {
  const nextMap: Record<string, boolean> = { ...prev }
  agencies.forEach((ag) => {
    nextMap[ag] = allow
    const code = ag.split(':')[0]?.trim()
    if (code) {
      nextMap[code] = allow
    }
  })
  return nextMap
}

export function setAllPermissionsFlag(
  prev: Record<string, boolean>,
  allow: boolean
): Record<string, boolean> {
  const next: Record<string, boolean> = { ...prev }
  Object.keys(next).forEach((k) => {
    next[k] = allow
  })
  return next
}

export function togglePermissionGroupFlags(
  prev: Record<string, boolean>,
  keys: string[]
): Record<string, boolean> {
  const allActive = keys.every((k) => Boolean(prev[k]))
  const next: Record<string, boolean> = { ...prev }
  keys.forEach((k) => {
    next[k] = !allActive
  })
  return next
}

export function filterPermissionGroups(
  groups: PermissionGroup[],
  query: string,
  activeSubTab: string
): PermissionGroup[] {
  const normalizedQuery = (query || '').trim().toLowerCase()
  const filtered = groups
    .map((group) => {
      if (!normalizedQuery) return group
      if (group.title.toLowerCase().includes(normalizedQuery)) return group
      return {
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(normalizedQuery) ||
            item.desc.toLowerCase().includes(normalizedQuery) ||
            item.key.toLowerCase().includes(normalizedQuery)
        ),
      }
    })
    .filter((group) => group.items.length > 0)

  if (normalizedQuery || activeSubTab === 'all') {
    return filtered
  }
  return filtered.filter((g) => g.id === activeSubTab)
}

export function sortUsersForAdmin(users: SystemUser[]): SystemUser[] {
  return users.slice().sort((a, b) => {
    if (a.username.toLowerCase() === 'admin') return -1
    if (b.username.toLowerCase() === 'admin') return 1
    return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' })
  })
}

export function filterUsersTable(
  sortedUsers: SystemUser[],
  query: string,
  roleFilter: string
): SystemUser[] {
  const q = (query || '').trim().toLowerCase()
  return sortedUsers.filter((u) => {
    const uType = String(u.type || '').toUpperCase()
    if (roleFilter !== 'ALL' && uType !== roleFilter) return false
    if (!q) return true
    return (
      u.username.toLowerCase().includes(q) ||
      String(u.fullName || '').toLowerCase().includes(q) ||
      uType.toLowerCase().includes(q) ||
      String(u.defaultAgency || '').toLowerCase().includes(q)
    )
  })
}

export function findUserDuplicates(
  usersList: SystemUser[],
  rawUsername: string,
  selectedAgencies: string[],
  getAgenciesMap: (username: string) => Record<string, boolean>
): {
  cleanUsername: string
  globalDuplicate: SystemUser | null
  companyDuplicate: SystemUser | null
} {
  const cleanUsername = (rawUsername || '').trim()
  const lower = cleanUsername.toLowerCase()
  if (!lower) {
    return { cleanUsername, globalDuplicate: null, companyDuplicate: null }
  }

  const globalDuplicate =
    usersList.find((u) => u.username.toLowerCase() === lower) || null

  const companyDuplicate =
    usersList.find((u) => {
      if (u.username.toLowerCase() !== lower) return false
      const uAgMap = getAgenciesMap(u.username)
      return selectedAgencies.some((ag) => Boolean(uAgMap[ag]) || u.defaultAgency === ag)
    }) || null

  return { cleanUsername, globalDuplicate, companyDuplicate }
}

export function buildQuotaCommandesFromArticles(
  articles: QuotaArticleItem[],
  familyFilter?: string
): QuotaCommandeItem[] {
  const source = familyFilter
    ? articles.filter((a) => a.famille === familyFilter)
    : articles
  return source.map((a) => ({
    id: a.id,
    nom: a.nom,
    famille: a.famille,
    quota: '0',
    consomme: 0,
    reste: '0',
    erreur: '',
  }))
}

export function recomputeQuotaCommandeRow(
  row: QuotaCommandeItem,
  nextQuota: string
): QuotaCommandeItem {
  const qVal = Number(nextQuota) || 0
  return {
    ...row,
    quota: nextQuota,
    reste: qVal - row.consomme,
  }
}

export function getRoleTemplatePreset(templateId: RoleTemplateId): RoleTemplatePreset {
  if (templateId === 'VENDEUR_GROS') {
    return {
      clientTypeDefault: 'GROS',
      posType: 'VENDEUR',
      prixType: '2',
      transferLimit: '25000',
      quotaChangeLimit: '500',
      allowAllMenus: false,
      menuRoleKey: 'vendeur_pda',
      toastMessage:
        'Modèle [Vendeur Gros] appliqué automatiquement (16 permissions Mobile + Quota Change 500 DH)',
      mobilePerms: {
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
      },
      desktopPerms: {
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
      },
    }
  }

  if (templateId === 'VENDEUR_DETAIL') {
    return {
      clientTypeDefault: 'DETAIL',
      posType: 'VENDEUR',
      prixType: '1',
      transferLimit: '10000',
      quotaChangeLimit: '200',
      allowAllMenus: false,
      menuRoleKey: 'vendeur_pda',
      toastMessage:
        'Modèle [Vendeur Détail] appliqué automatiquement (Espèce uniquement + Blocage Supp.Ticket + Change 200 DH)',
      mobilePerms: {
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
      },
      desktopPerms: {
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
      },
    }
  }

  if (templateId === 'MAGASINIER') {
    return {
      clientTypeDefault: '',
      posType: 'MAGASINIER',
      prixType: '-1',
      transferLimit: '-1',
      quotaChangeLimit: '2500',
      allowAllMenus: false,
      menuRoleKey: 'magasinier',
      toastMessage:
        'Modèle [Magasinier] appliqué automatiquement (Validation chargement + Transferts + Inventaire)',
      mobilePerms: {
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
      },
      desktopPerms: {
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
      },
    }
  }

  if (templateId === 'COMPTABLE') {
    return {
      clientTypeDefault: '',
      posType: 'ADMIN',
      prixType: '-1',
      transferLimit: '0',
      quotaChangeLimit: '0',
      allowAllMenus: false,
      menuRoleKey: 'comptable',
      toastMessage:
        'Modèle [Comptable] appliqué automatiquement (Caisses + Banques + Chèques + Lettrage)',
      mobilePerms: {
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
      },
      desktopPerms: {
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
      },
    }
  }

  return {
    clientTypeDefault: '',
    posType: 'ADMIN',
    prixType: '-1',
    transferLimit: '-1',
    quotaChangeLimit: '9999',
    allowAllMenus: true,
    menuRoleKey: 'admin',
    toastMessage: 'Modèle [Admin Complet] appliqué intégralement',
    mobilePerms: {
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
    },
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
  }
}
