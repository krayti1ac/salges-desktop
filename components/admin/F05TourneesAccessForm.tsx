'use client'
import {
  getAgenciesTable,
  saveAgenciesTableAsync,
  isAgencyForSales,
  getSalesTourneeAgencies,
  type AgenceRecord,
} from '@/lib/user-agencies'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Code,
  X,
  Search,
  Check,
  AlertTriangle,
  Info,
  Truck,
  User,
  MapPin,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  T04_CHAUFFEURS_CATALOG,
  type T04ChauffeurItem,
} from '@/lib/msAccessCommandesTourneesEngine'
import { getVendeursList, type VendeurRecord } from '@/lib/master-dropdowns'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'

// ============================================================================
// STYLES MS ACCESS 2003 FIDÈLES (Sunken, Raised, Titlebar)
// ============================================================================
const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.1)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const accessSunkenBoxStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderTop: '1px solid #7f9db9',
  borderLeft: '1px solid #7f9db9',
  borderRight: '1px solid #dcdcdc',
  borderBottom: '1px solid #dcdcdc',
  fontFamily: 'Tahoma, Arial, sans-serif',
}

export interface T05TourneeFull {
  codeTournee: string // PK ex: "N1002"
  tournee: string // Libellé tournée
  codeSecteur: string // Secteur assigné
  codeChauffeur: string // Chauffeur
  codeVehicule: string // Véhicule
  facturer: boolean // A Facturer Oui/Non
  infChauffeurs: boolean // Informations Concernant Chauffeur
  infVehicule: boolean // Informations Concernant Véhicule
  typeTrn: 'N' | 'G' | 'S' // Tarif Normal / Grossiste / Spécial
  groupe: string // Groupe ex: DAF
  genre: string // Genre ex: 1.N
  partage: boolean
  codeAid1: string
  codeAid2: string
  infAid1: boolean
  infAid2: boolean
  afichtarticle: boolean // Affiche tout les articles
  sanspromo: boolean // Sans promo
  codeSusp: boolean // Suspendu
  tauxChangeL: number
}

