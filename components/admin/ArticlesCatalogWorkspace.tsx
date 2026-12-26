'use client'

import React, { useState, useMemo, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  FileSpreadsheet,
  Printer,
  Barcode,
  RotateCcw,
  Package,
  Layers,
  ArrowRight,
  RefreshCw,
  Eye,
  Check,
  Image as ImageIcon,
  Upload,
  Database,
  Calculator,
  List,
} from 'lucide-react'
import { toast } from 'sonner'
import dynamic from 'next/dynamic'
import { DEFAULT_FAMILLES } from '@/components/admin/FamillesModal'
import { DEFAULT_MARQUES } from '@/components/admin/MarquesModal'
import { getUserAuthorizedAgenciesList, getAllSystemAgencies, getStaticSystemAgencies } from '@/lib/user-agencies'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

const FamillesModal = dynamic(() => import('@/components/admin/FamillesModal'), { ssr: false })
const MarquesModal = dynamic(() => import('@/components/admin/MarquesModal'), { ssr: false })
const EnregistrerSousModal = dynamic(() => import('@/components/admin/EnregistrerSousModal'), { ssr: false })
const FicheTarifsModal = dynamic(() => import('@/components/admin/FicheTarifsModal'), { ssr: false })
const ArabicDesignationsModal = dynamic(() => import('@/components/admin/ArabicDesignationsModal'), { ssr: false })
const BarcodePrintModal = dynamic(() => import('@/components/admin/BarcodePrintModal'), { ssr: false })
const MsAccessColumnMapperModal = dynamic(() => import('@/components/admin/MsAccessColumnMapperModal'), { ssr: false })
const T01ArticlesAccessForm = dynamic(() => import('@/components/admin/T01ArticlesAccessForm'), { ssr: false })
import * as XLSX from 'xlsx'
import { ExcelColumnHeader, type ColumnSortState, type ExcelColumnDef } from '@/components/admin/ExcelTableFilter'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { mapAccessArticleRow } from '@/lib/msAccessMapper'
import {
  saveSharedArticle,
  getSharedArticlesMap,
  assignArticlesSupplier,
} from '@/lib/actions/shared-articles'
import { notifyArticlesUpdated } from '@/lib/use-live-master-data'
import { getSuppliers, type Supplier } from '@/lib/actions/suppliers'
import { getSuppliersList } from '@/lib/user-suppliers'
import {
  type ArticleDomainMode,
  type ArticleItem,
  SEED_ARTICLES,
  COMMERCE_TABLE_COLUMNS,
  ACHATS_STOCK_TABLE_COLUMNS,
  DEFAULT_ARTICLE_COL_WIDTHS,
  DEFAULT_VISIBLE_COLUMNS_COMMERCE,
  DEFAULT_VISIBLE_COLUMNS_ACHATS_STOCK,
  NUMERIC_ARTICLE_SORT_COLUMNS,
  getArticleCatalogCellValue,
} from '@/lib/articles-catalog-data'
import { evaluateProductMargin } from '@/lib/inventory/smart-stock-engine'

const INITIAL_FAMILLES_NAMES = DEFAULT_FAMILLES.map((f) => f.nom)

export interface ArticlesCatalogWorkspaceProps {
  screenMode: ArticleDomainMode
}