// ============================================================================
// LISTE COMPLÈTE DES 21 TOURNÉES RÉELLES EXTRAITES DE LA CAPTURE 2
// ============================================================================
export const SEED_T05_TOURNEES: T05TourneeFull[] = [
  {
    codeTournee: 'M1013',
    tournee: 'AIN ZOURA',
    codeSecteur: 'AIN ZOURA',
    codeChauffeur: '115:ZIDAN MOHAMED',
    codeVehicule: '18501-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1001',
    tournee: 'AROUIT CENTRE',
    codeSecteur: 'AROUIT',
    codeChauffeur: '174:MOUTIA MOHAMED',
    codeVehicule: '06083-A-76',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1014',
    tournee: 'AROUIT Per02 Ouzaj',
    codeSecteur: 'AROUIT PER',
    codeChauffeur: '267:AGHDOUBE MOHAMED',
    codeVehicule: '29140-B-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1007',
    tournee: 'HASSI-BERKANE',
    codeSecteur: 'HASSI BERKANE',
    codeChauffeur: '117:DEHBI MOHAMED',
    codeVehicule: '70950B8',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1008',
    tournee: 'IGONAF& Teraka3 Per & Imasouadan&ti',
    codeSecteur: 'YLK / LKL02.TERRAKAA+NADOR',
    codeChauffeur: '256:MOHAMED AMINE AGH',
    codeVehicule: '44821-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    // Tournée affichée sur la Capture 1 exacte
    codeTournee: 'N1002',
    tournee: 'NADOR CENTRE  1 ABD',
    codeSecteur: 'NADOR CENTRE  2',
    codeChauffeur: '027:ABDELAILAH BOUKATCHA',
    codeVehicule: '22231 A 50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N', // Tarif Normal
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1003',
    tournee: 'NADOR CENTRE  2  ISM',
    codeSecteur: 'NADOR CENTRE 1',
    codeChauffeur: '082:ISSAM DAFOUNE',
    codeVehicule: '72110-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1009',
    tournee: 'NADOR ICHOMAY',
    codeSecteur: 'NADOR ICHOMAY',
    codeChauffeur: '262:ALI IDAHRI',
    codeVehicule: '33410-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1010',
    tournee: 'NADOR MATAR',
    codeSecteur: 'NADOR MATAR',
    codeChauffeur: '309:FATH ABDELKADER',
    codeVehicule: '55109-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1011',
    tournee: 'Nador TAOUIMA&OLAD LAHCEN',
    codeSecteur: 'TAOUIMA',
    codeChauffeur: '117:DEHBI MOHAMED',
    codeVehicule: '19240-B-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1012',
    tournee: 'ROUTE 1 DRIOUCH',
    codeSecteur: 'DRIOUCH',
    codeChauffeur: '110:KHERCHI MOHAMED',
    codeVehicule: '61204-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1015',
    tournee: 'ROUTE 2 MIDAR / TAFARSIT',
    codeSecteur: 'MIDAR / TAFARSIT',
    codeChauffeur: '315:EL GOUMRI RACHID',
    codeVehicule: '40912-B-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1016',
    tournee: 'ROUTE 3 BENTAIB',
    codeSecteur: 'BENTAIB',
    codeChauffeur: '105:SAID KENCHOUR',
    codeVehicule: '44821-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1006',
    tournee: 'ROUTE 4 KASSITA / AKNOUL',
    codeSecteur: 'KASSITA / AKNOUL',
    codeChauffeur: 'AFKIR DRISS',
    codeVehicule: '52100-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1017',
    tournee: 'ROUTE 5 DARKABDANI /DRIOUCH PER',
    codeSecteur: 'DARKABDANI',
    codeChauffeur: '282:MOHAMED ACHTATOU',
    codeVehicule: '38100-B-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1018',
    tournee: 'SELOUAN CENTRE',
    codeSecteur: 'SELOUAN',
    codeChauffeur: '041:KAMAL FAYAD',
    codeVehicule: '11802-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1019',
    tournee: 'SELOUAN PER +TOURIRT BOUSATA',
    codeSecteur: 'SELOUAN PER',
    codeChauffeur: '198:BERKANI ISSAM',
    codeVehicule: '24900-B-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'N1020',
    tournee: 'TIZTOUTINE /AROUIT PER01',
    codeSecteur: 'TIZTOUTINE',
    codeChauffeur: '115:ZIDAN MOHAMED',
    codeVehicule: '18501-A-50',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'N',
    groupe: 'DAF',
    genre: '1.N',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'G1001',
    tournee: 'G.BOUYAFAR',
    codeSecteur: 'HAS / HAS01. BOUYZAZAN / BOUYAFAR',
    codeChauffeur: 'KARIM BOUYAFAR',
    codeVehicule: 'CAMION-G01',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'G', // Grossiste
    groupe: 'GROSSISTE',
    genre: '2.G',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: true,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'G1002',
    tournee: 'MASSIS.RRAMI BENI ENSAR',
    codeSecteur: 'YAF / YAF01 BENI ENZAR, PER',
    codeChauffeur: 'VENTE',
    codeVehicule: 'CAMION-G02',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'G', // Grossiste
    groupe: 'GROSSISTE',
    genre: '2.G',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: true,
    codeSusp: false,
    tauxChangeL: 0,
  },
  {
    codeTournee: 'S1001',
    tournee: 'BOUYARZRENE',
    codeSecteur: 'BOUYARZRENE',
    codeChauffeur: 'Autres',
    codeVehicule: 'CAMION-S01',
    facturer: true,
    infChauffeurs: true,
    infVehicule: true,
    typeTrn: 'S', // Spécial
    groupe: 'SPECIAL',
    genre: '3.S',
    partage: false,
    codeAid1: '',
    codeAid2: '',
    infAid1: false,
    infAid2: false,
    afichtarticle: false,
    sanspromo: false,
    codeSusp: false,
    tauxChangeL: 0,
  },
]

// ============================================================================
// LISTE DES 14 SECTEURS EXTRAITE DE LA CAPTURE 3 (Onglet Secteurs)
// ============================================================================
export const SEED_SECTEURS_CATALOG: string[] = [
  'HAS / HAS01. BOUYZAZAN / BOUYAFAR',
  'HAS / HAS02.JAADAR / IKSANE',
  'HAS / HAS03.BENISIDAL / AFRA',
  'YAF / YAF01 BENI ENZAR, PER',
  'YAF / YAF02.BENI ENZAR CENT',
  'YAF / YAF03. ZEGANGAN,1',
  'YKD / KDR01.OLAD BOUTAIB',
  'YKD / KDR02. ISAKAJN',
  'YKD / KDR03. BARRAKA',
  'YLK / LKL01. ZAIO',
  'YLK / LKL02.TERRAKAA+NADOR',
  'YLK / LKL03.BENI CHIKER & FARKHANA',
  'YLK / LKL04.BOUARG',
  'YLK / LKL05. AARRID',
  'NADOR CENTRE  2',
  'NADOR CENTRE 1',
  'AROUIT',
  'AIN ZOURA',
  'DRIOUCH',
  'SELOUAN',
]

// Liste des véhicules connus
export const SEED_VEHICULES_CATALOG = [
  '22231 A 50',
  '06083-A-76',
  '44821-A-50',
  '19240-B-50',
  '72110-A-50',
  '33410-A-50',
  '55109-A-50',
  '70950B8',
  '18501-A-50',
  '29140-B-50',
  '61204-A-50',
  '40912-B-50',
  '52100-A-50',
  '38100-B-50',
  '11802-A-50',
  '24900-B-50',
  'CAMION-G01',
  'CAMION-G02',
  'CAMION-S01',
]


export function agenciesToTournees(agencies: AgenceRecord[]): T05TourneeFull[] {
  const sales = agencies.filter(isAgencyForSales)
  if (sales.length === 0) return SEED_T05_TOURNEES
  return sales.map((ag) => {
    const raw = ag.nom.trim()
    const parts = raw.split(':')
    const code = parts[0]?.trim() || raw
    const nomPart = parts[1]?.trim() || raw
    const lower = raw.toLowerCase()
    const isGrossiste = lower.includes('gros') || lower.startsWith('g.')

    return {
      codeTournee: code,
      tournee: raw,
      codeSecteur: nomPart,
      codeChauffeur: raw,
      codeVehicule: '',
      facturer: true,
      infChauffeurs: true,
      infVehicule: true,
      typeTrn: isGrossiste ? ('G' as const) : ('N' as const),
      groupe: isGrossiste ? 'GROSSISTE' : 'DAF',
      genre: isGrossiste ? '2.G' : '1.N',
      partage: false,
      codeAid1: '',
      codeAid2: '',
      infAid1: false,
      infAid2: false,
      afichtarticle: false,
      sanspromo: isGrossiste,
      codeSusp: ag.active === false,
      tauxChangeL: 0,
    }
  })
}

export interface F05TourneesAccessFormProps {
  onClose?: () => void
  onSelectTourneeForOrders?: (codeTournee: string) => void
}