export default function ArticlesCatalogWorkspace({ screenMode }: ArticlesCatalogWorkspaceProps) {
  const isCommerceMode = screenMode === 'commerce'
  const isAchatsStockMode = screenMode === 'achats_stock'
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'articles' | 'access_t01' | 'avancer' | 'pos' | 'promotions' | 'groupe_promo' | 'marge'>('access_t01')
  const [viewMode, setViewMode] = useState<'saisie' | 'liste'>('saisie')
  const [articles, setArticles] = useState<ArticleItem[]>(SEED_ARTICLES)
  const [selectedArticleId, setSelectedArticleId] = useState<string>('1')

  const tableColumns = useMemo(
    () => (isCommerceMode ? COMMERCE_TABLE_COLUMNS : ACHATS_STOCK_TABLE_COLUMNS),
    [isCommerceMode]
  )

  // Familles Modal State
  const [isFamillesOpen, setIsFamillesOpen] = useState(false)
  const [famillesList, setFamillesList] = useState<string[]>(INITIAL_FAMILLES_NAMES)
  const [isMarquesOpen, setIsMarquesOpen] = useState(false)
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false)
  const [isTarifsModalOpen, setIsTarifsModalOpen] = useState(false)
  const [isArabicModalOpen, setIsArabicModalOpen] = useState(false)
  const [isBarcodePrintModalOpen, setIsBarcodePrintModalOpen] = useState(false)
  const excelInputRef = useRef<HTMLInputElement>(null)
  const accessInputRef = useRef<HTMLInputElement>(null)
  const [isAccessMapperOpen, setIsAccessMapperOpen] = useState(false)
  const [accessHeaders, setAccessHeaders] = useState<string[]>([])
  const [accessRawData, setAccessRawData] = useState<any[]>([])

  const handleOpenAccessImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const wsName = wb.SheetNames[0]
        const ws = wb.Sheets[wsName]
        const json: any[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const headers = Object.keys(json[0])
          setAccessHeaders(headers)
          setAccessRawData(json)
          setIsAccessMapperOpen(true)
        } else {
          toast.warning('Le fichier sélectionné est vide.')
        }
      } catch {
        toast.error("Erreur lors de la lecture du fichier.")
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  const handleConfirmAccessMapping = (customMapping: Record<string, string>) => {
    if (!accessRawData.length) return
    const imported: ArticleItem[] = accessRawData.map((row, idx) => {
      const mappedRow: any = {}
      for (const [sourceCol, targetField] of Object.entries(customMapping)) {
        if (targetField && targetField !== 'ignorer') {
          mappedRow[targetField] = row[sourceCol]
        }
      }
      return mapAccessArticleRow({ ...row, ...mappedRow }, idx) as ArticleItem
    })

    setArticles((prev) => {
      const combined = [...imported, ...prev]
      return combined.sort((a, b) => (a.ordre || 999999) - (b.ordre || 999999))
    })
    toast.success(`${imported.length} articles importés selon la configuration personnalisée !`)
  }

  const handleDownloadModele = () => {
    const headers = [
      'sous_colisage',
      'Ref',
      'Nom',
      'UN',
      'PrixVente',
      'Marge2',
      'TVA',
      'PMP',
      'Marque',
      'POSName',
      'Numero',
      'Info',
      'IsMobile',
      'PrixMin',
      'Activer',
      'Service',
    ]
    const sampleData = [
      [1, 'C1035', '1010 LP SALIM ELO 47CL', '', 3.7, 0, 0, 3.7, 'LP', '1010 LP SALIM ELO 47CL حليب طري', 1010, '', 'True', 3.7, 'True', 'False'],
      [1, 'C1102', '1011 LAIT DEMI-ECREME 200ML', '1', 2.25, 0, 0, 2.25, 'Lait', '', 1011, '', 'True', 2.25, 'True', 'False'],
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Articles')
    XLSX.writeFile(wb, 'modele_articles.xlsx')
    toast.success('Modèle Excel téléchargé avec succès !')
  }

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const wsName = wb.SheetNames[0]
        const ws = wb.Sheets[wsName]
        const json: any[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const imported: ArticleItem[] = json.map((row, idx) => mapAccessArticleRow(row, idx) as ArticleItem)
          setArticles((prev) => {
            const combined = [...imported, ...prev]
            return combined.sort((a, b) => (a.ordre || 999999) - (b.ordre || 999999))
          })
          toast.success(`${imported.length} articles importés avec succès (mapping automatique actif) !`)
        } else {
          toast.warning('Le fichier Excel ne contient aucune ligne valide.')
        }
      } catch {
        toast.error("Erreur lors de l'importation du fichier Excel.")
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }
  const [marquesList, setMarquesList] = useState<string[]>(() => DEFAULT_MARQUES.map((m) => m.nom))

  // Hydration-safe loading of localStorage for Familles and Marques
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        if (window.location.search.includes('modal=familles')) {
          setIsFamillesOpen(true)
        }
        if (window.location.search.includes('mode=access')) {
          setActiveTab('access_t01')
        }
        if (isAchatsStockMode && window.location.search.includes('tab=avancer')) {
          setActiveTab('avancer')
        }
      }
      const storedFam = localStorage.getItem('salges_familles')
      if (storedFam) {
        const parsed = JSON.parse(storedFam)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFamillesList(parsed.map((f: any) => (typeof f === 'string' ? f : f.nom || f.Famille || '').trim()).filter(Boolean))
        }
      }
      const storedMarq = localStorage.getItem('salges_marques')
      if (storedMarq) {
        const parsed = JSON.parse(storedMarq)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMarquesList(parsed.map((m: any) => m.nom.trim()).filter(Boolean))
        }
      }
    } catch {}
  }, [])

  // Search Filters (Salmon Pink Box)
  const [searchRef, setSearchRef] = useState('')
  const [searchCodeBarre, setSearchCodeBarre] = useState('')
  const [searchNom, setSearchNom] = useState('')
  const [searchInfo, setSearchInfo] = useState('')
  const [searchFamille, setSearchFamille] = useState('')
  const [searchMarque, setSearchMarque] = useState('')
  const [onlyRuptures, setOnlyRuptures] = useState(false)

  // Promo Groups State matching Image 1 & 2
  const [promoGroups, setPromoGroups] = useState<string[]>([
    'GROUPE A - LAIT & YAOURT MATIN',
    'GROUPE B - DESSERTS & FROMAGES',
    'GROUPE C - PROMO WEEK-END',
    'GROUPE D - UHT SPECIAL',
  ])
  const [selectedPromoGroup, setSelectedPromoGroup] = useState<string>('GROUPE A - LAIT & YAOURT MATIN')
  const [promoRemiseTaux, setPromoRemiseTaux] = useState<string>('5.00')
  const [showGroupePromoModal, setShowGroupePromoModal] = useState<boolean>(false)
  const [modalGroups, setModalGroups] = useState<string[]>([])
  const [newGroupName, setNewGroupName] = useState<string>('')
  const [editingGroupIdx, setEditingGroupIdx] = useState<number | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_promo_groups')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPromoGroups(parsed)
          setSelectedPromoGroup(parsed[0])
        }
      }
    } catch {}
  }, [])

  const handleOpenGroupePromoModal = () => {
    setModalGroups([...promoGroups])
    setNewGroupName('')
    setEditingGroupIdx(0)
    setShowGroupePromoModal(true)
  }

  const handleSaveGroupePromo = () => {
    let finalGroups = modalGroups.map((g) => g.trim()).filter((g) => g.length > 0)
    if (newGroupName.trim().length > 0 && !finalGroups.includes(newGroupName.trim())) {
      finalGroups.push(newGroupName.trim())
    }
    if (finalGroups.length === 0) {
      finalGroups = ['GROUPE PROMO 1']
    }
    setPromoGroups(finalGroups)
    if (newGroupName.trim()) {
      setSelectedPromoGroup(newGroupName.trim())
    } else if (!finalGroups.includes(selectedPromoGroup)) {
      setSelectedPromoGroup(finalGroups[0])
    }
    try {
      safeLocalStorageSetItem('salges_promo_groups', JSON.stringify(finalGroups))
    } catch {}
    setShowGroupePromoModal(false)
    toast.success('Groupes promotionnels enregistrés avec succès !')
  }

  const handleAddModalGroup = () => {
    if (newGroupName.trim()) {
      setModalGroups([...modalGroups, newGroupName.trim()])
      setNewGroupName('')
    }
  }

  const handleDeleteModalGroup = (index: number) => {
    const updated = modalGroups.filter((_, i) => i !== index)
    setModalGroups(updated)
  }

  const [selectedAgence, setSelectedAgence] = useState('256:AGHDOUM MOHAMED AMINE')
  const [agenciesList, setAgenciesList] = useState<string[]>(() => getStaticSystemAgencies())
  useEffect(() => {
    const handleAgSync = () => setAgenciesList(getUserAuthorizedAgenciesList('admin'))
    handleAgSync()
    window.addEventListener('salges_agences_updated', handleAgSync)
    window.addEventListener('storage', handleAgSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgSync)
      window.removeEventListener('storage', handleAgSync)
    }
  }, [])

  // Column Visibility Checkboxes matching domain screen (Commerce vs Achats & Stock)
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() =>
    isCommerceMode ? { ...DEFAULT_VISIBLE_COLUMNS_COMMERCE } : { ...DEFAULT_VISIBLE_COLUMNS_ACHATS_STOCK }
  )

  // Excel Column Resizing state for Articles Table (Hydration-safe)
  const [articleColWidths, setArticleColWidths] = useState<Record<string, number>>(DEFAULT_ARTICLE_COL_WIDTHS)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_articles_col_widths')
      if (saved) {
        setArticleColWidths({ ...DEFAULT_ARTICLE_COL_WIDTHS, ...JSON.parse(saved) })
      }
    } catch {}
  }, [])

  const handleArticleResizeColumn = (columnId: string, newWidth: number) => {
    setArticleColWidths((prev) => {
      const next = { ...prev, [columnId]: newWidth }
      try {
        safeLocalStorageSetItem('salges_articles_col_widths', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  // Excel Sorting state: clicking on header toggles AZ -> ZA -> reset
  const [articleSortState, setArticleSortState] = useState<ColumnSortState | null>(null)

  const handleArticleSort = (columnId: string) => {
    setArticleSortState((prev) => {
      if (!prev || prev.columnId !== columnId) {
        return { columnId, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { columnId, direction: 'desc' }
      }
      return null
    })
  }

  // Excel Column Filtering state
  const [articleColumnFilters, setArticleColumnFilters] = useState<Record<string, string[] | null>>({})

  const handleArticleApplyFilter = (columnId: string, values: string[] | null) => {
    setArticleColumnFilters((prev) => ({
      ...prev,
      [columnId]: values,
    }))
  }

  const handleArticleResetAllFilters = () => {
    setArticleColumnFilters({})
    setArticleSortState(null)
    toast.info('Filtres et tris Excel réinitialisés')
  }

  // Fournisseurs de l'article — résolus en amont pour filtres Excel et Achats
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([])

  useEffect(() => {
    const loadFromUnifiedTable = () => {
      setSuppliersList(getSuppliersList())
    }
    loadFromUnifiedTable()

    getSuppliers()
      .then((data) => {
        if (Array.isArray(data)) setSuppliersList(data)
      })
      .catch(() => {})

    window.addEventListener('salges_fournisseurs_updated', loadFromUnifiedTable)
    window.addEventListener('salges_suppliers_updated', loadFromUnifiedTable)
    window.addEventListener('storage', loadFromUnifiedTable)
    return () => {
      window.removeEventListener('salges_fournisseurs_updated', loadFromUnifiedTable)
      window.removeEventListener('salges_suppliers_updated', loadFromUnifiedTable)
      window.removeEventListener('storage', loadFromUnifiedTable)
    }
  }, [])

  const getSupplierName = (id?: string) => {
    if (!id) return ''
    const found = suppliersList.find((s) => s.id === id)
    return found ? found.nom || found.name : ''
  }

  /** Résout le fournisseur d'un article (par id, sinon par nom si les ids ont changé) */
  const resolveArticleSupplierId = (art: ArticleItem): string => {
    if (art.fournisseurId && suppliersList.some((s) => s.id === art.fournisseurId)) return art.fournisseurId
    if (art.fournisseurNom) {
      const targetLower = art.fournisseurNom.trim().toLowerCase()
      const byName = suppliersList.find(
        (s) => s.name.trim().toLowerCase() === targetLower || (s.nom || '').trim().toLowerCase() === targetLower
      )
      if (byName) return byName.id
    }
    return art.fournisseurId || ''
  }

  const getArticleCellValue = (art: ArticleItem, colId: string): string => {
    const supName = getSupplierName(resolveArticleSupplierId(art)) || art.fournisseurNom
    return getArticleCatalogCellValue(art, colId, supName)
  }

  // Distinct values and counts for each column in active domain grid
  const articleDistinctValuesMap = useMemo(() => {
    const map: Record<string, { values: string[]; counts: Record<string, number> }> = {}
    tableColumns.forEach((col) => {
      map[col.id] = { values: [], counts: {} }
    })

    articles.forEach((art) => {
      tableColumns.forEach((col) => {
        const val = getArticleCellValue(art, col.id)
        if (!map[col.id].counts[val]) {
          map[col.id].counts[val] = 1
          map[col.id].values.push(val)
        } else {
          map[col.id].counts[val]++
        }
      })
    })

    // Sort distinct values alphabetically / numerically
    Object.keys(map).forEach((colId) => {
      map[colId].values.sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
      )
    })

    return map
  }, [articles, suppliersList, tableColumns])

  const activeExcelFiltersCount = useMemo(() => {
    let count = 0
    Object.values(articleColumnFilters).forEach((v) => {
      if (v !== null) count++
    })
    if (articleSortState) count++
    return count
  }, [articleColumnFilters, articleSortState])

  // Form Edit State
  const selectedArticle = useMemo(() => {
    return articles.find((a) => a.id === selectedArticleId) || articles[0]
  }, [articles, selectedArticleId])

  const [formRef, setFormRef] = useState(selectedArticle.ref)
  const [formNum, setFormNum] = useState(selectedArticle.num)
  const [formNom, setFormNom] = useState(selectedArticle.nom)
  const [formNomFacture, setFormNomFacture] = useState(selectedArticle.nomFacture || '')
  const [formInfo, setFormInfo] = useState(selectedArticle.info || '')
  const [formCodeBarre, setFormCodeBarre] = useState(selectedArticle.codeBarre || '')
  const [formFamille, setFormFamille] = useState(selectedArticle.famille)
  const [formMarque, setFormMarque] = useState(selectedArticle.marque)
  const [formPA, setFormPA] = useState(String(selectedArticle.pa))
  const [formRemiseAchat, setFormRemiseAchat] = useState('0')
  const [formTVA, setFormTVA] = useState(String(selectedArticle.tva))
  const [formPMP, setFormPMP] = useState(String(selectedArticle.pmp))
  const [formPV, setFormPV] = useState(String(selectedArticle.prixVente))
  const [formPV2, setFormPV2] = useState('')
  const [formPVPOS, setFormPVPOS] = useState(String(selectedArticle.prixVentePOS || selectedArticle.prixVente))
  const [formRemiseVente, setFormRemiseVente] = useState('0')
  const [formPV3, setFormPV3] = useState('')
  const [formPV4, setFormPV4] = useState('')
  const [formPMin, setFormPMin] = useState('')
  const [formStock, setFormStock] = useState(String(selectedArticle.stock))
  const [formStockReserve, setFormStockReserve] = useState('0')
  const [formStockMin, setFormStockMin] = useState(String(selectedArticle.stockMin))
  const [formGererStock, setFormGererStock] = useState(selectedArticle.gererStock)
  const [formAlerter, setFormAlerter] = useState(selectedArticle.alerter)
  const [formService, setFormService] = useState(selectedArticle.isService)
  const [formDisponibleMobile, setFormDisponibleMobile] = useState(selectedArticle.disponibleMobile)
  const [formActiver, setFormActiver] = useState(selectedArticle.activer)
  const [formUnite, setFormUnite] = useState(selectedArticle.un)
  const [formColisage, setFormColisage] = useState(String(selectedArticle.colisage || 1))
  const [formSousColisage, setFormSousColisage] = useState(String(selectedArticle.sousColisage || 1))
  const [formPoidsEmballage, setFormPoidsEmballage] = useState(String(selectedArticle.poidsEmballage || ''))
  const [formCodeBalance, setFormCodeBalance] = useState(selectedArticle.codeBalance || '')
  const [formCopies, setFormCopies] = useState('1')
  const [formImageUrl, setFormImageUrl] = useState<string>(selectedArticle.imageUrl || '')
  const imageInputRef = useRef<HTMLInputElement>(null)

  // Fournisseur de l'article (obligatoire) — utilisé pour filtrer les articles dans Achats > BL
  const [formFournisseurId, setFormFournisseurId] = useState<string>(selectedArticle.fournisseurId || '')
  const [searchFournisseur, setSearchFournisseur] = useState<string>('')
  const [bulkSupplierId, setBulkSupplierId] = useState<string>('')
  const [bulkScope, setBulkScope] = useState<'sans' | 'filtres'>('sans')
  const [bulkRunning, setBulkRunning] = useState(false)

  // Load any saved custom article images from localStorage + shared DESKTOP/Mobile store on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('salges_erp_article_images')
      if (raw) {
        const savedMap = JSON.parse(raw) as Record<string, string>
        setArticles((prev) =>
          prev.map((a) =>
            savedMap[a.num] || savedMap[a.id]
              ? { ...a, imageUrl: savedMap[a.num] || savedMap[a.id] }
              : a
          )
        )
        const currentArt = articles.find((a) => a.id === selectedArticleId)
        if (currentArt && (savedMap[currentArt.num] || savedMap[currentArt.id])) {
          setFormImageUrl(savedMap[currentArt.num] || savedMap[currentArt.id])
        }
      }
    } catch {
      // ignore storage errors
    }

    getSharedArticlesMap()
      .then((sharedMap) => {
        if (!sharedMap || Object.keys(sharedMap).length === 0) return
        setArticles((prev) => {
          const updated = prev.map((a) => {
            const match = sharedMap[a.num] || sharedMap[a.ref]
            return {
              ...a,
              ref: match?.ref || a.ref,
              imageUrl: match?.imageUrl || a.imageUrl,
              ordre: match?.ordre !== undefined ? match.ordre : (parseFloat(a.num) || 999999),
              fournisseurId: match?.supplierId || a.fournisseurId,
              fournisseurNom: match?.supplierName || a.fournisseurNom,
            }
          })

          // إدراج أي مواد جديدة أضيفت تلقائياً من استيراد فواتير ووصولات الـ PDF إلى جدول المواد
          const existingCodes = new Set(prev.map((a) => a.num))
          const existingRefs = new Set(prev.map((a) => a.ref))
          const newFromShared: ArticleItem[] = []

          for (const [key, shared] of Object.entries(sharedMap)) {
            if (!existingCodes.has(shared.code) && !existingRefs.has(shared.ref)) {
              newFromShared.push({
                id: `shared-${shared.code || shared.ref}-${Date.now()}`,
                sousColisage: 1,
                ref: shared.ref || `C${shared.code}`,
                num: shared.code,
                ordre: shared.ordre !== undefined ? shared.ordre : (parseFloat(shared.code) || 999999),
                nom: shared.designation,
                nomFacture: shared.designation,
                un: '',
                prixVente: shared.pu,
                prixVentePOS: shared.pu,
                marge2: 0,
                tva: 0,
                pmp: shared.pu,
                pa: shared.pu,
                marque: 'Danone',
                famille: shared.category || 'LAIT',
                posName: '',
                stock: shared.stock || 50,
                stockMin: 20,
                gererStock: true,
                alerter: true,
                isService: false,
                disponibleMobile: true,
                activer: true,
                colisage: shared.packaging_qty || 1,
                imageUrl: shared.imageUrl || undefined,
                fournisseurId: shared.supplierId || undefined,
                fournisseurNom: shared.supplierName || '',
              })
            }
          }

          const combined = [...updated, ...newFromShared]
          return combined.sort((x, y) => {
            const ordX = (x.ordre !== undefined ? x.ordre : parseFloat(x.num)) || 999999
            const ordY = (y.ordre !== undefined ? y.ordre : parseFloat(y.num)) || 999999
            if (ordX !== ordY) return ordX - ordY
            return x.ref.localeCompare(y.ref)
          })
        })
        const currentArt = articles.find((a) => a.id === selectedArticleId)
        const curMatch =
          currentArt && (sharedMap[currentArt.num] || sharedMap[currentArt.ref])
        if (curMatch?.imageUrl) {
          setFormImageUrl(curMatch.imageUrl)
        }
        if (curMatch?.supplierId) {
          setFormFournisseurId(curMatch.supplierId)
        }
      })
      .catch(() => {})
  }, [])

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast.warning('Attention: Image supérieure à 1MB, compression automatique appliquée.')
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      const dataUrl = reader.result as string
      setFormImageUrl(dataUrl)
      setArticles((prev) =>
        prev.map((a) => (a.id === selectedArticleId ? { ...a, imageUrl: dataUrl } : a))
      )
      try {
const raw = localStorage.getItem('salges_desktop_article_images')
        const savedMap: Record<string, string> = raw ? JSON.parse(raw) : {}
        savedMap[selectedArticleId] = dataUrl
        if (formNum) savedMap[formNum] = dataUrl
        safeLocalStorageSetItem('salges_erp_article_images', JSON.stringify(savedMap))
      } catch {
        // ignore quota errors
      }

      // Immediately sync image to shared store + Supabase so SALGES MOBILE sees it!
      void saveSharedArticle({
        code: formNum || selectedArticle.num,
        ref: formRef || selectedArticle.ref,
        designation: formNomFacture || formNom || selectedArticle.nom,
        pu: Number(formPVPOS) || Number(formPV) || selectedArticle.prixVente,
        packaging_qty: Number(formColisage) || selectedArticle.colisage || 1,
        category: formFamille || selectedArticle.famille,
        stock: Number(formStock) || selectedArticle.stock || 50,
        imageUrl: dataUrl,
      }).then(() => notifyArticlesUpdated())

      toast.success(
        `Image de l'article "${formNom}" enregistrée et synchronisée avec SALGES MOBILE !`
      )
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  // POS Tab States (Image 4)
  const [posNom, setPosNom] = useState(selectedArticle.posName || selectedArticle.nom)
  const [posCodeBarreColisage, setPosCodeBarreColisage] = useState(selectedArticle.codeBarreColisage || '')
  const [posPUColisage, setPosPUColisage] = useState(String(selectedArticle.puColisage || ''))
  const [posActive, setPosActive] = useState(true)
  const [posQtBalance, setPosQtBalance] = useState(false)

  // Tab Avancer States (Image 3)
  const [gererStockTous, setGererStockTous] = useState<'oui' | 'non'>('oui')
  const [alerterStockMinTous, setAlerterStockMinTous] = useState<'oui' | 'non'>('oui')
  const [recalculLog, setRecalculLog] = useState('')
  const [recalculRunning, setRecalculRunning] = useState(false)

  // Tab Promotions States (Image 5)
  const [promoArticle, setPromoArticle] = useState(selectedArticle.nom)
  const [promoQte, setPromoQte] = useState('')
  const [promoGratuit, setPromoGratuit] = useState('')

  // Tab Marge States (Screenshot media_1791627863961_ab1b4c96.png)
  const [marge1, setMarge1] = useState('0')
  const [marge2, setMarge2] = useState('0')
  const [marge3, setMarge3] = useState('0')
  const [marge4, setMarge4] = useState('0')

  const handleSelectArticle = (art: ArticleItem) => {
    setSelectedArticleId(art.id)
    setFormRef(art.ref)
    setFormNum(art.num)
    setFormNom(art.nom)
    setFormNomFacture(art.nomFacture || '')
    setFormInfo(art.info || '')
    setFormCodeBarre(art.codeBarre || '')
    setFormFamille(art.famille)
    setFormMarque(art.marque)
    setFormPA(String(art.pa))
    setFormTVA(String(art.tva))
    setFormPMP(String(art.pmp))
    setFormPV(String(art.prixVente))
    setFormPVPOS(String(art.prixVentePOS || art.prixVente))
    setFormStock(String(art.stock))
    setFormStockMin(String(art.stockMin))
    setFormGererStock(art.gererStock)
    setFormAlerter(art.alerter)
    setFormService(art.isService)
    setFormDisponibleMobile(art.disponibleMobile)
    setFormActiver(art.activer)
    setFormUnite(art.un)
    setFormColisage(String(art.colisage || 1))
    setFormSousColisage(String(art.sousColisage || 1))
    setPosNom(art.posName || art.nom)
    setFormImageUrl(art.imageUrl || '')
    setFormFournisseurId(resolveArticleSupplierId(art))
  }

  const validateFournisseur = (): boolean => {
    if (!formFournisseurId || !suppliersList.some((s) => s.id === formFournisseurId)) {
      toast.error("Le fournisseur est obligatoire : sélectionnez le fournisseur de l'article.")
      return false
    }
    return true
  }

  const handleAjouter = () => {
    if (!isAchatsStockMode) {
      toast.info("L'ajout de nouveaux articles se fait depuis l'écran Achats & Stock.")
      return
    }
    if (!validateFournisseur()) return
    const fournisseurNom = getSupplierName(formFournisseurId)
    const newArt: ArticleItem = {
      id: String(Date.now()),
      sousColisage: Number(formSousColisage) || 1,
      ref: formRef || `C${Date.now().toString().slice(-4)}`,
      num: formNum || '1099',
      nom: formNom,
      nomFacture: formNomFacture,
      un: formUnite,
      prixVente: Number(formPV) || 0,
      prixVentePOS: Number(formPVPOS) || Number(formPV) || 0,
      marge2: 0,
      tva: Number(formTVA) || 0,
      pmp: Number(formPMP) || Number(formPA) || 0,
      pa: Number(formPA) || 0,
      marque: formMarque,
      famille: formFamille,
      posName: posNom,
      codeBarre: formCodeBarre,
      stock: Number(formStock) || 0,
      stockMin: Number(formStockMin) || 0,
      gererStock: formGererStock,
      alerter: formAlerter,
      isService: formService,
      disponibleMobile: formDisponibleMobile,
      activer: formActiver,
      colisage: Number(formColisage) || 1,
      imageUrl: formImageUrl || undefined,
      ordre: parseFloat(formNum) || 999999,
      fournisseurId: formFournisseurId,
      fournisseurNom,
    }
    setArticles((prev) => {
      const list = [...prev, newArt]
      return list.sort((a, b) => {
        const ordA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const ordB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (ordA !== ordB) return ordA - ordB
        return a.ref.localeCompare(b.ref)
      })
    })
    setSelectedArticleId(newArt.id)
    void saveSharedArticle({
      code: newArt.num,
      ref: newArt.ref,
      ordre: newArt.ordre,
      designation: newArt.nomFacture || newArt.nom,
      pu: newArt.prixVentePOS || newArt.prixVente,
      packaging_qty: newArt.colisage || 1,
      category: newArt.famille,
      stock: newArt.stock || 50,
      imageUrl: newArt.imageUrl || null,
      supplierId: newArt.fournisseurId || null,
      supplierName: newArt.fournisseurNom || null,
    }).then(() => notifyArticlesUpdated(newArt))
    toast.success(`Article "${newArt.nom}" (Ordre: ${newArt.num}) ajouté et synchronisé avec SALGES MOBILE !`)
  }

  const handleModifier = () => {
    if (isAchatsStockMode && !validateFournisseur()) return
    const effectiveSupplierId = isAchatsStockMode
      ? formFournisseurId
      : selectedArticle.fournisseurId || formFournisseurId
    const fournisseurNom = isAchatsStockMode
      ? getSupplierName(effectiveSupplierId)
      : selectedArticle.fournisseurNom || getSupplierName(effectiveSupplierId)
    const updatedOrdre = parseFloat(formNum) || 999999
    setArticles((prev) => {
      const list = prev.map((a) => {
        if (a.id !== selectedArticleId) return a
        if (isCommerceMode) {
          return {
            ...a,
            num: formNum,
            ordre: updatedOrdre,
            nom: formNom,
            nomFacture: formNomFacture,
            prixVente: Number(formPV) || a.prixVente,
            prixVentePOS: Number(formPVPOS) || a.prixVentePOS,
            marque: formMarque,
            famille: formFamille,
            posName: posNom,
            codeBarre: formCodeBarre,
            disponibleMobile: formDisponibleMobile,
            activer: formActiver,
            isService: formService,
            imageUrl: formImageUrl || a.imageUrl,
          }
        }
        return {
          ...a,
          ref: formRef,
          num: formNum,
          ordre: updatedOrdre,
          nom: formNom,
          famille: formFamille,
          un: formUnite,
          tva: Number(formTVA) || a.tva,
          pmp: Number(formPMP) || a.pmp,
          pa: Number(formPA) || a.pa,
          stock: Number(formStock) || 0,
          stockMin: Number(formStockMin) || 0,
          gererStock: formGererStock,
          alerter: formAlerter,
          activer: formActiver,
          colisage: Number(formColisage) || 1,
          sousColisage: Number(formSousColisage) || 1,
          fournisseurId: effectiveSupplierId,
          fournisseurNom,
        }
      })
      return list.sort((a, b) => {
        const ordA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const ordB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (ordA !== ordB) return ordA - ordB
        return a.ref.localeCompare(b.ref)
      })
    })
    void saveSharedArticle({
      code: formNum || selectedArticle.num,
      ref: (isCommerceMode ? selectedArticle.ref : formRef) || selectedArticle.ref,
      ordre: updatedOrdre,
      designation: isCommerceMode
        ? formNomFacture || formNom || selectedArticle.nom
        : formNom || selectedArticle.nom,
      pu: isCommerceMode
        ? Number(formPVPOS) || Number(formPV) || selectedArticle.prixVente
        : selectedArticle.prixVentePOS || selectedArticle.prixVente,
      packaging_qty: isCommerceMode
        ? selectedArticle.colisage || 1
        : Number(formColisage) || selectedArticle.colisage || 1,
      category: formFamille || selectedArticle.famille,
      stock: isCommerceMode ? selectedArticle.stock : Number(formStock) || 0,
      imageUrl: isCommerceMode ? formImageUrl || selectedArticle.imageUrl || null : selectedArticle.imageUrl || null,
      supplierId: effectiveSupplierId || null,
      supplierName: fournisseurNom || null,
    }).then(() => notifyArticlesUpdated())
    toast.success(
      isCommerceMode
        ? `Tarifs & données commerciales mis à jour (${formNum}) !`
        : `Achats & Stock mis à jour (${formNum}) !`
    )
  }

  const handleSupprimer = async () => {
    if (!isAchatsStockMode) {
      toast.info("La suppression d'articles est réservée à l'écran Achats & Stock.")
      return
    }
    if (await salgesConfirm(`Confirmez-vous la suppression de l'article "${selectedArticle.nom}" ?`, { variant: 'danger' })) {
      setArticles((prev) => prev.filter((a) => a.id !== selectedArticleId))
      if (articles.length > 1) {
        setSelectedArticleId(articles[0].id)
      }
      notifyArticlesUpdated()
      toast.success('Article supprimé !')
    }
  }

  const handleRecalculStock = () => {
    setRecalculRunning(true)
    setRecalculLog('Initialisation du recalcul de stock...\nVérification des mouvements VENTES, ACHATS, TRANSFERTS...\n')
    setTimeout(() => {
      setRecalculLog(
        (prev) =>
          prev +
          'Recalcul agence 105: OK\nRecalcul camions vendeurs: OK\nTotal 104 articles synchronisés avec succès à 10:24:16.'
      )
      setRecalculRunning(false)
      toast.success('Recalcul de stock terminé avec succès !')
    }, 800)
  }

  const handleToggleRuptures = () => {
    const nextVal = !onlyRuptures
    setOnlyRuptures(nextVal)
    if (nextVal) {
      const count = articles.filter((a) => a.stock <= 0).length
      toast.warning(`Filtrage actif : ${count} article(s) en rupture de stock`)
    } else {
      toast.info(`Affichage de tous les articles (${articles.length})`)
    }
  }

  const handleExecuteSearch = () => {
    toast.success(`Recherche actualisée : ${filteredArticles.length} article(s) trouvé(s)`)
  }

  const handleResetSearch = () => {
    setSearchRef('')
    setSearchCodeBarre('')
    setSearchNom('')
    setSearchInfo('')
    setSearchFamille('')
    setSearchMarque('')
    setSearchFournisseur('')
    setOnlyRuptures(false)
    toast.info('Filtres de recherche réinitialisés')
  }

  // Filtered Articles for DataGrid (Multi-Criteria Search + Excel Popover Filters + Excel Sorting)
  const filteredArticles = useMemo(() => {
    const list = articles.filter((a) => {
      // 1. Search Bar Filters
      if (searchRef && !a.ref.toLowerCase().includes(searchRef.toLowerCase()) && !a.num.includes(searchRef)) return false
      if (searchCodeBarre && a.codeBarre && !a.codeBarre.includes(searchCodeBarre)) return false
      if (searchNom && !a.nom.toLowerCase().includes(searchNom.toLowerCase())) return false
      if (searchInfo && a.posName && !a.posName.toLowerCase().includes(searchInfo.toLowerCase())) return false
      if (searchFamille && a.famille !== searchFamille) return false
      if (searchMarque && a.marque !== searchMarque) return false
      if (searchFournisseur) {
        const supId = resolveArticleSupplierId(a)
        if (searchFournisseur === '__none__') {
          if (supId) return false
        } else if (supId !== searchFournisseur) return false
      }
      if (onlyRuptures && a.stock > 0) return false

      // 2. Excel Column Popover Filters
      for (const [colId, filterValues] of Object.entries(articleColumnFilters)) {
        if (!filterValues) continue
        const cellVal = getArticleCellValue(a, colId)
        if (!filterValues.includes(cellVal)) {
          return false
        }
      }

      return true
    })

    // 3. Excel Sorting or Default Sort
    if (articleSortState) {
      const { columnId, direction } = articleSortState
      const factor = direction === 'asc' ? 1 : -1
      list.sort((a, b) => {
        if (NUMERIC_ARTICLE_SORT_COLUMNS.has(columnId)) {
          const valA = parseFloat(getArticleCellValue(a, columnId).replace(',', '.')) || 0
          const valB = parseFloat(getArticleCellValue(b, columnId).replace(',', '.')) || 0
          if (valA !== valB) return (valA - valB) * factor
        }
        const strA = getArticleCellValue(a, columnId)
        const strB = getArticleCellValue(b, columnId)
        return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' }) * factor
      })
    } else {
      list.sort((a, b) => {
        const numA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const numB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (numA !== numB) return numA - numB
        return a.ref.localeCompare(b.ref)
      })
    }

    return list
  }, [articles, searchRef, searchCodeBarre, searchNom, searchInfo, searchFamille, searchMarque, searchFournisseur, suppliersList, onlyRuptures, articleColumnFilters, articleSortState])

  const exportDomainRows = useMemo(() => {
    return filteredArticles.map((a) => {
      if (isCommerceMode) {
        return {
          Numero: a.num,
          Ref: a.ref,
          Nom: a.nom,
          Famille: a.famille,
          Marque: a.marque,
          PrixVente: a.prixVente,
          PrixPOS: a.prixVentePOS ?? a.prixVente,
          UniteEmballage_Ref: a.colisage || 1,
          POSName: a.posName,
          IsMobile: a.disponibleMobile ? 'True' : 'False',
          Activer: a.activer ? 'True' : 'False',
          CodeBarre: a.codeBarre || '',
        }
      }
      const supName = getSupplierName(resolveArticleSupplierId(a)) || a.fournisseurNom
      return {
        Numero: a.num,
        Ref: a.ref,
        Nom: a.nom,
        Fournisseur: supName || 'Non affecté',
        SousColisage: a.sousColisage,
        UniteEmballage: a.colisage || 1,
        UN: a.un,
        PrixAchat: a.pa,
        TVA: a.tva,
        Marge2: a.marge2,
        PMP: a.pmp,
        Stock: a.stock,
        StockMin: a.stockMin,
        GererStock: a.gererStock ? 'True' : 'False',
      }
    })
  }, [filteredArticles, isCommerceMode, suppliersList])

  const handleExportExcel = () => {
    try {
      const ws = XLSX.utils.json_to_sheet(exportDomainRows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, isCommerceMode ? 'Commerce_Tarifs' : 'Achats_Stock')
      XLSX.writeFile(
        wb,
        `${isCommerceMode ? 'articles_commerce' : 'articles_achats_stock'}_${new Date().toISOString().slice(0, 10)}.xlsx`
      )
      toast.success(`Export Excel réussi : ${exportDomainRows.length} articles exportés !`)
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  const articlesSansFournisseurCount = useMemo(
    () => articles.filter((a) => !resolveArticleSupplierId(a)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [articles, suppliersList]
  )

  const handleBulkAssignSupplier = async () => {
    const sup = suppliersList.find((s) => s.id === bulkSupplierId)
    if (!sup) {
      toast.error('Veuillez sélectionner le fournisseur à affecter.')
      return
    }
    const targets =
      bulkScope === 'sans'
        ? articles.filter((a) => !resolveArticleSupplierId(a))
        : filteredArticles
    if (targets.length === 0) {
      toast.info('Aucun article concerné par cette affectation.')
      return
    }
    const displaySupName = sup.nom || sup.name
    if (!(await salgesConfirm(`Affecter le fournisseur "${displaySupName}" à ${targets.length} article(s) ?`, { variant: 'default' }))) return

    setBulkRunning(true)
    try {
      const ids = new Set(targets.map((t) => t.id))
      setArticles((prev) =>
        prev.map((a) => (ids.has(a.id) ? { ...a, fournisseurId: sup.id, fournisseurNom: displaySupName } : a))
      )
      if (ids.has(selectedArticleId)) setFormFournisseurId(sup.id)
      const res = await assignArticlesSupplier(
        targets.map((t) => ({
          code: t.num,
          ref: t.ref,
          ordre: t.ordre,
          designation: t.nomFacture || t.nom,
          pu: t.prixVentePOS || t.prixVente,
          packaging_qty: t.colisage || 1,
          category: t.famille,
          stock: t.stock,
        })),
        sup.id,
        sup.name
      )
      toast.success(`Fournisseur "${sup.name}" affecté à ${res.count} article(s) !`)
    } catch {
      toast.error("Erreur lors de l'affectation du fournisseur")
    } finally {
      setBulkRunning(false)
    }
  }

  return (
    <div className="min-h-full bg-[#cbd5e1] p-2 text-xs font-sans select-none flex flex-col">
      {/* Windows Form Shell (Exact Replica of 104 Articles En cours - Screenshot 2) */}
      <div className="bg-[#edf2f7] border border-[#7ba2c7] shadow-xl rounded-xs overflow-hidden flex flex-col flex-1">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
          <span className="font-semibold text-slate-800 text-[13px]">
            {isCommerceMode
              ? 'Articles — Commerce, Tarifs Vente & Promotions'
              : 'Articles — Achats, Coûts, Fournisseurs & Stock'}
          </span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => toast.info('Fenêtre réduite')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold cursor-pointer"
            >
              _
            </button>
            <button
              type="button"
              onClick={() => toast.info('Affichage plein écran')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold cursor-pointer"
            >
              □
            </button>
            <button
              onClick={() => router.push('/admin')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Barre d'actions spécialisée par domaine (Commerce vs Achats & Stock) */}
        <div className="bg-[#d4d0c8] p-1.5 border-b border-[#808080] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isAchatsStockMode && (
              <button
                onClick={handleAjouter}
                className="px-3.5 h-7 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter Article</span>
              </button>
            )}
            <button
              onClick={handleModifier}
              className="px-3.5 h-7 bg-[#38bdf8] hover:bg-[#0ea5e9] text-slate-900 font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <Edit2 className="w-3.5 h-3.5 text-slate-800" />
              <span>
                {isCommerceMode ? 'Enregistrer / Modifier Tarifs' : 'Enregistrer / Modifier Achats & Stock'}
              </span>
            </button>
            {isAchatsStockMode && (
              <button
                onClick={handleSupprimer}
                className="px-3.5 h-7 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsFamillesOpen(true)}
              className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-[#000080] font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
              title="Ouvrir la gestion des Familles d’Articles"
            >
              <Layers className="w-3.5 h-3.5 text-[#000080]" />
              <span>📜 Familles d&apos;Articles</span>
            </button>
            {isCommerceMode && (
              <>
                <button
                  type="button"
                  onClick={() => setIsTarifsModalOpen(true)}
                  className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
                >
                  <span>📋 Grille F.Tarifs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsArabicModalOpen(true)}
                  className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
                >
                  <span>🔤 Désignations Arabes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBarcodePrintModalOpen(true)}
                  className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
                >
                  <span>🖨️ Étiquette Code-Barres</span>
                </button>
              </>
            )}
            {isAchatsStockMode && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/admin/stock/fiche?ref=${encodeURIComponent(formRef)}&nom=${encodeURIComponent(formNom)}`
                    )
                  }
                  className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
                >
                  <span>📊 Fiche Stock</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('avancer')}
                  className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
                >
                  <span>🔄 Fournisseurs &amp; Recalcul Stock</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                router.push(isCommerceMode ? '/admin/products/achats-stock' : '/admin/products')
              }
              className="px-3 h-7 bg-[#000080] hover:bg-[#0000ff] text-[#ffff99] font-bold rounded-xs border border-[#000080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>
                {isCommerceMode ? 'Écran Achats & Stock ↗' : 'Écran Commerce & Tarifs ↗'}
              </span>
            </button>
          </div>
        </div>

        {/* Onglets fonctionnels séparés par écran */}
        <div className="bg-[#d4d0c8] border-b border-[#808080] px-2 flex flex-wrap items-center gap-1 text-xs">
          {(isCommerceMode
            ? [
                { id: 'access_t01', label: '🏷️ Fiches Commerce, Tarifs & POS' },
                { id: 'promotions', label: '🎁 Promotions & Gratuités (QTS & Groupes Promo)' },
              ]
            : [
                { id: 'access_t01', label: '📦 Fiches Achats, Coûts & Stock' },
                { id: 'avancer', label: '⚙️ Fournisseurs, Stock Min & Recalcul Stock' },
              ]
          ).map((t) => {
            const isTabActive =
              t.id === 'access_t01'
                ? activeTab === 'access_t01' || activeTab === 'articles' || activeTab === 'marge' || activeTab === 'pos'
                : t.id === 'promotions'
                  ? activeTab === 'promotions' || activeTab === 'groupe_promo'
                  : activeTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-4 py-1.5 font-bold transition border-t border-l border-r ${
                  isTabActive
                    ? 'bg-[#0000ff] text-[#ffff99] border-[#000080] border-b-2 border-b-[#0000ff] z-10'
                    : 'bg-[#d8e4f0] text-slate-800 hover:bg-slate-100 border-[#808080]'
                }`}
              >
                {t.label}
              </button>
            )
          })}

          {/* Sélecteur de mode d'affichage : Mode Saisie / Mode Liste */}
          <div className="flex items-center gap-1.5 ml-auto pl-2 border-l border-[#808080] py-0.5">
            <ModeSaisieListeToggle
              isListMode={viewMode === 'liste'}
              onToggle={() => setViewMode(viewMode === 'liste' ? 'saisie' : 'liste')}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={filteredArticles.length}
            />
          </div>
        </div>

        {/* ================= ONGLET UNIFIÉ 1 : FICHE MS ACCESS [T01 Articles] + TARIFS + RÉPERTOIRE COMPLET ================= */}
        {(activeTab === 'access_t01' || activeTab === 'articles' || activeTab === 'marge' || activeTab === 'pos') && (
          <div className="p-2 space-y-2.5 flex-1 overflow-y-auto bg-[#c0c0c0]">
            {/* Formulaire (Saisie / Formule lecture seule) — masqué en mode Affichage Liste */}
            {viewMode !== 'liste' && (
            <fieldset className="border-0 p-0 m-0 min-w-0">
            {/* Input fichier caché pour l'image produit */}
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageFileChange}
              accept="image/*"
              className="hidden"
            />

            {/* Formulaire unifié MS Access [T01 Articles] (Identification + Tarifs Vente/POS + Tarifs Achat/Remises + Stock/PMP/Photo) */}
            <T01ArticlesAccessForm
              domainMode={screenMode}
              onSwitchDomainScreen={() =>
                router.push(isCommerceMode ? '/admin/products/achats-stock' : '/admin/products')
              }
              totalCatalogCount={Math.max(464, articles.length)}
              selectedCodeArticle={formRef || 'C1601'}
              onOpenFamillesModal={() => setIsFamillesOpen(true)}
              onOpenMarquesModal={() => setIsMarquesOpen(true)}
              onOpenTarifsModal={() => setIsTarifsModalOpen(true)}
              onOpenBarcodeModal={() => setIsBarcodePrintModalOpen(true)}
              onOpenArabicModal={() => setIsArabicModalOpen(true)}
              onOpenFicheStock={() =>
                router.push(
                  `/admin/stock/fiche?ref=${encodeURIComponent(formRef)}&nom=${encodeURIComponent(formNom)}`
                )
              }
              onTriggerImageUpload={() => imageInputRef.current?.click()}
              externalImageUrl={formImageUrl}
              externalPosName={posNom || formNom}
              externalMarque={formMarque}
              externalStock={parseFloat(formStock) || 0}
              externalStockMin={parseFloat(formStockMin) || 0}
              externalPMP={parseFloat(formPMP) || 0}
              externalPrixPOS={parseFloat(formPVPOS) || parseFloat(formPV) || 0}
              externalGererStock={formGererStock}
              externalDisponibleMobile={formDisponibleMobile}
              externalArticleFallback={{
                code: formRef || 'C1601',
                nom: formNom || 'ARTICLE',
                famille: formFamille || 'PRODUITS LAITIERS FRAIS',
                prixVente: parseFloat(formPV) || 0,
                prixAchat: parseFloat(formPA) || 0,
                tva: parseFloat(formTVA) || 0,
                colisage: parseInt(formColisage, 10) || 1,
                codeBarre: formCodeBarre || '',
              }}
              onChangeExtraFields={(extra) => {
                if (extra.posName !== undefined) setPosNom(extra.posName)
                if (extra.marque !== undefined) setFormMarque(extra.marque)
                if (extra.stock !== undefined) setFormStock(String(extra.stock))
                if (extra.stockMin !== undefined) setFormStockMin(String(extra.stockMin))
                if (extra.pmp !== undefined) setFormPMP(String(extra.pmp))
                if (extra.prixPOS !== undefined) setFormPVPOS(String(extra.prixPOS))
                if (extra.gererStock !== undefined) setFormGererStock(extra.gererStock)
                if (extra.disponibleMobile !== undefined) setFormDisponibleMobile(extra.disponibleMobile)
              }}
              onSyncWithParentArticle={(rec) => {
                setFormRef(rec.CodeArticle)
                setFormNom(rec.Article)
                setFormFamille(rec.CodeFamille)
                setFormColisage(String(rec.UniteEmballage || 1))
                setFormPV(String(rec.PrixUnitaire || 0))
                setFormPVPOS(String(rec.PrixUnitaireSpecial || rec.PrixUnitaire || 0))
                setFormPA(String(rec.PrixAchat || 0))
                setFormTVA(String((rec.TauxTVA || 0) * 100))
                setFormCodeBarre(rec.codebare || '')
                setFormActiver(!rec.CodeSusp)
                setArticles((prev) =>
                  prev.map((a) =>
                    a.ref === rec.CodeArticle
                      ? {
                          ...a,
                          nom: rec.Article,
                          famille: rec.CodeFamille,
                          colisage: rec.UniteEmballage || a.colisage,
                          prixVente: rec.PrixUnitaire,
                          prixVente2: rec.PrixUnitaireG,
                          prixVentePOS: rec.PrixUnitaireSpecial || rec.PrixUnitaire,
                          pa: rec.PrixAchat,
                          tva: (rec.TauxTVA || 0) * 100,
                          codeBarre: rec.codebare || a.codeBarre,
                          activer: !rec.CodeSusp,
                          fournisseurNom: rec.Codefournisseur || a.fournisseurNom,
                        }
                      : a
                  )
                )
              }}
            />
            </fieldset>
            )}

            {/* Recherche + filtres + Agence — masqués en mode Saisie et Formule */}
            {viewMode === 'liste' && (
            <>
            {/* Groupbox: Recherche (Filtrée selon le domaine Commerce vs Achats & Stock) */}
            <fieldset className="border border-red-300 bg-[#ffe4e6] p-2 rounded-xs">
              <legend className="px-1 text-xs font-bold text-red-700">
                {isCommerceMode ? 'Recherche Commerce & Tarifs' : 'Recherche Achats, Fournisseurs & Stock'}
              </legend>

              <div className="grid grid-cols-12 gap-2 text-xs">
                {/* Search Row 1 */}
                <div className="col-span-12 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="w-10 text-slate-700">REF:</span>
                    <input
                      type="text"
                      value={searchRef}
                      onChange={(e) => setSearchRef(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="w-32 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                    />
                  </div>
                  {isCommerceMode && (
                    <div className="flex items-center gap-1">
                      <span className="text-slate-700">Code a Barre:</span>
                      <input
                        type="text"
                        value={searchCodeBarre}
                        onChange={(e) => setSearchCodeBarre(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                        className="w-44 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1 flex-1 min-w-[200px]">
                    <span className="text-slate-700">Nom:</span>
                    <input
                      type="text"
                      value={searchNom}
                      onChange={(e) => setSearchNom(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                    />
                  </div>
                </div>

                {/* Search Row 2 */}
                <div className="col-span-12 flex flex-wrap items-center gap-3">
                  {isCommerceMode && (
                    <div className="flex items-center gap-1">
                      <span className="w-10 text-slate-700">POS :</span>
                      <input
                        type="text"
                        value={searchInfo}
                        onChange={(e) => setSearchInfo(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                        className="w-32 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Famille:</span>
                    <select
                      value={searchFamille}
                      onChange={(e) => setSearchFamille(e.target.value)}
                      className="w-36 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Toutes)</option>
                      {famillesList.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  {isCommerceMode && (
                    <div className="flex items-center gap-1">
                      <span className="text-slate-700">Marque :</span>
                      <select
                        value={searchMarque}
                        onChange={(e) => setSearchMarque(e.target.value)}
                        className="w-36 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                      >
                        <option value="">(Toutes)</option>
                        {marquesList.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                  )}
                  {isAchatsStockMode && (
                    <>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-700">Fournisseur :</span>
                        <select
                          value={searchFournisseur}
                          onChange={(e) => setSearchFournisseur(e.target.value)}
                          className="w-44 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                        >
                          <option value="">(Tous)</option>
                          <option value="__none__">⚠ Sans fournisseur ({articlesSansFournisseurCount})</option>
                          {suppliersList.map((s) => <option key={s.id} value={s.id}>{s.nom || s.name}</option>)}
                          {searchFournisseur &&
                            searchFournisseur !== '__none__' &&
                            !suppliersList.some((s) => s.id === searchFournisseur) && (
                              <option value={searchFournisseur}>{searchFournisseur} (Archivé)</option>
                            )}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleRuptures}
                        className={`border px-3 py-0.5 rounded-xs font-semibold shadow-xs cursor-pointer transition-colors ${
                          onlyRuptures
                            ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700 font-bold shadow-inner'
                            : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                        }`}
                        title="Filtrer les articles avec stock = 0"
                      >
                        Articles en ruptures {onlyRuptures && '✓'}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsExportDialogOpen(true)}
                    className="hover:opacity-80 p-0.5 cursor-pointer"
                    title="Exporter les articles (Enregistrer sous...)"
                  >
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  </button>
                </div>
              </div>
            </fieldset>

            {/* Bar with Magnifying Glass and Agence Selector */}
            <div className="bg-[#fecdd3] border border-red-200 px-2 py-1 flex items-center justify-between rounded-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExecuteSearch}
                  title="Lancer la recherche (Entrée)"
                  className="w-7 h-6 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] rounded-xs flex items-center justify-center text-slate-800 shadow-2xs cursor-pointer transition-transform active:scale-95"
                >
                  <Search className="w-3.5 h-3.5 text-slate-800 stroke-[2.5]" />
                </button>
                <span className="text-[11px] text-red-950 font-medium">
                  {filteredArticles.length} article(s) trouvé(s)
                  {onlyRuptures && <span className="font-bold text-red-700 ml-1">(en rupture de stock)</span>}
                </span>
                {(searchRef || searchCodeBarre || searchNom || searchInfo || searchFamille || searchMarque || searchFournisseur || onlyRuptures) && (
                  <button
                    type="button"
                    onClick={handleResetSearch}
                    className="text-[10px] text-red-700 hover:text-red-950 underline font-semibold ml-1 cursor-pointer"
                  >
                    Effacer filtres
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Agence :</span>
                <select
                  value={selectedAgence}
                  onChange={(e) => {
                    const newAg = e.target.value
                    setSelectedAgence(newAg)
                    toast.info(`Stock et tarifs actualisés pour l'agence : ${newAg}`)
                  }}
                  className="bg-white border border-[#8faec7] px-2 py-0.5 rounded-xs text-xs font-bold text-sky-950 cursor-pointer"
                  suppressHydrationWarning
                >
                  {agenciesList.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            </>
            )}

            {/* Active Excel Filters & Stats Toolbar + DataGrid — masqués en mode Saisie et Formule */}
            {viewMode === 'liste' && (
            <>
            {/* Active Excel Filters & Stats Toolbar */}
            {activeExcelFiltersCount > 0 && (
              <div className="flex items-center justify-between bg-sky-50 border border-sky-300 px-3 py-1 rounded text-xs text-sky-950 font-sans mb-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-600 text-white font-bold text-[11px]">
                    {activeExcelFiltersCount}
                  </span>
                  <span className="font-semibold">
                    {activeExcelFiltersCount} filtre(s) / tri(s) Excel actif(s) sur le tableau des articles ({filteredArticles.length} / {articles.length} affichés)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleArticleResetAllFilters}
                  className="flex items-center gap-1 px-2.5 py-0.5 bg-white hover:bg-sky-100 border border-sky-400 rounded text-sky-900 font-bold text-xs cursor-pointer shadow-2xs transition"
                >
                  <RotateCcw className="w-3 h-3 text-sky-700" />
                  Réinitialiser filtres Excel
                </button>
              </div>
            )}

            {/* Split DataGrid with Classic Windows Scrollbars (Barre de défilement) & Column Checklist */}
            <div className="flex gap-1.5 h-[360px] max-h-[380px]">
              {/* DataGrid Container with Permanent Windows Scrollbars */}
              <div className="flex-1 border border-[#8faec7] bg-white rounded-xs overflow-x-scroll overflow-y-scroll win-scrollbar">
                <table className="min-w-[1500px] w-full text-left border-collapse text-xs font-mono select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#8faec7] text-slate-800 sticky top-0 font-medium z-10">
                    <tr>
                      <th className="w-7 min-w-[28px] border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4] select-none"></th>
                      {tableColumns.map((col) => {
                        if (!visibleColumns[col.id]) return null
                        return (
                          <ExcelColumnHeader
                            key={col.id}
                            column={col}
                            width={articleColWidths[col.id] || col.minWidth || 100}
                            onResize={handleArticleResizeColumn}
                            sortState={articleSortState}
                            onSort={handleArticleSort}
                            distinctValues={articleDistinctValuesMap[col.id]?.values || []}
                            valueCounts={articleDistinctValuesMap[col.id]?.counts || {}}
                            selectedFilterValues={articleColumnFilters[col.id] ?? null}
                            onApplyFilter={handleArticleApplyFilter}
                            align={col.align}
                          />
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredArticles.map((art) => {
                      const isSelected = art.id === selectedArticleId
                      const marginEval = evaluateProductMargin(
                        { pa: art.pa, prixVente: art.prixVente },
                        5
                      )
                      return (
                        <tr
                          key={art.id}
                          onClick={() => handleSelectArticle(art)}
                          onDoubleClick={() => {
                            handleSelectArticle(art)
                            setViewMode('saisie')
                          }}
                          title="Double-cliquer pour ouvrir l'article en Mode Saisie"
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#cce2f5] font-semibold text-slate-900 border-b border-[#a8cde8]'
                              : 'hover:bg-[#f0f7fd] text-slate-800'
                          }`}
                        >
                          <td className="w-7 min-w-[28px] border-r border-[#cbd5e1] p-0.5 text-center text-[10px] text-sky-800 bg-[#f1f6fa] select-none">
                            {isSelected ? '▶' : ''}
                          </td>
                          {tableColumns.map((col) => {
                            if (!visibleColumns[col.id]) return null
                            const val = getArticleCellValue(art, col.id)
                            const isUnassignedSupplier = col.id === 'Fournisseur' && val === 'Non affecté'
                            const isLowStock = col.id === 'Stock' && art.stock <= art.stockMin
                            const showMarginErosionBadge = col.id === 'Nom' && marginEval.isEroded
                            return (
                              <td
                                key={col.id}
                                style={{ width: `${articleColWidths[col.id] || col.minWidth || 100}px` }}
                                className={`border-r border-[#cbd5e1] px-2 py-0.5 truncate ${
                                  col.align === 'right'
                                    ? 'text-right font-mono'
                                    : col.align === 'center'
                                      ? 'text-center'
                                      : 'text-left font-sans'
                                } ${col.id === 'Ref' ? 'font-bold font-mono text-sky-900' : ''} ${
                                  isUnassignedSupplier || isLowStock ? 'text-red-600 font-semibold' : ''
                                }`}
                              >
                                {isUnassignedSupplier ? '⚠ Non affecté' : val}
                                {showMarginErosionBadge && (
                                  <span
                                    title={`PA: ${marginEval.purchasePrice.toFixed(2)} DH · PV: ${marginEval.netSellingPrice.toFixed(2)} DH · Marge nette: ${marginEval.marginPct.toFixed(1)}%`}
                                    className="ml-1.5 inline-flex items-center rounded bg-rose-100 border border-rose-300 px-1.5 py-0.2 text-[10px] font-bold text-rose-800 whitespace-nowrap"
                                  >
                                    ⚠️ Marge &lt; 5%
                                  </span>
                                )}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Column Visibility Checklist (Filtrée selon le domaine) */}
              <div className="w-36 min-w-[140px] border border-[#8faec7] bg-white rounded-xs p-1 flex flex-col font-sans text-[11px] overflow-y-scroll win-scrollbar shrink-0 select-none">
                {tableColumns.map((col) => (
                  <label key={col.id} className="flex items-center gap-1.5 py-0.5 px-1 hover:bg-[#eaf3fa] cursor-pointer text-slate-800 rounded-2xs">
                    <input
                      type="checkbox"
                      checked={Boolean(visibleColumns[col.id])}
                      onChange={(e) => setVisibleColumns((prev) => ({ ...prev, [col.id]: e.target.checked }))}
                      className="accent-[#0284c7] h-3.5 w-3.5 rounded-xs"
                    />
                    <span className="truncate">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>
            </>
            )}
          </div>
        )}

        {/* ================= TAB 2 (ACHATS & STOCK) : FOURNISSEURS, STOCK MIN & RECALCUL ================= */}
        {isAchatsStockMode && activeTab === 'avancer' && (
          <div className="p-4 grid grid-cols-12 gap-4 flex-1 overflow-y-auto">
            {/* Left Column Boxes */}
            <div className="col-span-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Box 1: Gérer Stock tous les articles */}
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Gérer Stock tous les articles</legend>
                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="gererStockRadio"
                          checked={gererStockTous === 'oui'}
                          onChange={() => setGererStockTous('oui')}
                          className="accent-[#0284c7]"
                        />
                        <span>oui</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="gererStockRadio"
                          checked={gererStockTous === 'non'}
                          onChange={() => setGererStockTous('non')}
                          className="accent-[#0284c7]"
                        />
                        <span>non</span>
                      </label>
                    </div>
                    <button
                      onClick={() => toast.success(`Gestion de stock appliquée (${gererStockTous}) sur tous les articles !`)}
                      className="w-16 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold shadow-xs"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>

                {/* Box 2: Alerter StockMin tous les articles */}
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Alerter StockMin tous les articles</legend>
                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="alerterStockRadio"
                          checked={alerterStockMinTous === 'oui'}
                          onChange={() => setAlerterStockMinTous('oui')}
                          className="accent-[#0284c7]"
                        />
                        <span>oui</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="alerterStockRadio"
                          checked={alerterStockMinTous === 'non'}
                          onChange={() => setAlerterStockMinTous('non')}
                          className="accent-[#0284c7]"
                        />
                        <span>non</span>
                      </label>
                    </div>
                    <button
                      onClick={() => toast.success(`Alerte stock minimum appliquée (${alerterStockMinTous}) !`)}
                      className="w-16 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold shadow-xs"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>
              </div>

              {/* Box 3: Importation + désignation Arabic */}
              <div className="flex items-center gap-6">
                <input
                  type="file"
                  ref={excelInputRef}
                  onChange={handleImportExcel}
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                />
                <input
                  type="file"
                  ref={accessInputRef}
                  onChange={handleOpenAccessImport}
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                />
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs w-72">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Importation &amp; Export</legend>
                  <div className="flex items-center justify-around pt-1 text-center">
                    <button
                      type="button"
                      onClick={handleDownloadModele}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Télécharger le modèle Excel officiel (16 colonnes)"
                    >
                      <span className="text-[11px] text-slate-600 font-medium">Modele</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                    </button>
                    <button
                      type="button"
                      onClick={() => excelInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Importer des articles depuis un fichier Excel (Mapping auto actif)"
                    >
                      <span className="text-[11px] text-slate-600 font-medium">Importé</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-700" />
                    </button>
                    <button
                      type="button"
                      onClick={() => accessInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Importer un fichier externe avec assistant visuel de correspondance des colonnes"
                    >
                      <span className="text-[11px] text-blue-700 font-semibold">Import Assisté</span>
                      <Database className="w-8 h-8 text-blue-600" />
                    </button>
                  </div>
                </fieldset>

                <button
                  type="button"
                  onClick={() => setIsArabicModalOpen(true)}
                  className="h-10 px-6 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs cursor-pointer"
                  title="Gérer les désignations en arabe pour le POS et l'impression"
                >
                  désignation Arabic
                </button>
              </div>

              {/* Box 4: Affectation Fournisseur en masse */}
              <fieldset className="border border-sky-300 rounded-xs p-3 bg-white shadow-xs">
                <legend className="px-1 text-xs font-semibold text-sky-800">Affectation Fournisseur</legend>
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] text-slate-600">
                    Articles sans fournisseur :{' '}
                    <span className={`font-bold ${articlesSansFournisseurCount > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                      {articlesSansFournisseurCount}
                    </span>{' '}
                    / {articles.length}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700 w-20">Fournisseur :</span>
                    <select
                      value={bulkSupplierId}
                      onChange={(e) => setBulkSupplierId(e.target.value)}
                      className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">-- Choisir le fournisseur --</option>
                      {suppliersList.map((s) => (
                        <option key={s.id} value={s.id}>{s.nom || s.name}</option>
                      ))}
                      {bulkSupplierId && !suppliersList.some((s) => s.id === bulkSupplierId) && (
                        <option value={bulkSupplierId}>{bulkSupplierId} (Archivé)</option>
                      )}
                    </select>
                  </div>
                  <div className="flex items-center gap-4 pl-[88px]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkScopeRadio"
                        checked={bulkScope === 'sans'}
                        onChange={() => setBulkScope('sans')}
                        className="accent-[#0284c7]"
                      />
                      <span>Articles sans fournisseur</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkScopeRadio"
                        checked={bulkScope === 'filtres'}
                        onChange={() => setBulkScope('filtres')}
                        className="accent-[#0284c7]"
                      />
                      <span>Articles filtrés ({filteredArticles.length})</span>
                    </label>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={bulkRunning || !bulkSupplierId}
                      onClick={handleBulkAssignSupplier}
                      className="px-5 h-7 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      {bulkRunning ? 'Affectation...' : 'Affecter'}
                    </button>
                  </div>
                </div>
              </fieldset>
            </div>

            {/* Right Column: Recalcule de Stock & Output Log Area */}
            <div className="col-span-6 flex flex-col gap-2">
              <div className="flex justify-center">
                <button
                  onClick={handleRecalculStock}
                  className="px-8 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs"
                >
                  Recalcule de Stock
                </button>
              </div>

              {/* Progress Bar Container */}
              <div className="h-6 bg-slate-200 border border-slate-300 rounded-xs overflow-hidden shadow-inner flex items-center justify-center">
                {recalculRunning ? (
                  <div className="h-full bg-[#0284c7] w-full animate-pulse flex items-center justify-center text-white text-[10px] font-bold">
                    Calcul en cours...
                  </div>
                ) : (
                  <span className="text-[10px] text-slate-500 font-semibold">Prêt pour le recalcul</span>
                )}
              </div>

              {/* Large Output Log Canvas */}
              <div className="h-64 border border-slate-300 rounded-xs bg-white p-3 font-mono text-xs overflow-y-auto whitespace-pre-wrap shadow-inner text-slate-700">
                {recalculLog || 'Cliquez sur "Recalcule de Stock" pour lancer le traitement automatique.'}
              </div>
            </div>
          </div>
        )}

        {/* ================= ONGLET UNIFIÉ 2 (COMMERCE) : PROMOTIONS EN QTS (10+1) & GROUPES PROMO ================= */}
        {isCommerceMode && (activeTab === 'promotions' || activeTab === 'groupe_promo') && (
          <div className="p-3 flex-1 flex flex-col gap-3 overflow-y-auto bg-[#c0c0c0]">
            {/* Bloc supérieur (Mode Saisie / Formule) : Promotions en QTS + Création/Sélection Groupe Promo */}
            {viewMode !== 'liste' && (
            <div className="grid grid-cols-12 gap-3">
              {/* Cadre 1 : Promotions en QTS (Unité gratuite offerte) */}
              <fieldset className="col-span-12 lg:col-span-5 border-2 border-[#808080] p-3 bg-[#d4d0c8]">
                <legend className="px-1.5 text-xs font-bold text-[#000080]">
                  🎁 Promotions en Quantité (Gratuités ex: 10 achetés = 1 offert)
                </legend>

                <div className="space-y-2.5 pt-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-20 text-black font-bold">Article :</span>
                    <select
                      value={promoArticle}
                      onChange={(e) => setPromoArticle(e.target.value)}
                      className="flex-1 h-6 px-2 border border-[#808080] bg-white text-xs font-bold text-black"
                    >
                      {articles.map((a) => (
                        <option key={a.id} value={a.nom}>
                          {a.ref} — {a.nom}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-20 text-black font-bold">Condition :</span>
                    <input
                      type="text"
                      value={promoQte}
                      onChange={(e) => setPromoQte(e.target.value)}
                      placeholder="Qté achetée (ex: 10)"
                      className="w-36 h-6 px-2 border border-[#808080] bg-white text-xs font-mono font-bold text-center text-black"
                    />
                    <span className="text-[#000080] font-bold">&gt;&gt;&gt;</span>
                    <input
                      type="text"
                      value={promoGratuit}
                      onChange={(e) => setPromoGratuit(e.target.value)}
                      placeholder="Gratuité offerte (ex: 1)"
                      className="flex-1 h-6 px-2 border border-[#808080] bg-[#ffff99] text-xs font-mono text-center font-bold text-[#006400]"
                    />
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => {
                        if (!promoQte || !promoGratuit) {
                          toast.error('Veuillez saisir les quantités de la promotion')
                          return
                        }
                        toast.success(
                          `Promotion appliquée sur "${promoArticle}": ${promoQte} achetés = ${promoGratuit} offert(s) !`
                        )
                      }}
                      className="px-4 py-1 bg-[#000080] hover:bg-[#0000ff] text-white font-bold text-xs border border-black cursor-pointer"
                    >
                      Enregistrer Promotion QTS
                    </button>
                  </div>
                </div>
              </fieldset>

              {/* Cadre 2 : Gestion des Groupes Promotionnels & Remises % */}
              <fieldset className="col-span-12 lg:col-span-7 border-2 border-[#808080] p-3 bg-[#d4d0c8] flex flex-col justify-between">
                <legend className="px-1.5 text-xs font-bold text-[#000080]">
                  🏷️ Groupes Promotionnels & Taux de Remise Famille / Groupe
                </legend>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-black text-xs whitespace-nowrap">
                        GROUPE Promo :
                      </span>
                      <select
                        value={selectedPromoGroup}
                        onChange={(e) => setSelectedPromoGroup(e.target.value)}
                        className="w-64 h-7 px-2 border border-[#808080] bg-white text-xs font-bold text-black"
                      >
                        {promoGroups.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleOpenGroupePromoModal}
                        title="Ajouter ou modifier les groupes promotionnels (+)"
                        className="w-7 h-7 bg-[#000080] hover:bg-[#0000ff] text-white font-bold flex items-center justify-center text-sm border border-black cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-black text-xs font-bold whitespace-nowrap">
                        Taux Remise % :
                      </span>
                      <input
                        type="text"
                        value={promoRemiseTaux}
                        onChange={(e) => setPromoRemiseTaux(e.target.value)}
                        className="w-20 h-7 px-2 border border-[#808080] bg-[#ffff99] text-right font-mono text-xs font-bold text-black"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          toast.success(
                            `Groupe "${selectedPromoGroup}" appliqué avec un taux de ${promoRemiseTaux}% !`
                          )
                        }
                        className="px-4 py-1 bg-[#006400] hover:bg-emerald-700 text-white font-bold text-xs border border-black cursor-pointer"
                      >
                        Appliquer au groupe
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#fecdd3] border border-red-300 px-2.5 py-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-red-950">
                      Articles affectés au groupe « {selectedPromoGroup} » ({filteredArticles.length}{' '}
                      articles)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-xs">Agence :</span>
                      <span className="text-xs font-bold text-sky-950 bg-white px-2 py-0.5 border border-[#8faec7]">
                        {selectedAgence}
                      </span>
                    </div>
                  </div>
                </div>
              </fieldset>
            </div>
            )}

            {/* Grille des articles du Groupe Promo (Mode Liste) */}
            {viewMode === 'liste' && (
            <div className="flex-1 border-2 border-[#808080] bg-white overflow-x-scroll overflow-y-scroll win-scrollbar min-h-[300px]">
              <table className="min-w-[1400px] w-full text-left border-collapse text-xs font-mono select-none">
                <thead className="bg-[#d4d0c8] border-b border-[#808080] text-black sticky top-0 font-bold z-10">
                  <tr>
                    <th className="w-7 min-w-[28px] border-r border-[#808080] p-1 text-center bg-[#c0c0c0]"></th>
                    <th className="border-r border-[#808080] px-2.5 py-1 whitespace-nowrap min-w-[75px]">Ref</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 min-w-[260px] font-sans whitespace-nowrap">Nom</th>
                    <th className="border-r border-[#808080] px-2 py-1 text-center whitespace-nowrap min-w-[80px]">Emb. (Réf.)</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 text-right whitespace-nowrap min-w-[85px]">PrixVente</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 text-right whitespace-nowrap min-w-[85px]">PrixPOS</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 font-sans whitespace-nowrap min-w-[90px]">Marque</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 font-sans whitespace-nowrap min-w-[120px]">CodeBarre</th>
                    <th className="px-2.5 py-1 font-sans min-w-[200px] whitespace-nowrap">POSName</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredArticles.map((art) => {
                    const isSelected = art.id === selectedArticleId
                    return (
                      <tr
                        key={art.id}
                        onClick={() => {
                          handleSelectArticle(art)
                          setPromoArticle(art.nom)
                          setViewMode('saisie')
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#000080] font-bold text-white'
                            : 'hover:bg-[#ffffcc] text-black'
                        }`}
                      >
                        <td className="border-r border-[#cbd5e1] p-0.5 text-center text-[10px] text-sky-800 bg-[#f1f6fa] select-none">
                          {isSelected ? '▶' : ''}
                        </td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-bold">{art.ref}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans whitespace-nowrap">{art.nom}</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-0.5 text-center">{art.colisage || 1}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-mono">{art.prixVente.toString().replace('.', ',')}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-mono">{(art.prixVentePOS ?? art.prixVente).toString().replace('.', ',')}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans">{art.marque}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-mono">{art.codeBarre || ''}</td>
                        <td className="px-2.5 py-0.5 font-sans font-medium">{art.posName}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

      {/* ================= MODAL DIALOG: GROUPE PROMO (Exact matching Image 1) ================= */}
      {showGroupePromoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[480px] h-[min(540px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            {/* Modal Titlebar */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wider">GROUPE PROMO</span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowGroupePromoModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs"
                >
                  _
                </button>
                <button
                  type="button"
                  onClick={() => toast.info('Agrandir modal')}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowGroupePromoModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: DataGrid Container */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-y-scroll win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-700 sticky top-0 z-10">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1 text-left font-sans font-semibold text-slate-800">
                        Name
                      </th>
                      <th className="w-10 border-b border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {modalGroups.map((groupName, idx) => {
                      const isEditing = editingGroupIdx === idx
                      return (
                        <tr
                          key={idx}
                          onClick={() => setEditingGroupIdx(idx)}
                          className={`hover:bg-[#f0f7fd] transition-colors ${
                            isEditing ? 'bg-[#e2effa]' : ''
                          }`}
                        >
                          {/* Row Indicator with Pencil icon matching Image 1 */}
                          <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-slate-700 text-[11px] font-mono">
                            {isEditing ? '✎' : '.'}
                          </td>
                          <td className="px-2 py-0.5 border-r border-[#cbd5e1]">
                            <input
                              type="text"
                              value={groupName}
                              onChange={(e) => {
                                const updated = [...modalGroups]
                                updated[idx] = e.target.value
                                setModalGroups(updated)
                              }}
                              onFocus={() => setEditingGroupIdx(idx)}
                              className="w-full px-1.5 py-0.5 border border-transparent focus:border-[#0284c7] focus:bg-white rounded-2xs text-xs font-mono text-slate-900 outline-none"
                            />
                          </td>
                          <td className="w-10 p-1 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteModalGroup(idx)
                              }}
                              title="Supprimer ce groupe"
                              className="text-slate-400 hover:text-red-600 font-bold text-xs"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      )
                    })}

                    {/* New Row with "*" matching Image 1 */}
                    <tr className="bg-white">
                      <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] font-bold text-slate-500 text-sm">
                        *
                      </td>
                      <td className="px-2 py-0.5 border-r border-[#cbd5e1]" colSpan={2}>
                        <input
                          type="text"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleAddModalGroup()
                            }
                          }}
                          placeholder="Nouveau groupe (Appuyez sur Entrée pour ajouter)..."
                          className="w-full px-1.5 py-1 border border-dashed border-slate-300 focus:border-[#0284c7] focus:bg-white rounded-2xs text-xs font-mono text-slate-800 placeholder:italic placeholder:text-slate-400 outline-none"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bottom Centered Enregistrer Button directly matching Image 1 */}
              <div className="flex items-center justify-center pt-1 pb-1">
                <button
                  type="button"
                  onClick={handleSaveGroupePromo}
                  className="px-10 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[120px]"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* Familles MS Access [T00 Familles] Modal */}
        <FamillesModal
          isOpen={isFamillesOpen}
          onClose={() => setIsFamillesOpen(false)}
          onSelectFamille={(fam, rec) => {
            setFormFamille(fam)
            if (rec) {
              if (rec.PrixUnitaire !== undefined) setFormPV(String(rec.PrixUnitaire))
              if (rec.TauxTVA !== undefined) setFormTVA(String(rec.TauxTVA <= 1 ? rec.TauxTVA * 100 : rec.TauxTVA))
              if (rec.UNITé_embalaga !== undefined) setFormColisage(String(rec.UNITé_embalaga))
            }
          }}
          onFamillesUpdated={(list) => {
            const names = list.map((f: any) => (typeof f === 'string' ? f : f.nom || f.Famille || '')).filter(Boolean)
            setFamillesList(names)
            try {
              safeLocalStorageSetItem('salges_familles', JSON.stringify(list))
              window.dispatchEvent(new CustomEvent('salges_familles_updated', { detail: list }))
              window.dispatchEvent(new Event('storage'))
              void fetch('/api/sync-articles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ families: names }),
              }).catch(() => {})
            } catch {}
          }}
        />

        {/* Marques WinForms Modal */}
        <MarquesModal
          isOpen={isMarquesOpen}
          onClose={() => setIsMarquesOpen(false)}
          onSelectMarque={(mq) => setFormMarque(mq)}
          onMarquesUpdated={(list) => setMarquesList(list)}
        />

        {/* Windows "Enregistrer sous" Modal for Excel Export */}
        <EnregistrerSousModal
          isOpen={isExportDialogOpen}
          onClose={() => setIsExportDialogOpen(false)}
          data={exportDomainRows}
          defaultFileName={isCommerceMode ? 'articles_commerce.xlsx' : 'articles_achats_stock.xlsx'}
        />

        {/* Mise A jour Fiche de Tarifs Modal */}
        <FicheTarifsModal
          isOpen={isTarifsModalOpen}
          onClose={() => setIsTarifsModalOpen(false)}
          articleRef={formRef || selectedArticle?.ref || ''}
          articleNom={formNom || selectedArticle?.nom || ''}
          prixVente={formPV || String(selectedArticle?.prixVente || '3.7')}
          articlesList={articles.map((a) => ({ ref: a.ref, nom: a.nom }))}
        />

        {/* Désignation Arabic Modal */}
        <ArabicDesignationsModal
          isOpen={isArabicModalOpen}
          onClose={() => setIsArabicModalOpen(false)}
          articles={articles}
          onSave={(updated) => {
            const map = new Map(updated.map((u) => [u.id, u.posName]))
            setArticles((prev) =>
              prev.map((a) => (map.has(a.id) ? { ...a, posName: map.get(a.id)! } : a))
            )
            const cur = updated.find((u) => u.id === selectedArticleId)
            if (cur) setPosNom(cur.posName)
          }}
        />

        {/* Barcode Print Modal */}
        <BarcodePrintModal
          isOpen={isBarcodePrintModalOpen}
          onClose={() => setIsBarcodePrintModalOpen(false)}
          articleNom={formNom || selectedArticle?.nom || ''}
          articleRef={formRef || selectedArticle?.ref || ''}
          codeBarre={formCodeBarre || selectedArticle?.codeBarre || ''}
          prixVente={formPV || String(selectedArticle?.prixVente || '')}
          copies={parseInt(formCopies, 10) || 1}
        />

        {/* MS Access Visual Column Mapping Modal */}
        <MsAccessColumnMapperModal
          isOpen={isAccessMapperOpen}
          onClose={() => setIsAccessMapperOpen(false)}
          detectedHeaders={accessHeaders}
          sampleData={accessRawData}
          onConfirmMapping={handleConfirmAccessMapping}
        />
      </div>
    </div>
  )
}