export function F05TourneesAccessForm({
  onClose,
  onSelectTourneeForOrders,
}: F05TourneesAccessFormProps) {
  // Liste des tournées en mémoire
  const [tourneesList, setTourneesList] = useState<T05TourneeFull[]>(() => agenciesToTournees(getAgenciesTable()))

  React.useEffect(() => {
    const sync = () => {
      const live = agenciesToTournees(getAgenciesTable())
      if (live && live.length > 0) {
        setTourneesList(live)
      }
    }
    sync()
    window.addEventListener('salges_agences_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_agences_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  // Vendeurs issus strictement de la table utilisateur
  const [vendeursList, setVendeursList] = useState<VendeurRecord[]>([])
  useEffect(() => {
    const load = () => setVendeursList(getVendeursList())
    load()
    window.addEventListener('salges_vendeurs_updated', load)
    window.addEventListener('salges_users_updated', load)
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener('salges_vendeurs_updated', load)
      window.removeEventListener('salges_users_updated', load)
      window.removeEventListener('storage', load)
    }
  }, [])
  // Index sélectionné (par défaut index 5 : NADOR CENTRE 1 ABD - N1002 de la Capture 1)
  const [selectedIndex, setSelectedIndex] = useState<number>(5)
  // Terme de recherche
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [showListView, setShowListView] = useState<boolean>(false)
  // Onglet inférieur : 'Secteurs' | 'Grossistes' | 'Susp' (Capture 3)
  const [subTab, setSubTab] = useState<'Secteurs' | 'Grossistes' | 'Susp'>('Secteurs')
  // Modal SQL
    // Filtre liste gauche : 'Toutes' | 'Normales' | 'Grossistes' | 'Susp'
  const [listFilter, setListFilter] = useState<'Toutes' | 'Normales' | 'Grossistes' | 'Susp'>('Toutes')

  // Tournée courante sélectionnée
  const currentTournee = tourneesList[selectedIndex] || tourneesList[0]

  // Liste filtrée pour la navigation à gauche (Capture 2)
  const displayedTournees = useMemo(() => {
    return tourneesList.filter((t) => {
      // Filtre catégorie
      if (listFilter === 'Normales' && t.typeTrn !== 'N') return false
      if (listFilter === 'Grossistes' && t.typeTrn !== 'G') return false
      if (listFilter === 'Susp' && !t.codeSusp) return false

      // Recherche texte
      if (!searchTerm) return true
      const term = searchTerm.toLowerCase()
      return (
        t.tournee.toLowerCase().includes(term) ||
        t.codeTournee.toLowerCase().includes(term) ||
        t.codeChauffeur.toLowerCase().includes(term) ||
        t.codeSecteur.toLowerCase().includes(term)
      )
    })
  }, [tourneesList, listFilter, searchTerm])

  // Mise à jour d'un champ de la tournée courante
  const handleUpdateCurrentField = <K extends keyof T05TourneeFull>(
    field: K,
    value: T05TourneeFull[K]
  ) => {
    setTourneesList((prev) =>
      prev.map((t, idx) => {
        if (idx !== selectedIndex) return t
        return { ...t, [field]: value }
      })
    )
  }

  // Création d'une nouvelle tournée (Bouton Nouveau ✳)
  const handleAddNewTournee = () => {
    setShowListView(false)
    const nextCode = `N10${Math.floor(25 + Math.random() * 50)}`
    const newT: T05TourneeFull = {
      codeTournee: nextCode,
      tournee: `NOUVELLE AGENCE ${nextCode}`,
      codeSecteur: SEED_SECTEURS_CATALOG[0],
      codeChauffeur: vendeursList[0]?.displayLabel || '',
      codeVehicule: SEED_VEHICULES_CATALOG[0],
      facturer: true,
      infChauffeurs: true,
      infVehicule: true,
      typeTrn: 'N',
      groupe: 'DAF',
      genre: '1.N',
      partage: false,
      codeAid1: '',
      codeAid2: '',
      infAid1: false,
      infAid2: false,
      afichtarticle: false,
      sanspromo: false,
      codeSusp: false,
      tauxChangeL: 0,
    }
    setTourneesList((prev) => [...prev, newT])
    setSelectedIndex(tourneesList.length)
    toast.success(`Nouvelle Agence ${nextCode} ajoutée !`)
  }

  // Suppression de l'agence courante
  const handleDeleteTournee = () => {
    if (tourneesList.length <= 1) {
      toast.error('Impossible de supprimer la seule agence restante.')
      return
    }
    const deletedName = currentTournee.tournee
    setTourneesList((prev) => prev.filter((_, idx) => idx !== selectedIndex))
    setSelectedIndex((prev) => Math.max(0, prev - 1))
    toast.success(`Agence "${deletedName}" supprimée avec succès.`)
  }

  // Enregistrement
  const handleSave = async () => {
    try {
      const allAg = getAgenciesTable()
      const existingIdx = allAg.findIndex(
        (a) => a.nom.toLowerCase() === currentTournee.tournee.toLowerCase() || a.nom.split(':')[0]?.trim() === currentTournee.codeTournee
      )
      if (existingIdx >= 0) {
        allAg[existingIdx] = {
          ...allAg[existingIdx],
          nom: currentTournee.tournee,
          active: !currentTournee.codeSusp,
          agencyType: 'camion',
          isAchat: false,
          isDepot: false,
        }
      } else {
        allAg.push({
          id: 'ag-' + Date.now(),
          nom: currentTournee.tournee,
          ste: 'SALGES',
          minCommande: '0',
          active: !currentTournee.codeSusp,
          agencyType: 'camion',
          isAchat: false,
          isDepot: false,
        })
      }
      await saveAgenciesTableAsync(allAg)
      toast.success(`Agence [${currentTournee.tournee}] enregistrée dans le référentiel des agences !`)
    } catch {
      toast.error('Erreur lors de la sauvegarde dans le tableau des agences.')
    }
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = tourneesList.map((t) => ({
      CodeAgence: t.codeTournee,
      Agence: t.tournee,
      CodeSecteur: t.codeSecteur,
      CodeChauffeur: t.codeChauffeur,
      CodeVehicule: t.codeVehicule,
      Facturer: t.facturer ? 'Oui' : 'Non',
      InfChauffeurs: t.infChauffeurs ? 'Oui' : 'Non',
      InfVehicule: t.infVehicule ? 'Oui' : 'Non',
      TypeTrn: t.typeTrn,
      GROUPE: t.groupe,
      GENRE: t.genre,
      afichtarticle: t.afichtarticle ? 'Oui' : 'Non',
      CodeSusp: t.codeSusp ? 'Oui' : 'Non',
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'T05_Agences')
    XLSX.writeFile(wb, `T05_Agences_Export_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success('Répertoire des agences exporté en Excel !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#ece9d8] border-2 border-white shadow-xl select-none min-h-[660px]">
      {/* ======================================================================================== */}
      {/* BARRE DE TITRE MS ACCESS : F05 Agences                                                   */}
      {/* ======================================================================================== */}
      <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
            田
          </span>
          <span>Référentiel des Agences &amp; Véhicules</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
          >
            ×
          </button>
        </div>
      </div>

      {/* ======================================================================================== */}
      {/* BANNIÈRE BLEUE MS ACCESS : Agences (Capture 1 Exacte)                                   */}
      {/* ======================================================================================== */}
      <div className="bg-[#0000ff] text-white px-4 py-2 border-b-2 border-[#000080] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1
            className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
            style={{ fontFamily: 'Arial, sans-serif' }}
          >
            Agences
          </h1>
          <span className="text-xs bg-blue-900/60 px-2 py-0.5 rounded text-blue-200 border border-blue-400/40">
            Table source : [T05 Agences]
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddNewTournee}
            className="px-2.5 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer active:translate-y-0.5"
            style={accessRaisedBtnStyle}
          >
            <Plus className="w-3.5 h-3.5 text-blue-800" />
            <span>Nouveau</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-2.5 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer active:translate-y-0.5"
            style={accessRaisedBtnStyle}
          >
            <Save className="w-3.5 h-3.5 text-emerald-800" />
            <span>Enregistrer</span>
          </button>
          <button
            type="button"
            onClick={handleDeleteTournee}
            className="px-2.5 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer active:translate-y-0.5"
            style={accessRaisedBtnStyle}
          >
            <Trash2 className="w-3.5 h-3.5 text-red-700" />
            <span>Supprimer</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer"
            style={accessRaisedBtnStyle}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Excel</span>
          </button>

          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => setShowListView((v) => !v)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={displayedTournees.length}
          />

          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer"
            style={accessRaisedBtnStyle}
          >
            Fermer
          </button>
        </div>
      </div>

      {/* ======================================================================================== */}
      {/* CORPS PRINCIPAL : MODE LISTE (RECHERCHE) OU MODE SAISIE (FORMULAIRE [T05 Agences])       */}
      {/* ======================================================================================== */}
      <div className="flex-1 flex flex-row overflow-hidden bg-[#ece9d8]">
        {/* -------------------------------------------------------------------------------------- */}
        {/* MODE LISTE : TABLEAU DE RECHERCHE DES AGENCES / TOURNÉES                               */}
        {/* -------------------------------------------------------------------------------------- */}
        {showListView && (
        <div className="flex-1 flex flex-col bg-[#e0f8e0]">
          {/* Barre de recherche rapide */}
          <div className="p-2 bg-[#ece9d8] border-b border-[#808080] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-600 ml-1" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrer agence, code ou vendeur..."
              className="flex-1 max-w-md px-2 py-1 text-xs text-black focus:outline-none"
              style={accessSunkenBoxStyle}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-xs text-slate-500 hover:text-black px-1 cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          {/* En-tête des colonnes : Code | Agence | Vendeur | Secteur | Véhicule */}
          <div className="bg-[#b0e8b0] border-b-2 border-slate-500 flex text-xs font-black text-blue-900 select-none">
            <div className="w-[14%] px-2 py-1.5 border-r border-slate-400">Code</div>
            <div className="w-[34%] px-2 py-1.5 border-r border-slate-400">Agence</div>
            <div className="w-[22%] px-2 py-1.5 border-r border-slate-400">Vendeur</div>
            <div className="w-[16%] px-2 py-1.5 border-r border-slate-400">Secteur</div>
            <div className="w-[14%] px-2 py-1.5">Véhicule</div>
          </div>

          {/* Liste déroulante des agences */}
          <div className="flex-1 overflow-y-auto bg-[#d6eed6] text-xs font-bold font-mono">
            {displayedTournees.map((t) => {
              const originalIndex = tourneesList.findIndex((item) => item.codeTournee === t.codeTournee)
              const isSelected = originalIndex === selectedIndex

              return (
                <div
                  key={t.codeTournee}
                  onClick={() => {
                    setSelectedIndex(originalIndex)
                    setShowListView(false)
                  }}
                  className={`flex items-center cursor-pointer border-b border-[#a8d8a8] select-none transition-colors ${
                    isSelected
                      ? 'bg-black text-[#ffff00]'
                      : 'text-blue-900 hover:bg-[#bce4bc]'
                  }`}
                  style={{ minHeight: '26px' }}
                >
                  <div className="w-[14%] px-2 py-1 truncate border-r border-[#a8d8a8]/50">
                    {t.codeTournee}
                  </div>
                  <div className="w-[34%] px-2 py-1 truncate border-r border-[#a8d8a8]/50">
                    {t.tournee}
                  </div>
                  <div className="w-[22%] px-2 py-1 truncate border-r border-[#a8d8a8]/50">
                    {t.codeChauffeur}
                  </div>
                  <div className="w-[16%] px-2 py-1 truncate border-r border-[#a8d8a8]/50">
                    {t.codeSecteur || '—'}
                  </div>
                  <div className="w-[14%] px-2 py-1 truncate">
                    {t.codeVehicule || '—'}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Compteur et statut bas */}
          <div className="bg-[#ece9d8] border-t border-slate-400 px-3 py-1.5 text-[11px] font-bold text-slate-700 flex items-center justify-between">
            <span>Total : {displayedTournees.length} agences</span>
            <span className="text-blue-950">
              Code sélectionné : <span className="text-red-700">{currentTournee.codeTournee}</span>
            </span>
          </div>
        </div>
        )}

        {/* -------------------------------------------------------------------------------------- */}
        {/* MODE SAISIE : FORMULAIRE ÉDITION DÉTAILS [T05 Agences]                                 */}
        {/* -------------------------------------------------------------------------------------- */}
        {!showListView && (
        <div className="flex-1 flex flex-col p-4 overflow-y-auto bg-[#c0c0c0]" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
          <div className="bg-[#c0c0c0] max-w-[700px] space-y-3">
            {/* 1. Ligne CodeAgence (Champ rouge enfoncé comme sur Capture 1) */}
            <div className="flex items-center">
              <label className="w-28 text-right font-bold text-xs text-black pr-3">
                CodeAgence:
              </label>
              <div
                className="w-36 px-2 py-0.5 text-xs font-bold text-[#800000] bg-white select-text"
                style={accessSunkenBoxStyle}
              >
                {currentTournee.codeTournee}
              </div>
            </div>

            {/* 2. Ligne Agence & GROUPE */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center flex-1">
                <label className="w-28 text-right font-bold text-xs text-black pr-3">
                  Agence:
                </label>
                <input
                  type="text"
                  value={currentTournee.tournee}
                  onChange={(e) => handleUpdateCurrentField('tournee', e.target.value)}
                  className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none"
                  style={accessSunkenBoxStyle}
                />
              </div>

              <div className="flex items-center w-56">
                <label className="w-20 text-right font-bold text-xs text-black pr-2">
                  GROUPE:
                </label>
                <input
                  type="text"
                  value={currentTournee.groupe}
                  onChange={(e) => handleUpdateCurrentField('groupe', e.target.value)}
                  className="w-32 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none"
                  style={accessSunkenBoxStyle}
                />
              </div>
            </div>

            {/* 3. Ligne Secteur & GENRE */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center flex-1">
                <label className="w-28 text-right font-bold text-xs text-black pr-3">
                  Secteur:
                </label>
                <select
                  value={currentTournee.codeSecteur}
                  onChange={(e) => handleUpdateCurrentField('codeSecteur', e.target.value)}
                  className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                  style={accessSunkenBoxStyle}
                >
                  <option value={currentTournee.codeSecteur}>{currentTournee.codeSecteur}</option>
                  {SEED_SECTEURS_CATALOG.filter((s) => s !== currentTournee.codeSecteur).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center w-56">
                <label className="w-20 text-right font-bold text-xs text-black pr-2">
                  GENRE:
                </label>
                <select
                  value={currentTournee.genre}
                  onChange={(e) => handleUpdateCurrentField('genre', e.target.value)}
                  className="w-32 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                  style={accessSunkenBoxStyle}
                >
                  <option value="1.N">1.N</option>
                  <option value="2.G">2.G (Grossiste)</option>
                  <option value="3.S">3.S (Spécial)</option>
                </select>
              </div>
            </div>

            {/* ================================================================================== */}
            {/* CADRE "Informations Concernant La Commande" (Capture 1 Exacte)                     */}
            {/* ================================================================================== */}
            <div className="mt-4 border border-[#808080] p-4 relative bg-[#c0c0c0] pt-5">
              {/* Titre du cadre fieldset */}
              <span className="absolute -top-2.5 left-3 bg-[#c0c0c0] px-1 font-bold text-xs text-black">
                Informations Concernant La Commande
              </span>

              <div className="space-y-3">
                {/* Ligne Vendeur (Source : Table Utilisateur) */}
                <div className="flex items-center">
                  <div className="w-32 flex items-center justify-end gap-1.5 pr-3">
                    <span className="font-bold text-xs text-blue-900">Vendeur</span>
                    <input
                      type="checkbox"
                      checked={currentTournee.infChauffeurs}
                      onChange={(e) => handleUpdateCurrentField('infChauffeurs', e.target.checked)}
                      className="cursor-pointer"
                      title="Inf. Vendeur"
                    />
                  </div>
                  <select
                    value={currentTournee.codeChauffeur}
                    onChange={(e) => handleUpdateCurrentField('codeChauffeur', e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    <option value={currentTournee.codeChauffeur}>
                      {currentTournee.codeChauffeur}
                    </option>
                    {vendeursList.filter(
                      (c) => c.displayLabel !== currentTournee.codeChauffeur && c.code !== currentTournee.codeChauffeur
                    ).map((c) => (
                      <option key={c.id} value={c.displayLabel}>
                        {c.displayLabel}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Ligne Véhicule & Susp */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center flex-1">
                    <div className="w-32 flex items-center justify-end gap-1.5 pr-3">
                      <span className="font-bold text-xs text-blue-900">Véhicule:</span>
                      <input
                        type="checkbox"
                        checked={currentTournee.infVehicule}
                        onChange={(e) => handleUpdateCurrentField('infVehicule', e.target.checked)}
                        className="cursor-pointer"
                      />
                    </div>
                    <select
                      value={currentTournee.codeVehicule}
                      onChange={(e) => handleUpdateCurrentField('codeVehicule', e.target.value)}
                      className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                      style={accessSunkenBoxStyle}
                    >
                      <option value={currentTournee.codeVehicule}>
                        {currentTournee.codeVehicule}
                      </option>
                      {SEED_VEHICULES_CATALOG.filter((v) => v !== currentTournee.codeVehicule).map(
                        (v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {/* Case Susp: */}
                  <div className="flex items-center gap-1.5 w-24 justify-end">
                    <span className="font-bold text-xs text-black">Susp:</span>
                    <input
                      type="checkbox"
                      checked={currentTournee.codeSusp}
                      onChange={(e) => handleUpdateCurrentField('codeSusp', e.target.checked)}
                      className="cursor-pointer"
                    />
                  </div>
                </div>

                {/* Ligne Tarif Applique */}
                <div className="flex items-center">
                  <label className="w-32 text-right font-bold text-xs text-blue-900 pr-3">
                    Tarif Applique:
                  </label>
                  <select
                    value={
                      currentTournee.typeTrn === 'N'
                        ? 'Tarif Normal'
                        : currentTournee.typeTrn === 'G'
                        ? 'Tarif Grossiste'
                        : 'Tarif Spécial'
                    }
                    onChange={(e) => {
                      const v = e.target.value
                      const typeTrn = v.includes('Grossiste')
                        ? 'G'
                        : v.includes('Spécial')
                        ? 'S'
                        : 'N'
                      handleUpdateCurrentField('typeTrn', typeTrn)
                    }}
                    className="w-44 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="Tarif Normal">Tarif Normal</option>
                    <option value="Tarif Grossiste">Tarif Grossiste</option>
                    <option value="Tarif Spécial">Tarif Spécial</option>
                  </select>
                </div>

                {/* Case affiche tout les articles */}
                <div className="flex items-center pt-2">
                  <label className="w-48 text-right font-bold text-xs text-black pr-2">
                    affiche tout les articles:
                  </label>
                  <input
                    type="checkbox"
                    checked={currentTournee.afichtarticle}
                    onChange={(e) => handleUpdateCurrentField('afichtarticle', e.target.checked)}
                    className="cursor-pointer"
                  />
                </div>

                {/* Case A Facturer Oui/Non (en rouge) + Avertissement officiel Access */}
                <div className="flex items-start pt-1">
                  <div className="w-48 text-right pr-2">
                    <span className="font-bold text-xs text-red-600">
                      A Facturer Oui/Non:
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 flex-1">
                    <input
                      type="checkbox"
                      checked={currentTournee.facturer}
                      onChange={(e) => handleUpdateCurrentField('facturer', e.target.checked)}
                      className="mt-0.5 cursor-pointer"
                    />
                    <p className="text-[11px] text-black leading-tight">
                      Attention ... si tu n&apos;active pas cette Option alors les ventes de cette agence ne sont pas incluses dans les ventes Globales
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ================================================================================== */}
            {/* ONGLET SUBFORM INFÉRIEUR : Secteurs | Grossistes | Susp (Capture 3 Exacte)          */}
            {/* ================================================================================== */}
            <div className="mt-4 bg-[#ece9d8] border border-[#808080]">
              {/* En-têtes d'onglets (Capture 3) */}
              <div className="flex border-b border-[#808080] bg-[#dcd8c8] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSubTab('Secteurs')}
                  className={`px-3 py-1 cursor-pointer border-r border-[#808080] ${
                    subTab === 'Secteurs'
                      ? 'bg-[#ffffff] text-black border-t-2 border-t-blue-800'
                      : 'text-slate-700 hover:bg-[#ece9d8]'
                  }`}
                >
                  Secteurs
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('Grossistes')}
                  className={`px-3 py-1 cursor-pointer border-r border-[#808080] ${
                    subTab === 'Grossistes'
                      ? 'bg-[#ffffff] text-black border-t-2 border-t-blue-800'
                      : 'text-slate-700 hover:bg-[#ece9d8]'
                  }`}
                >
                  Grossistes
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('Susp')}
                  className={`px-3 py-1 cursor-pointer ${
                    subTab === 'Susp'
                      ? 'bg-[#ffffff] text-black border-t-2 border-t-blue-800'
                      : 'text-slate-700 hover:bg-[#ece9d8]'
                  }`}
                >
                  Susp
                </button>
              </div>

              {/* Contenu de l'onglet actif */}
              <div className="p-2 bg-[#dffff8] min-h-[160px] max-h-[190px] overflow-y-auto">
                {subTab === 'Secteurs' && (
                  <div className="space-y-1 font-mono text-xs text-blue-900 font-bold">
                    {SEED_SECTEURS_CATALOG.map((sec, idx) => {
                      const isCurrent = currentTournee.codeSecteur === sec
                      return (
                        <div
                          key={sec}
                          onClick={() => {
                            handleUpdateCurrentField('codeSecteur', sec)
                            toast.success(`Secteur affecté : ${sec}`)
                          }}
                          className={`px-2 py-0.5 cursor-pointer rounded flex items-center justify-between hover:bg-[#c0fff0] ${
                            isCurrent ? 'bg-blue-900 text-white font-black' : ''
                          }`}
                        >
                          <span>{sec}</span>
                          {isCurrent && (
                            <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-sans">
                              Actif
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}

                {subTab === 'Grossistes' && (
                  <div className="text-xs space-y-2 p-1 text-slate-800">
                    <div className="font-bold text-blue-950 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-indigo-700" />
                      <span>Agences Grossistes (Tarif G) :</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {tourneesList
                        .filter((t) => t.typeTrn === 'G')
                        .map((g) => (
                          <div
                            key={g.codeTournee}
                            className="p-2 bg-white rounded border border-slate-300 flex flex-col gap-0.5"
                          >
                            <span className="font-bold text-blue-900">{g.tournee} ({g.codeTournee})</span>
                            <span className="text-[11px] text-slate-600">Vendeur: {g.codeChauffeur}</span>
                            <span className="text-[10px] text-emerald-700 font-bold">Sans Promotion Usine</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {subTab === 'Susp' && (
                  <div className="text-xs p-1 text-slate-800">
                    {tourneesList.filter((t) => t.codeSusp).length === 0 ? (
                      <div className="p-4 text-center text-slate-500 font-sans">
                        Aucune agence n&apos;est actuellement suspendue.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {tourneesList
                          .filter((t) => t.codeSusp)
                          .map((s) => (
                            <div
                              key={s.codeTournee}
                              className="px-2 py-1 bg-red-50 border border-red-200 text-red-800 rounded flex items-center justify-between"
                            >
                              <span>{s.tournee} ({s.codeTournee})</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = tourneesList.findIndex((item) => item.codeTournee === s.codeTournee)
                                  if (idx !== -1) {
                                    setTourneesList((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, codeSusp: false } : item))
                                    )
                                    toast.success(`Agence ${s.tournee} réactivée !`)
                                  }
                                }}
                                className="px-2 py-0.5 bg-emerald-700 text-white text-[11px] font-bold rounded"
                              >
                                Réactiver
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* ======================================================================================== */}
      {/* BARRE DE NAVIGATION D'ENREGISTREMENT MS ACCESS (Bas de fenêtre)                           */}
      {/* ======================================================================================== */}
      <div className="bg-[#ece9d8] border-t-2 border-[#ffffff] px-3 py-1 flex items-center justify-between text-xs select-none">
        <AccessRecordNavigator
          currentIndex={selectedIndex}
          totalRecords={tourneesList.length}
          onNavigate={(newIdx) => setSelectedIndex(newIdx)}
          onAddNew={handleAddNewTournee}
          labelPrefix="Enregistrement :"
        />

        <div className="flex items-center gap-3 text-[11px]">
          <span className="text-slate-600">
            Mode : <span className="font-bold text-black">Modification</span>
          </span>
          <span className="text-slate-600">
            Secteur : <span className="font-bold text-blue-900">{currentTournee.codeSecteur}</span>
          </span>
          <span className="text-slate-600">
            Véhicule : <span className="font-bold text-black">{currentTournee.codeVehicule}</span>
          </span>
        </div>
      </div>


    </div>
  )
}

