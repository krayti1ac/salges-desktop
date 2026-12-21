'use client'

import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Wrench,
  Snowflake,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MapPin,
  Share2,
  Search,
  Plus,
  FileSpreadsheet,
  Printer,
  ShieldAlert,
  CalendarDays,
  Truck,
  Send,
  Settings2,
  Save,
  RefreshCw,
  Copy,
  X,
  Thermometer,
  MessageCircle,
  ClipboardCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import {
  getCachedControlVentesArchive,
  loadControlVentesArchive,
} from '@/lib/control-ventes/archive-loader'
import {
  getMdfActions,
  updateMdfActionStatus,
  reportNewFrigoBreakdown,
  getMdfResponsibleConfig,
  saveMdfResponsibleConfig,
} from '@/lib/actions/mdf'
import {
  getMdfVendeurBreakdown,
  getClientsFrequaMatrix,
  parseCoordinatesFromUrl,
  type ControlVentesArchiveData,
  type MdfVendeurRow,
  type ClientsFrequaRow,
} from '@/lib/msAccessControlVentesEngine'
import {
  MDF_COMMON_PROBLEM_TYPES,
  buildMdfWhatsAppReportMessage,
  buildResponsableMdfWhatsAppUrl,
  extractFridgeCodeFromText,
  resolveMdfMapsLink,
  type MdfAuditStatus,
  type MdfResponsibleWhatsappConfig,
  type MdfTraitementStatus,
} from '@/lib/mdf-whatsapp'
import { getVendeursList } from '@/lib/user-vendeurs'
import { useLanguage } from '@/lib/context/LanguageContext'
import { formatDate } from '@/lib/utils'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

// Interface matching T00ACTIONS & Mdf_listeDmdReparations + POS Fridge Inspection Reports
export interface MdfActionItem {
  id: number
  dateAction: string
  createdAt?: string
  dateReparation?: string
  refClient: string
  clientNom: string
  clientTel: string
  clientAdresse: string
  secteur: string
  vendeur: string
  vendeurTel: string
  codeFrigo: string
  serialFrigo?: string
  modeleFrigo: string
  typePanne?: string
  obsFrigo: string
  obsReparation?: string
  technicienNom?: string
  tempC?: string
  auditStatus?: MdfAuditStatus
  statutTraitement?: MdfTraitementStatus
  whatsappDispatchedAt?: string
  source?: 'POS_AUDIT' | 'POS_VISITE' | 'DESKTOP'
  pbFrigo: boolean
  dmd: boolean
  sendFrigoriste: boolean
  sendSociete: boolean
  traite: boolean
  latitude?: number
  longitude?: number
  gpsAlternatif?: string
  periodeJours: number
}

// Interface matching T_lISTEMDF
export interface MdfParcItem {
  code: string
  serial: string
  clientCode: string
  clientNom: string
  frigo: string
  etat: 'ACTIF' | 'EN_PANNE' | 'PERDU' | 'RETOUR_DEPOT'
  type: string
  secteur: string
  vendeur: string
  caMensuelMoyen: number
}

const SEED_ACTIONS: MdfActionItem[] = [
  {
    id: 280,
    dateAction: '2026-10-24',
    refClient: '1105',
    clientNom: 'ALILOU MOHAMED - EPICERIE ENNAKHIL',
    clientTel: '0661234567',
    clientAdresse: 'RUE MOHAMED V, NADOR',
    secteur: 'ART.N',
    vendeur: '105:SAID KENCHOUR',
    vendeurTel: '0667650935',
    codeFrigo: 'EVR12001501072',
    serialFrigo: '111504822',
    modeleFrigo: 'EVR 2016 (1ère gén)',
    typePanne: 'PB REFROIDISSEMENT',
    obsFrigo: 'Compresseur très chaud, ne refroidit plus le lait',
    statutTraitement: 'ENVOYE_RESPONSABLE',
    pbFrigo: true,
    dmd: true,
    sendFrigoriste: true,
    sendSociete: false,
    traite: false,
    latitude: 35.1741,
    longitude: -2.9287,
    periodeJours: 4,
  },
  {
    id: 279,
    dateAction: '2026-10-26',
    refClient: '1420',
    clientNom: 'BOUZIANE ABDELKADER - SUPERETTE SELOUANE',
    clientTel: '0662334455',
    clientAdresse: 'CENTRE SELOUANE, LOT RIAD',
    secteur: 'SLW.C',
    vendeur: '309:FATAH ABDELKADER',
    vendeurTel: '0667650945',
    codeFrigo: 'EVR06501500352',
    serialFrigo: '111504278',
    modeleFrigo: 'EVR 2016 (1ère gén)',
    typePanne: 'RESSORT PORTE',
    obsFrigo: 'RESSORT PORTE — Joint de porte déchiré',
    statutTraitement: 'NOUVEAU',
    pbFrigo: true,
    dmd: false,
    sendFrigoriste: false,
    sendSociete: false,
    traite: false,
    latitude: 35.0742,
    longitude: -2.9412,
    periodeJours: 2,
  },
]

const SEED_PARC: MdfParcItem[] = [
  {
    code: 'EVR12001501072',
    serial: '111504822',
    clientCode: '1445',
    clientNom: 'AHMED BENALI - SUPERETTE MED V',
    frigo: 'EVR 2016 (1ère gén) - N° 111504822',
    etat: 'ACTIF',
    type: '2P',
    secteur: 'ART.N',
    vendeur: '105:SAID KENCHOUR',
    caMensuelMoyen: 4200,
  },
]

const MODULE_NOW = Date.now()

export default function GestionMdfPage() {
  const { isAr } = useLanguage()

  const [activeTab, setActiveTab] = useState<
    'reparations' | 'parc' | 'faible_rentabilite' | 'mdf_vendeur' | 'frequa'
  >('reparations')

  const [archiveData, setArchiveData] = useState<ControlVentesArchiveData>(() =>
    getCachedControlVentesArchive()
  )

  useEffect(() => {
    let active = true
    void loadControlVentesArchive().then((archive) => {
      if (active) setArchiveData(archive)
    })
    return () => {
      active = false
    }
  }, [])

  // Reference maps from CONTROL VENTES.accdb (loaded lazily from server-only API)
  const clientsMap = useMemo(() => {
    const map = new Map<string, any>()
    const rawClients: any[] = archiveData.clients || []
    rawClients.forEach((c) => {
      map.set(String(c.Code).trim(), c)
    })
    return map
  }, [archiveData.clients])

  const frigoByClientMap = useMemo(() => {
    const byClient = new Map<string, { code: string; serial: string; type: string }>()
    const byCode = new Map<string, { code: string; serial: string; type: string }>()
    const rawFrigos: any[] = archiveData.frigos || []
    rawFrigos.forEach((f) => {
      const entry = {
        code: String(f.code || '').trim(),
        serial: String(f.frigo || '').trim(),
        type: String(f.TYPE || '2P').trim(),
      }
      const cCode = String(f.CodeClient || '').trim()
      if (cCode) byClient.set(cCode, entry)
      if (entry.code) byCode.set(entry.code.toUpperCase(), entry)
    })
    return { byClient, byCode }
  }, [archiveData.frigos])

  const vendeurTelMap = useMemo(() => {
    const map = new Map<string, string>()
    const rawVendeurs: any[] = archiveData.vendeurs || []
    rawVendeurs.forEach((v) => {
      const label = String(v.vendeur || '').trim()
      const tel = String(v.TelVendeur || '').trim()
      if (!label || !tel) return
      map.set(label.toLowerCase(), tel)
      const code = label.includes(':') ? label.split(':')[0].trim().toLowerCase() : ''
      if (code) {
        map.set(code, tel)
        map.set(code.replace(/^0+/, ''), tel)
      }
      if (v['N°'] !== undefined) {
        map.set(String(v['N°']), tel)
      }
    })
    return map
  }, [archiveData.vendeurs])

  const resolveSellerPhone = useCallback(
    (vendeurRaw?: string): string => {
      if (!vendeurRaw) return ''
      const clean = String(vendeurRaw).trim().toLowerCase()
      if (!clean) return ''
      const direct = vendeurTelMap.get(clean)
      if (direct) return direct
      const code = clean.includes(':') ? clean.split(':')[0].trim() : clean
      return vendeurTelMap.get(code) || vendeurTelMap.get(code.replace(/^0+/, '')) || ''
    },
    [vendeurTelMap]
  )

  const enrichActionItem = useCallback(
    (item: MdfActionItem): MdfActionItem => {
      const refClient = String(item.refClient || '').trim()
      const embedded =
        extractFridgeCodeFromText(item.codeFrigo) ||
        extractFridgeCodeFromText(item.clientNom) ||
        ''
      const refFrigo =
        (refClient && frigoByClientMap.byClient.get(refClient)) ||
        (embedded && frigoByClientMap.byCode.get(embedded.toUpperCase())) ||
        undefined

      const codeFrigo =
        (item.codeFrigo && !item.codeFrigo.startsWith('MDF-') ? item.codeFrigo : '') ||
        refFrigo?.code ||
        embedded ||
        item.codeFrigo ||
        `MDF-${refClient || item.id}`

      const serialFrigo = item.serialFrigo || refFrigo?.serial || undefined
      const vendeurTel = item.vendeurTel || resolveSellerPhone(item.vendeur)
      const periodeJours = item.dateAction
        ? Math.max(0, Math.floor((Date.now() - new Date(item.dateAction).getTime()) / (1000 * 3600 * 24)))
        : item.periodeJours || 0

      const statutTraitement: MdfTraitementStatus =
        item.statutTraitement ||
        (item.traite
          ? 'TRAITE'
          : item.sendFrigoriste
          ? 'ENVOYE_RESPONSABLE'
          : 'NOUVEAU')

      return {
        ...item,
        codeFrigo,
        serialFrigo,
        vendeurTel,
        periodeJours,
        statutTraitement,
      }
    },
    [frigoByClientMap, resolveSellerPhone]
  )

  const realParcList: MdfParcItem[] = useMemo(() => {
    if (!archiveData.frigos || archiveData.frigos.length === 0) return SEED_PARC
    return (archiveData.frigos as any[]).map((f) => {
      const clientCode = String(f.CodeClient || f.clientCode || '').trim()
      const client = clientsMap.get(clientCode)
      const isEvr = String(f.code || '').toUpperCase().startsWith('EVR')
      const isUgu = String(f.code || '').toUpperCase().startsWith('UGU')
      const modelDesc = isEvr
        ? 'EVR 2016 (1ère gén)'
        : isUgu
        ? 'UGUR 2026 (Nouvelle gén)'
        : 'DANONE VITRINE'
      const clientNom = client?.Nom
        ? `${client.Nom}`
        : clientCode
        ? `Client ${clientCode}`
        : 'Dépôt Principal Nador'
      const vendeur = client?.Vendeur || 'Non Assigné'
      const secteur = client?.secteur || 'NADOR'

      return {
        code: String(f.code || ''),
        serial: String(f.frigo || ''),
        clientCode,
        clientNom,
        frigo: String(f.frigo ? `${modelDesc} - N° ${f.frigo}` : modelDesc),
        etat: (f.Etat === 'Perdu' ? 'PERDU' : f.Etat === 'non rendu' ? 'EN_PANNE' : 'ACTIF') as any,
        type: String(f.TYPE || '2P'),
        secteur,
        vendeur,
        caMensuelMoyen: f.Etat === 'Perdu' ? 0 : 2500,
      }
    })
  }, [archiveData.frigos, clientsMap])

  const realActionsList: MdfActionItem[] = useMemo(() => {
    if (!archiveData.actions || archiveData.actions.length === 0) return SEED_ACTIONS
    return (archiveData.actions as any[]).map((a, idx) => {
      const refClient = String(a.REFCLIENTS || a.refClient || '').trim()
      const client = clientsMap.get(refClient)
      const clientNom = client?.Nom || (refClient ? `Client ${refClient}` : 'Client Danone')
      const dateAction = a.DATEACTION || a.dateAction || '2026-10-25'
      const dateReparation = a.DATEreparation || a.dateReparation || undefined
      const obsFrigo = String(a.OBSFRIGO || a.obsFrigo || 'Vérification technique / thermostat')
      const obsReparation = a.OBSreparation || a.obsReparation || undefined
      const parsedCoords = parseCoordinatesFromUrl(a.Localisation || a.localisation || a.GPSaltérnatiff)
      const rawVendeur = String(client?.Vendeur || a.Vendeur || 'MDF')

      return enrichActionItem({
        id: Number(a.ID || a.id) || idx + 1,
        dateAction,
        dateReparation,
        refClient,
        clientNom,
        clientTel: String(a.TEL || a.tel || client?.Tel || ''),
        clientAdresse: String(client?.Adresse || a.secteur || 'NADOR'),
        secteur: String(a.secteur || client?.secteur || 'ART.N'),
        vendeur: rawVendeur,
        vendeurTel: resolveSellerPhone(String(a.Vendeur || '')) || resolveSellerPhone(rawVendeur),
        codeFrigo: client?.codeMdf || '',
        modeleFrigo: 'FRIGO VITRINE DANONE',
        typePanne: obsFrigo,
        obsFrigo,
        obsReparation,
        pbFrigo: Boolean(a.PBFRIGO ?? a.pbFrigo ?? true),
        dmd: Boolean(a.DMD ?? a.dmd ?? false),
        sendFrigoriste: Boolean(a.sendFrigoriste),
        sendSociete: Boolean(a.sendsociete ?? a.sendSociete),
        traite: Boolean(a.Traité ?? a.traite),
        latitude: parsedCoords?.lat,
        longitude: parsedCoords?.lng,
        gpsAlternatif: a.Localisation || a.localisation || undefined,
        periodeJours: Math.max(
          0,
          Math.floor((MODULE_NOW - new Date(dateAction).getTime()) / (1000 * 3600 * 24))
        ),
      })
    })
  }, [archiveData.actions, clientsMap, enrichActionItem, resolveSellerPhone])

  const [actionsList, setActionsList] = useState<MdfActionItem[]>(SEED_ACTIONS)
  const [parcList, setParcList] = useState<MdfParcItem[]>(SEED_PARC)
  const [refreshing, setRefreshing] = useState(false)

  // Responsible WhatsApp Configuration (set ONLY in Desktop)
  const [waConfig, setWaConfig] = useState<MdfResponsibleWhatsappConfig>({
    responsablePhone: '',
    responsableNom: 'Responsable Parc MDF',
    autoSendOnSave: true,
    webhookUrl: '',
    webhookApiKey: '',
  })
  const [showWaSettingsPanel, setShowWaSettingsPanel] = useState(false)
  const [showAdvancedWebhook, setShowAdvancedWebhook] = useState(false)
  const [savingWaConfig, setSavingWaConfig] = useState(false)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedVendeur, setSelectedVendeur] = useState('TOUS')
  const [selectedStatut, setSelectedStatut] = useState<
    'NON_TRAITE' | 'EN_COURS' | 'TRAITE' | 'CONFORME' | 'TOUS'
  >('NON_TRAITE')

  // Processing / Follow-up Modal State
  const [processingItem, setProcessingItem] = useState<MdfActionItem | null>(null)
  const [procStatut, setProcStatut] = useState<MdfTraitementStatus>('NOUVEAU')
  const [procTechnicien, setProcTechnicien] = useState('')
  const [procDateRep, setProcDateRep] = useState('')
  const [procObsRep, setProcObsRep] = useState('')
  const [procSendFrig, setProcSendFrig] = useState(false)
  const [procSendSoc, setProcSendSoc] = useState(false)
  const [savingProcess, setSavingProcess] = useState(false)

  // New Report Modal State (Desktop Entry)
  const [showNewReportModal, setShowNewReportModal] = useState(false)
  const [newRefClient, setNewRefClient] = useState('')
  const [newClientNom, setNewClientNom] = useState('')
  const [newClientTel, setNewClientTel] = useState('')
  const [newSecteur, setNewSecteur] = useState('')
  const [newVendeur, setNewVendeur] = useState('MDF')
  const [newVendeurTel, setNewVendeurTel] = useState('0654051029')
  const [newCodeFrigo, setNewCodeFrigo] = useState('')
  const [newSerialFrigo, setNewSerialFrigo] = useState('')
  const [newTypePanne, setNewTypePanne] = useState('RESSORT PORTE')
  const [newGpsLink, setNewGpsLink] = useState('')
  const [savingNewReport, setSavingNewReport] = useState(false)

  const mdfVendeurRows: MdfVendeurRow[] = useMemo(
    () => getMdfVendeurBreakdown(clientsMap, archiveData),
    [clientsMap, archiveData]
  )
  const frequaRows: ClientsFrequaRow[] = useMemo(
    () => getClientsFrequaMatrix(undefined, archiveData),
    [archiveData]
  )

  const reloadActions = useCallback(async (silent = true) => {
    if (!silent) setRefreshing(true)
    try {
      const actions = await getMdfActions()
      if (actions && actions.length > 0) {
        setActionsList(actions.map(enrichActionItem))
      } else if (realActionsList.length > 0) {
        setActionsList(realActionsList)
      }
    } catch {
      // keep existing state
    } finally {
      if (!silent) setRefreshing(false)
    }
  }, [enrichActionItem, realActionsList])

  useEffect(() => {
    void reloadActions(true)

    getMdfResponsibleConfig()
      .then((cfg) => {
        if (cfg) {
          setWaConfig(cfg)
          if (!cfg.responsablePhone) {
            setShowWaSettingsPanel(true)
          }
        }
      })
      .catch(() => {})

    try {
      const storedParc = localStorage.getItem('salges_mdf_parc')
      if (storedParc) {
        setParcList(JSON.parse(storedParc))
      } else if (realParcList.length > 0) {
        setParcList(realParcList)
      }
    } catch {}

    const handleCustomUpdate = () => {
      void reloadActions(true)
    }

    const handleFocus = () => {
      void reloadActions(true)
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('salges_mdf_updated', handleCustomUpdate)
      window.addEventListener('storage', handleCustomUpdate)
      window.addEventListener('focus', handleFocus)
      const pollId = window.setInterval(() => {
        void reloadActions(true)
      }, 12000)
      return () => {
        window.removeEventListener('salges_mdf_updated', handleCustomUpdate)
        window.removeEventListener('storage', handleCustomUpdate)
        window.removeEventListener('focus', handleFocus)
        window.clearInterval(pollId)
      }
    }
  }, [reloadActions, realParcList])

  useEffect(() => {
    try {
      safeLocalStorageSetItem('salges_mdf_actions', JSON.stringify(actionsList))
    } catch {}
  }, [actionsList])

  // KPIs
  const kpis = useMemo(() => {
    const totalParc = parcList.length
    const actifs = parcList.filter((p) => p.etat === 'ACTIF').length
    const enPanne = actionsList.filter((a) => !a.traite && a.auditStatus !== 'CONFORME').length
    const enCours = actionsList.filter(
      (a) =>
        !a.traite &&
        (a.statutTraitement === 'EN_COURS' ||
          a.statutTraitement === 'ENVOYE_RESPONSABLE' ||
          a.sendFrigoriste)
    ).length
    const traites = actionsList.filter((a) => a.traite).length
    const perdus = parcList.filter((p) => p.etat === 'PERDU').length
    const faibleRentabilite = parcList.filter(
      (p) => p.caMensuelMoyen > 0 && p.caMensuelMoyen < 800
    ).length
    return { totalParc, actifs, enPanne, enCours, traites, perdus, faibleRentabilite }
  }, [parcList, actionsList])

  // Build exact WhatsApp report message matching the requested format
  const buildItemWhatsAppMessage = useCallback((item: MdfActionItem): string => {
    return buildMdfWhatsAppReportMessage({
      refClient: item.refClient,
      clientNom: item.clientNom,
      clientTel: item.clientTel,
      clientAdresse: item.clientAdresse,
      codeFrigo: item.codeFrigo,
      serialFrigo: item.serialFrigo,
      typePanne: item.typePanne || item.obsFrigo,
      gpsLink: item.gpsAlternatif,
      latitude: item.latitude,
      longitude: item.longitude,
      vendeurNom: item.vendeur,
      vendeurTel: item.vendeurTel,
    })
  }, [])

  // Dispatch to Responsible WhatsApp (strictly configured office number, NEVER client phone)
  const handleSendToResponsableWhatsApp = (item: MdfActionItem) => {
    const message = buildItemWhatsAppMessage(item)
    const targetPhone = waConfig.responsablePhone.trim()
    const waUrl = buildResponsableMdfWhatsAppUrl(targetPhone, message)

    if (!waUrl) {
      setShowWaSettingsPanel(true)
      toast.warning(
        isAr
          ? 'يرجى تحديد وحفظ رقم واتساب المسؤول أولاً في شريط إعدادات المسؤول أعلاه'
          : "Veuillez d'abord configurer le numéro WhatsApp du responsable ci-dessus"
      )
      return
    }

    window.open(waUrl, '_blank')

    fetch('/api/whatsapp/mdf-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        overrideResponsablePhone: targetPhone,
      }),
    }).catch(() => {})

    // Mark as sent to responsible
    const nowIso = new Date().toISOString()
    const nextStatut: MdfTraitementStatus =
      item.traite
        ? 'TRAITE'
        : item.statutTraitement === 'EN_COURS'
        ? 'EN_COURS'
        : 'ENVOYE_RESPONSABLE'

    updateMdfActionStatus(item.id, {
      sendFrigoriste: true,
      statutTraitement: nextStatut,
      whatsappDispatchedAt: nowIso,
    }).catch(() => {})

    setActionsList((prev) =>
      prev.map((a) =>
        a.id === item.id
          ? {
              ...a,
              sendFrigoriste: true,
              statutTraitement: nextStatut,
              whatsappDispatchedAt: nowIso,
            }
          : a
      )
    )

    toast.success(
      isAr
        ? `تم توجيه التقرير إلى واتساب المسؤول (${targetPhone})`
        : `Rapport ouvert pour le WhatsApp du responsable (${targetPhone})`
    )
  }

  const handleCopyMessage = async (item: MdfActionItem) => {
    const msg = buildItemWhatsAppMessage(item)
    try {
      await navigator.clipboard.writeText(msg)
      toast.success(isAr ? 'تم نسخ نص الرسالة بنجاح 📋' : 'Message copié dans le presse-papiers 📋')
    } catch {
      toast.error(isAr ? 'تعذر نسخ النص' : 'Impossible de copier')
    }
  }

  const generateTelegramUrl = (item: MdfActionItem) => {
    const mapsLink =
      resolveMdfMapsLink({
        gpsLink: item.gpsAlternatif,
        address: item.clientAdresse,
        latitude: item.latitude,
        longitude: item.longitude,
      }) || 'https://maps.google.com'
    const message = buildItemWhatsAppMessage(item)
    return `https://t.me/share/url?url=${encodeURIComponent(mapsLink)}&text=${encodeURIComponent(message)}`
  }

  // Save Responsible WhatsApp Configuration
  const handleSaveWaConfig = async () => {
    setSavingWaConfig(true)
    try {
      const res = await saveMdfResponsibleConfig(waConfig)
      if (res.success) {
        setWaConfig(res.config)
        toast.success(
          isAr
            ? `تم حفظ رقم واتساب المسؤول (${res.config.responsablePhone || 'غير محدد'}) ومزامنته مع تطبيق الموزعين ✓`
            : 'Configuration WhatsApp du responsable enregistrée et synchronisée avec les vendeurs ✓'
        )
        setShowWaSettingsPanel(false)
      }
    } catch {
      toast.error(isAr ? 'خطأ أثناء حفظ إعدادات المسؤول' : 'Erreur de sauvegarde')
    } finally {
      setSavingWaConfig(false)
    }
  }

  const handleTestWaConfig = () => {
    const sampleMsg = buildMdfWhatsAppReportMessage({
      refClient: '5597',
      clientNom: 'zeg25 MOHAMED EL BOUTOUBI',
      codeFrigo: 'EVR06501500352',
      serialFrigo: '111504278',
      typePanne: 'RESSORT PORTE',
      gpsLink: 'https://maps.app.goo.gl/MqEzRUvKL82zJbDu6',
      clientTel: '0624361995',
      vendeurNom: 'MDF',
      vendeurTel: '0654051029',
    })
    const url = buildResponsableMdfWhatsAppUrl(waConfig.responsablePhone, sampleMsg)
    if (!url) {
      toast.warning(
        isAr ? 'أدخل رقم واتساب صحيحاً للمسؤول أولاً' : 'Saisissez un numéro WhatsApp valide'
      )
      return
    }
    window.open(url, '_blank')
  }

  // Toggle Checkbox Handlers
  const handleToggleCheckbox = (
    id: number,
    field: 'sendFrigoriste' | 'sendSociete' | 'traite'
  ) => {
    const current = actionsList.find((a) => a.id === id)
    if (!current) return

    const newVal = !current[field]
    const updates: Partial<MdfActionItem> = { [field]: newVal }
    if (field === 'traite') {
      updates.statutTraitement = newVal ? 'TRAITE' : current.sendFrigoriste ? 'ENVOYE_RESPONSABLE' : 'NOUVEAU'
      if (newVal && !current.dateReparation) {
        updates.dateReparation = new Date().toISOString().split('T')[0]
      }
    } else if (field === 'sendFrigoriste' && newVal && !current.traite) {
      updates.statutTraitement = 'ENVOYE_RESPONSABLE'
    }

    updateMdfActionStatus(id, updates).catch(() => {})

    setActionsList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    )
    toast.success(isAr ? 'تم تحديث حالة المعالجة ✓' : 'Statut mis à jour et synchronisé ✓')
  }

  // Open Processing Modal
  const handleOpenProcessModal = (item: MdfActionItem) => {
    setProcessingItem(item)
    setProcStatut(
      item.statutTraitement ||
        (item.traite ? 'TRAITE' : item.sendFrigoriste ? 'ENVOYE_RESPONSABLE' : 'NOUVEAU')
    )
    setProcTechnicien(item.technicienNom || '')
    setProcDateRep(item.dateReparation || new Date().toISOString().slice(0, 10))
    setProcObsRep(item.obsReparation || '')
    setProcSendFrig(Boolean(item.sendFrigoriste))
    setProcSendSoc(Boolean(item.sendSociete))
  }

  const handleSaveProcessModal = async () => {
    if (!processingItem) return
    setSavingProcess(true)
    try {
      const isDone = procStatut === 'TRAITE'
      const updates: Partial<MdfActionItem> = {
        statutTraitement: procStatut,
        traite: isDone,
        technicienNom: procTechnicien.trim() || undefined,
        dateReparation: isDone ? procDateRep || new Date().toISOString().slice(0, 10) : processingItem.dateReparation,
        obsReparation: procObsRep.trim() || undefined,
        sendFrigoriste: procSendFrig || procStatut === 'ENVOYE_RESPONSABLE' || procStatut === 'EN_COURS' || isDone,
        sendSociete: procSendSoc,
      }

      await updateMdfActionStatus(processingItem.id, updates)
      setActionsList((prev) =>
        prev.map((a) => (a.id === processingItem.id ? { ...a, ...updates } : a))
      )
      toast.success(isAr ? 'تم حفظ معالجة التقرير بنجاح ✓' : 'Traitement enregistré avec succès ✓')
      setProcessingItem(null)
    } finally {
      setSavingProcess(false)
    }
  }

  // Auto-fill client info in New Report Modal when typing client code
  const handleLookupClientCode = (codeVal: string) => {
    setNewRefClient(codeVal)
    const trimmed = codeVal.trim()
    if (!trimmed) return
    const client = clientsMap.get(trimmed)
    const frigo = frigoByClientMap.byClient.get(trimmed)
    if (client) {
      setNewClientNom(String(client.Nom || ''))
      setNewClientTel(String(client.Tel || ''))
      setNewSecteur(String(client.secteur || ''))
      if (client.Vendeur) {
        const vStr = String(client.Vendeur)
        setNewVendeur(vStr)
        const vTel = resolveSellerPhone(vStr)
        if (vTel) setNewVendeurTel(vTel)
      }
      const lat = Number(client.XLatitude || 0)
      const lng = Number(client.YLatitude || 0)
      const link = resolveMdfMapsLink({
        address: client.Adresse,
        latitude: lat,
        longitude: lng,
      })
      if (link) setNewGpsLink(link)
      const embCode = extractFridgeCodeFromText(client.Nom) || String(client.codeMdf || '')
      if (embCode && !frigo?.code) setNewCodeFrigo(embCode)
    }
    if (frigo) {
      setNewCodeFrigo(frigo.code)
      setNewSerialFrigo(frigo.serial)
    }
  }

  const handleCreateNewReport = async (sendWaAfter: boolean) => {
    if (!newRefClient.trim() && !newClientNom.trim()) {
      toast.warning(isAr ? 'يرجى إدخال رقم أو اسم الزبون' : 'Saisissez le code ou nom du client')
      return
    }
    setSavingNewReport(true)
    try {
      const created = await reportNewFrigoBreakdown({
        refClient: newRefClient.trim() || '0000',
        clientNom: newClientNom.trim() || `Client ${newRefClient.trim()}`,
        clientTel: newClientTel.trim(),
        secteur: newSecteur.trim() || 'NADOR',
        vendeur: newVendeur.trim() || 'MDF',
        vendeurTel: newVendeurTel.trim(),
        codeFrigo: newCodeFrigo.trim(),
        serialFrigo: newSerialFrigo.trim(),
        typePanne: newTypePanne.trim() || 'PANNE FRIGO',
        obsFrigo: newTypePanne.trim() || 'PANNE FRIGO',
        gpsAlternatif: newGpsLink.trim() || undefined,
      })
      if (created) {
        const enriched = enrichActionItem(created)
        setActionsList((prev) => [enriched, ...prev])
        setShowNewReportModal(false)
        toast.success(isAr ? 'تم تسجيل التقرير في جدول المتابعة ✓' : 'Signalement enregistré ✓')
        if (sendWaAfter) {
          handleSendToResponsableWhatsApp(enriched)
        }
      }
    } finally {
      setSavingNewReport(false)
    }
  }

  // Filtered Actions
  const filteredActions = useMemo(() => {
    return actionsList.filter((item) => {
      const q = searchTerm.toLowerCase()
      const matchSearch =
        !q ||
        item.clientNom.toLowerCase().includes(q) ||
        item.refClient.toLowerCase().includes(q) ||
        item.codeFrigo.toLowerCase().includes(q) ||
        (item.serialFrigo || '').toLowerCase().includes(q) ||
        (item.typePanne || '').toLowerCase().includes(q) ||
        item.obsFrigo.toLowerCase().includes(q) ||
        item.secteur.toLowerCase().includes(q)

      const matchVendeur = selectedVendeur === 'TOUS' || item.vendeur === selectedVendeur

      const isConformeOnly = item.auditStatus === 'CONFORME' && !item.pbFrigo
      const isEnCours =
        !item.traite &&
        (item.statutTraitement === 'EN_COURS' ||
          item.statutTraitement === 'ENVOYE_RESPONSABLE' ||
          item.sendFrigoriste)

      const matchStatut =
        selectedStatut === 'TOUS' ||
        (selectedStatut === 'NON_TRAITE' && !item.traite && !isConformeOnly) ||
        (selectedStatut === 'EN_COURS' && isEnCours) ||
        (selectedStatut === 'TRAITE' && item.traite && !isConformeOnly) ||
        (selectedStatut === 'CONFORME' && isConformeOnly)

      return matchSearch && matchVendeur && matchStatut
    })
  }, [actionsList, searchTerm, selectedVendeur, selectedStatut])

  const filteredParc = useMemo(() => {
    const q = searchTerm.toLowerCase()
    return parcList.filter((item) => {
      return (
        !q ||
        item.clientNom.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.serial.toLowerCase().includes(q) ||
        item.clientCode.includes(q) ||
        item.secteur.toLowerCase().includes(q)
      )
    })
  }, [parcList, searchTerm])

  const lowRentabilityList = useMemo(() => {
    return parcList.filter((p) => p.caMensuelMoyen < 800)
  }, [parcList])

  // Dynamic Vendeurs List from master table + historical records (Rule 6)
  const vendeursList = useMemo(() => {
    const set = new Set<string>()
    getVendeursList().forEach((v) => {
      if (v.displayLabel) set.add(v.displayLabel)
    })
    actionsList.forEach((a) => {
      if (a.vendeur) set.add(a.vendeur)
    })
    return Array.from(set).sort()
  }, [actionsList])

  const handleExportExcel = () => {
    let ws: XLSX.WorkSheet
    const wb = XLSX.utils.book_new()

    if (activeTab === 'mdf_vendeur') {
      ws = XLSX.utils.json_to_sheet(
        mdfVendeurRows.map((r) => ({
          Vendeur: r.vendeur,
          Total_Frigos: r.totalFrigos,
          EVR_2016: r.evr2016,
          UGUR_2026: r.ugur2026,
          Autres: r.autres,
          Contrats_Rendus: r.contratRendu,
          Contrats_Non_Rendus: r.contratNonRendu,
          Taux_Conformite_Pct: `${r.tauxConformite}%`,
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'MDF_Par_Vendeur')
    } else if (activeTab === 'frequa') {
      ws = XLSX.utils.json_to_sheet(
        frequaRows.map((r) => ({
          Vendeur: r.vendeur,
          Total_Clients: r.totalClients,
          F1_1j_Sem: r.f1,
          F2_2j_Sem: r.f2,
          F3_3j_Sem: r.f3,
          F4_4j_Sem: r.f4,
          F6_6j_Sem: r.f6,
          Total_Visites_Hebdo: r.tauxCouvertureHebdo,
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'Frequence_Visites')
    } else {
      ws = XLSX.utils.json_to_sheet(
        filteredActions.map((a) => ({
          ID: a.id,
          Date_Rapport: formatDate(a.dateAction),
          Code_Client: a.refClient,
          Nom_Client: a.clientNom,
          Telephone_Client: a.clientTel,
          Secteur: a.secteur,
          Vendeur: a.vendeur,
          Tel_Vendeur: a.vendeurTel,
          Code_Frigo: a.codeFrigo,
          N_Serie_Frigo: a.serialFrigo || '',
          Temperature_C: a.tempC ? `${a.tempC}°C` : '',
          Type_Panne: a.typePanne || a.obsFrigo,
          Observation: a.obsFrigo,
          Statut_Traitement: a.statutTraitement || (a.traite ? 'TRAITE' : 'NOUVEAU'),
          Technicien: a.technicienNom || '',
          Date_Reparation: formatDate(a.dateReparation),
          Rapport_Traitement: a.obsReparation || '',
          GPS_Link: resolveMdfMapsLink({
            gpsLink: a.gpsAlternatif,
            address: a.clientAdresse,
            latitude: a.latitude,
            longitude: a.longitude,
          }),
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'Suivi_Traitement_MDF')
    }

    XLSX.writeFile(wb, `Suivi_MDF_Danone_${new Date().toISOString().split('T')[0]}.xlsx`)
    toast.success(isAr ? 'تم تصدير التقرير إلى Excel بنجاح ✓' : 'Rapport exporté avec succès ✓')
  }

  const renderStatusBadge = (item: MdfActionItem) => {
    if (item.auditStatus === 'CONFORME' && !item.pbFrigo) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-200">
          <CheckCircle2 className="w-3 h-3" />
          {isAr ? 'فحص مطابق' : 'Conforme'}
        </span>
      )
    }
    if (item.traite || item.statutTraitement === 'TRAITE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          {isAr ? 'تمت المعالجة ✓' : 'Traité / Réparé'}
        </span>
      )
    }
    if (item.statutTraitement === 'EN_COURS') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
          <Wrench className="w-3 h-3" />
          {isAr ? 'قيد الإصلاح' : 'En cours SAV'}
        </span>
      )
    }
    if (item.statutTraitement === 'ENVOYE_RESPONSABLE' || item.sendFrigoriste) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
          <MessageCircle className="w-3 h-3" />
          {isAr ? 'أُرسل للمسؤول' : 'Envoyé Resp.'}
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
        <AlertTriangle className="w-3 h-3" />
        {isAr ? 'جديد / بانتظار المعالجة' : 'Nouveau'}
      </span>
    )
  }

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-col flex-1 min-h-0 bg-slate-100 text-slate-800 text-xs"
    >
      {/* Top Header Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-white border-b border-sky-900 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/30">
            <Snowflake className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-wide flex items-center gap-2">
              <span>
                {isAr
                  ? 'حظيرة ثلاجات دانون (Parc Frigos MDF) — تتبع ومعالجة تقارير الفحص والصيانة'
                  : 'Gestion du Parc Frigos Danone (MDF) — Suivi & Traitement des Rapports'}
              </span>
            </h1>
            <p className="text-[11px] text-sky-200/80">
              {isAr
                ? 'استقبال فحوصات الموزعين الميدانية، إشعار واتساب المسؤول المحدد من المكتب، وتتبع الإصلاح'
                : 'Réception en direct des contrôles Mobile, alerte WhatsApp au responsable désigné au bureau et suivi SAV'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Responsible WhatsApp Pill Toggle */}
          <button
            type="button"
            onClick={() => setShowWaSettingsPanel((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              waConfig.responsablePhone
                ? 'bg-emerald-600/90 hover:bg-emerald-600 text-white border-emerald-400/50'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 animate-pulse'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>
              {waConfig.responsablePhone
                ? isAr
                  ? `واتساب المسؤول: ${waConfig.responsablePhone}`
                  : `WhatsApp Resp.: ${waConfig.responsablePhone}`
                : isAr
                ? 'تحديد رقم واتساب المسؤول'
                : 'Configurer WhatsApp Responsable'}
            </span>
            {showWaSettingsPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowNewReportModal(true)}
            className="px-2.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded-lg text-xs flex items-center gap-1.5 font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'تسجيل عطل / فحص' : 'Nouveau Rapport'}</span>
          </button>

          <button
            type="button"
            onClick={() => reloadActions(false)}
            className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs flex items-center gap-1.5 font-medium transition cursor-pointer"
            title={isAr ? 'تحديث البيانات من الميدان' : 'Actualiser'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs flex items-center gap-1.5 font-medium transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs flex items-center gap-1.5 font-medium transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-white" />
            <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
          </button>
        </div>
      </div>

      {/* Office-Only Responsible WhatsApp Configuration Panel */}
      {showWaSettingsPanel && (
        <div className="bg-emerald-50/90 border-b border-emerald-200 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-emerald-700" />
              <span className="font-bold text-emerald-950 text-xs">
                {isAr
                  ? 'إعداد رقم واتساب المسؤول عن صيانة ومراقبة الثلاجات (يُحدَّد حصراً من نسخة المكتب وليس رقم الزبون)'
                  : 'Configuration du N° WhatsApp Responsable MDF (défini uniquement depuis le Desktop, jamais le client)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvancedWebhook((v) => !v)}
              className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              {showAdvancedWebhook
                ? isAr
                  ? 'إخفاء إعدادات بوابة API التلقائية'
                  : 'Masquer API/Webhook auto'
                : isAr
                ? '⚙️ ربط بوابة WhatsApp API تلقائية (اختياري)'
                : '⚙️ Configurer Passerelle WhatsApp API (Optionnel)'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                {isAr ? 'رقم واتساب المسؤول (المغرب / دولي):' : 'N° WhatsApp du Responsable :'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={waConfig.responsablePhone}
                onChange={(e) =>
                  setWaConfig((prev) => ({ ...prev, responsablePhone: e.target.value }))
                }
                placeholder="Ex: 0661234567 ou +212661234567"
                className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                {isAr ? 'اسم / صفة المسؤول:' : 'Nom / Fonction du Responsable :'}
              </label>
              <input
                type="text"
                value={waConfig.responsableNom}
                onChange={(e) =>
                  setWaConfig((prev) => ({ ...prev, responsableNom: e.target.value }))
                }
                placeholder="Responsable Maintenance MDF"
                className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 cursor-pointer h-[32px]">
              <input
                type="checkbox"
                checked={waConfig.autoSendOnSave}
                onChange={(e) =>
                  setWaConfig((prev) => ({ ...prev, autoSendOnSave: e.target.checked }))
                }
                className="w-4 h-4 rounded text-emerald-600"
              />
              <span className="text-[11px] font-semibold text-slate-800 truncate">
                {isAr
                  ? 'إرسال فوري بعد حفظ الفحص لدى البائع'
                  : 'Envoi auto dès sauvegarde vendeur POS'}
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingWaConfig}
                onClick={handleSaveWaConfig}
                className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ ومزامنة' : 'Enregistrer'}</span>
              </button>
              <button
                type="button"
                onClick={handleTestWaConfig}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs flex items-center gap-1 cursor-pointer"
                title={isAr ? 'معاينة وتجربة الرسالة' : 'Tester le format de message'}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تجربة' : 'Tester'}</span>
              </button>
            </div>
          </div>

          {showAdvancedWebhook && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/70">
              <div>
                <label className="block text-[11px] font-semibold text-emerald-900 mb-1">
                  {isAr
                    ? 'رابط بوابة الإرسال الخلفي التلقائي (Webhook / CallMeBot / Evolution URL):'
                    : 'URL Webhook / API WhatsApp (CallMeBot, UltraMsg, Evolution...) :'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={waConfig.webhookUrl || ''}
                  onChange={(e) =>
                    setWaConfig((prev) => ({ ...prev, webhookUrl: e.target.value }))
                  }
                  placeholder="https://api.callmebot.com/whatsapp.php ou Webhook POST URL"
                  className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-emerald-900 mb-1">
                  {isAr ? 'مفتاح API / Token (اختياري):' : 'Clé API / Token (Optionnel) :'}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={waConfig.webhookApiKey || ''}
                  onChange={(e) =>
                    setWaConfig((prev) => ({ ...prev, webhookApiKey: e.target.value }))
                  }
                  placeholder="API Key / Bearer Token"
                  className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white font-mono text-[11px]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="p-3 grid grid-cols-2 md:grid-cols-5 gap-3 bg-white border-b border-slate-200">
        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] text-blue-700 font-semibold uppercase">
              {isAr ? 'إجمالي حظيرة الثلاجات' : 'Parc Total Frigos'}
            </div>
            <div className="text-xl font-bold text-blue-900">{kpis.totalParc}</div>
          </div>
          <Snowflake className="w-7 h-7 text-blue-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] text-amber-700 font-semibold uppercase">
              {isAr ? 'تقارير وأعطال بانتظار المعالجة' : 'En Panne / À Traiter'}
            </div>
            <div className="text-xl font-bold text-amber-900">{kpis.enPanne}</div>
          </div>
          <Wrench className="w-7 h-7 text-amber-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] text-sky-700 font-semibold uppercase">
              {isAr ? 'أُرسلت للمسؤول / قيد الإصلاح' : 'Envoyés Resp. / En Cours'}
            </div>
            <div className="text-xl font-bold text-sky-900">{kpis.enCours}</div>
          </div>
          <MessageCircle className="w-7 h-7 text-sky-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[10px] text-emerald-700 font-semibold uppercase">
              {isAr ? 'تمت معالجتها / ثلاجات نشطة' : 'Traités / Frigos Actifs'}
            </div>
            <div className="text-xl font-bold text-emerald-900">
              {kpis.traites} <span className="text-xs font-normal text-emerald-700">/ {kpis.actifs}</span>
            </div>
          </div>
          <CheckCircle2 className="w-7 h-7 text-emerald-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-purple-50 border border-purple-200 rounded-xl flex items-center justify-between col-span-2 md:col-span-1">
          <div>
            <div className="text-[10px] text-purple-700 font-semibold uppercase">
              {isAr ? 'ضعف المردودية / نزاعات' : 'Faible Rentabilité / Perdus'}
            </div>
            <div className="text-xl font-bold text-purple-900">
              {kpis.faibleRentabilite} <span className="text-xs font-normal text-red-600">({kpis.perdus})</span>
            </div>
          </div>
          <ShieldAlert className="w-7 h-7 text-purple-500 opacity-60" />
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="bg-slate-200 px-3 pt-2 flex items-center gap-1 border-b border-slate-300 overflow-x-auto">
        <button
          onClick={() => setActiveTab('reparations')}
          className={`px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'reparations'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" />
          <span>
            {isAr
              ? `تتبع ومعالجة فحوصات وأعطال الثلاجات (${kpis.enPanne})`
              : `Suivi & Traitement Rapports MDF (${kpis.enPanne})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('parc')}
          className={`px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'parc'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5 text-blue-600" />
          <span>
            {isAr
              ? `جرد وتعيينات الحظيرة (${kpis.totalParc})`
              : `Inventaire & Affectations du Parc (${kpis.totalParc})`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('mdf_vendeur')}
          className={`px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'mdf_vendeur'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5 text-emerald-600" />
          <span>
            {isAr
              ? 'الثلاجات حسب البائع (EVR 2016 vs UGUR 2026)'
              : 'Frigos par Vendeur (EVR 2016 vs UGUR 2026)'}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('frequa')}
          className={`px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'frequa'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5 text-sky-600" />
          <span>{isAr ? 'وتيرة الزيارات (Clients_frequa)' : 'Fréquence Visites (Clients_frequa)'}</span>
        </button>

        <button
          onClick={() => setActiveTab('faible_rentabilite')}
          className={`px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'faible_rentabilite'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-purple-600" />
          <span>
            {isAr
              ? 'تنبيه مردودية الثلاجات (CA < 800 DH)'
              : 'Alerte Rentabilité Frigo (CA < 800 DH)'}
          </span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-3 flex-1 overflow-y-auto space-y-3">
        {/* Filters Toolbar */}
        {(activeTab === 'reparations' || activeTab === 'parc') && (
          <div className="bg-white p-2.5 rounded-xl border border-slate-300 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    isAr
                      ? 'بحث برقم/اسم الزبون، رقم الثلاجة، نوع المشكل، القطاع...'
                      : 'Recherche client, code, N° frigo, panne, secteur...'
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {activeTab === 'reparations' && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium text-[11px]">
                      {isAr ? 'البائع:' : 'Vendeur :'}
                    </span>
                    <select
                      value={selectedVendeur}
                      onChange={(e) => setSelectedVendeur(e.target.value)}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none"
                    >
                      <option value="TOUS">{isAr ? 'جميع البائعين' : 'Tous les vendeurs'}</option>
                      {vendeursList.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium text-[11px]">
                      {isAr ? 'حالة المتابعة:' : 'Statut :'}
                    </span>
                    <select
                      value={selectedStatut}
                      onChange={(e) => setSelectedStatut(e.target.value as any)}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none font-semibold"
                    >
                      <option value="NON_TRAITE">
                        {isAr ? '⏳ بانتظار المعالجة (غير معالج)' : '⏳ À traiter (En attente)'}
                      </option>
                      <option value="EN_COURS">
                        {isAr ? '🔧 أُرسل للمسؤول / قيد الإصلاح' : '🔧 Envoyé Resp. / En cours'}
                      </option>
                      <option value="TRAITE">
                        {isAr ? '✅ تمت المعالجة / مصلح' : '✅ Réparé (Traité)'}
                      </option>
                      <option value="CONFORME">
                        {isAr ? '❄️ تقارير فحص مطابقة وسليمة' : '❄️ Contrôles Conformes'}
                      </option>
                      <option value="TOUS">{isAr ? '📋 جميع التقارير' : '📋 Tous les statuts'}</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="text-slate-500 text-[11px] font-medium">
              {isAr ? 'العدد المعروض:' : 'Affichage :'}{' '}
              <span className="font-bold text-slate-800">
                {activeTab === 'reparations' ? filteredActions.length : filteredParc.length}
              </span>
            </div>
          </div>
        )}

        {/* TAB 1: Tracking & Processing of Fridge Inspection & Breakdown Reports */}
        {activeTab === 'reparations' && (
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300 w-12 text-center">N°</th>
                    <th className="p-2 border-r border-slate-300 w-24">
                      {isAr ? 'تاريخ التقرير' : 'Date'}
                    </th>
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'الزبون / الهاتف' : 'Client / Téléphone'}
                    </th>
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'القطاع / البائع وهاتفه' : 'Secteur / Vendeur'}
                    </th>
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'الثلاجة (الكود : الرقم)' : 'Code Frigo : N° Série'}
                    </th>
                    <th className="p-2 border-r border-slate-300 w-64">
                      {isAr ? 'نوع المشكل / تقرير الفحص 🔧' : 'Problème / Rapport Audit 🔧'}
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-28">
                      {isAr ? 'حالة المعالجة' : 'Statut'}
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-44">
                      {isAr ? 'واتساب المسؤول & الموقع' : 'WhatsApp Resp. & GPS'}
                    </th>
                    <th className="p-2 text-center w-28">
                      {isAr ? 'إجراءات المعالجة' : 'Traitement'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredActions.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        {isAr
                          ? 'لا توجد تقارير فحص أو أعطال مطابقة لمعايير التصفية الحالية.'
                          : 'Aucun rapport ou demande de réparation trouvé avec ces critères.'}
                      </td>
                    </tr>
                  ) : (
                    filteredActions.map((item) => {
                      const isEnRetard = !item.traite && item.pbFrigo && item.periodeJours > 3
                      const mapsUrl = resolveMdfMapsLink({
                        gpsLink: item.gpsAlternatif,
                        address: item.clientAdresse,
                        latitude: item.latitude,
                        longitude: item.longitude,
                      })

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50 transition ${
                            item.traite
                              ? 'bg-emerald-50/35 text-slate-600'
                              : isEnRetard
                              ? 'bg-red-50/45'
                              : ''
                          }`}
                        >
                          <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-500 font-bold">
                            {item.id}
                          </td>

                          <td className="p-2 border-r border-slate-200 font-mono whitespace-nowrap">
                            <div className="font-semibold text-slate-800">
                              {formatDate(item.dateAction)}
                            </div>
                            {item.dateReparation && item.traite && (
                              <div className="text-[10px] text-emerald-700 font-semibold">
                                ✓ {formatDate(item.dateReparation)}
                              </div>
                            )}
                            {!item.traite && item.pbFrigo && (
                              <span
                                className={`inline-block mt-0.5 px-1.5 py-0 rounded text-[9px] font-bold ${
                                  isEnRetard
                                    ? 'bg-red-600 text-white'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {item.periodeJours} {isAr ? 'يوم' : 'j'}
                              </span>
                            )}
                          </td>

                          <td className="p-2 border-r border-slate-200">
                            <div className="font-bold text-slate-900">
                              ( {item.refClient} ) {item.clientNom}
                            </div>
                            <div className="text-slate-600 text-[10px] flex items-center gap-1 mt-0.5 font-mono">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{item.clientTel || '-'}</span>
                            </div>
                          </td>

                          <td className="p-2 border-r border-slate-200">
                            <div className="font-semibold text-slate-700">{item.secteur || '-'}</div>
                            <div className="text-[10px] text-slate-600 flex items-center gap-1 mt-0.5">
                              <span>🚛 {item.vendeur}</span>
                              {item.vendeurTel && (
                                <span className="font-mono text-slate-500">📱{item.vendeurTel}</span>
                              )}
                            </div>
                          </td>

                          <td className="p-2 border-r border-slate-200 font-mono">
                            <div className="font-bold text-blue-900">
                              {item.codeFrigo}
                              {item.serialFrigo && item.serialFrigo !== item.codeFrigo
                                ? ` : ${item.serialFrigo}`
                                : ''}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap font-sans">
                              <span className="text-[10px] text-slate-500">{item.modeleFrigo}</span>
                              {item.tempC && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded text-[10px] font-mono font-bold ${
                                    parseFloat(item.tempC) >= 8
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-cyan-100 text-cyan-800'
                                  }`}
                                >
                                  <Thermometer className="w-2.5 h-2.5" />
                                  {item.tempC}°C
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="p-2 border-r border-slate-200">
                            <div className="font-bold text-slate-900">
                              🔧 {item.typePanne || item.obsFrigo}
                            </div>
                            {item.obsFrigo && item.obsFrigo !== item.typePanne && (
                              <div className="text-[10px] text-slate-500 mt-0.5">{item.obsFrigo}</div>
                            )}
                            {(item.obsReparation || item.technicienNom) && (
                              <div className="text-[10px] text-emerald-700 mt-1 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                                {item.technicienNom && (
                                  <span className="font-bold">👨‍🔧 {item.technicienNom}: </span>
                                )}
                                <span>{item.obsReparation || (isAr ? 'تم التدخل' : 'Intervention effectuée')}</span>
                              </div>
                            )}
                          </td>

                          <td className="p-2 border-r border-slate-200 text-center">
                            {renderStatusBadge(item)}
                          </td>

                          {/* Dispatch Direct to Responsible WhatsApp + Copy + Maps + Telegram */}
                          <td className="p-2 border-r border-slate-200 text-center">
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleSendToResponsableWhatsApp(item)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md shadow-2xs inline-flex items-center gap-1 cursor-pointer transition text-[10px]"
                                title={
                                  waConfig.responsablePhone
                                    ? isAr
                                      ? `إرسال إلى واتساب المسؤول (${waConfig.responsablePhone})`
                                      : `Envoyer au WhatsApp du Responsable (${waConfig.responsablePhone})`
                                    : isAr
                                    ? 'تحديد رقم المسؤول وإرسال عبر واتساب'
                                    : 'Configurer & envoyer au Responsable'
                                }
                              >
                                <Share2 className="w-2.5 h-2.5" />
                                <span>{isAr ? 'واتساب المسؤول' : 'WA Resp.'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyMessage(item)}
                                className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md border border-slate-300 transition cursor-pointer"
                                title={isAr ? 'نسخ نص الرسالة' : 'Copier le message'}
                              >
                                <Copy className="w-3 h-3" />
                              </button>

                              {mapsUrl && (
                                <a
                                  href={mapsUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md transition cursor-pointer"
                                  title={isAr ? 'فتح موقع الزبون في الخريطة' : 'Localisation GPS'}
                                >
                                  <MapPin className="w-3 h-3" />
                                </a>
                              )}

                              <a
                                href={generateTelegramUrl(item)}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-md transition cursor-pointer"
                                title="Telegram"
                              >
                                <Send className="w-3 h-3" />
                              </a>
                            </div>
                          </td>

                          {/* Processing Actions */}
                          <td className="p-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenProcessModal(item)}
                                className="px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                              >
                                <Wrench className="w-2.5 h-2.5" />
                                <span>{isAr ? 'معالجة' : 'Traiter'}</span>
                              </button>
                              <input
                                type="checkbox"
                                checked={item.traite}
                                onChange={() => handleToggleCheckbox(item.id, 'traite')}
                                title={isAr ? 'تأشير كمعالج / مصلح' : 'Marquer comme traité / réparé'}
                                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-0 cursor-pointer"
                              />
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: Inventaire & Affectations du Parc */}
        {activeTab === 'parc' && (
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'كود الثلاجة / الرقم التسلسلي' : 'Code Frigo / N° Série'}
                    </th>
                    <th className="p-2 border-r border-slate-300">{isAr ? 'النوع' : 'Type Frigo'}</th>
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'الزبون المستفيد' : 'Client Titulaire'}
                    </th>
                    <th className="p-2 border-r border-slate-300">{isAr ? 'القطاع' : 'Secteur'}</th>
                    <th className="p-2 border-r border-slate-300">
                      {isAr ? 'البائع المسؤول' : 'Vendeur Responsable'}
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-24">
                      {isAr ? 'حالة الثلاجة' : 'Statut Matériel'}
                    </th>
                    <th className="p-2 text-end w-28">
                      {isAr ? 'معدل السحب الشهري' : 'CA Mensuel Danone'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredParc.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        {isAr ? 'لا توجد ثلاجات مطابقة في الجرد.' : "Aucun matériel trouvé dans l'inventaire."}
                      </td>
                    </tr>
                  ) : (
                    filteredParc.map((item, idx) => {
                      const isLow = item.caMensuelMoyen > 0 && item.caMensuelMoyen < 800
                      return (
                        <tr key={`${item.code}-${idx}`} className="hover:bg-slate-50 transition">
                          <td className="p-2 border-r border-slate-200 font-mono font-bold text-blue-900">
                            <div>
                              {item.code}
                              {item.serial ? ` : ${item.serial}` : ''}
                            </div>
                            <div className="text-[10px] text-slate-500 font-sans font-normal">
                              {item.frigo}
                            </div>
                          </td>
                          <td className="p-2 border-r border-slate-200 font-medium">
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                              {item.type}
                            </span>
                          </td>
                          <td className="p-2 border-r border-slate-200">
                            <div className="font-bold text-slate-800">
                              {item.clientCode ? `( ${item.clientCode} ) ` : ''}
                              {item.clientNom}
                            </div>
                          </td>
                          <td className="p-2 border-r border-slate-200 text-slate-600">
                            {item.secteur}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-slate-700 font-medium">
                            {item.vendeur}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                item.etat === 'ACTIF'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.etat === 'EN_PANNE'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {item.etat}
                            </span>
                          </td>
                          <td className="p-2 text-end font-mono font-bold">
                            <span className={isLow ? 'text-purple-600' : 'text-slate-900'}>
                              {item.caMensuelMoyen.toLocaleString('fr-FR')} DH
                            </span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Répartition par Vendeur (EVR 2016 vs UGUR 2026) */}
        {activeTab === 'mdf_vendeur' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">
                    Total Frigos Danone
                  </div>
                  <div className="text-xl font-bold text-blue-900">
                    {archiveData.frigos.length}
                  </div>
                </div>
                <Snowflake className="w-7 h-7 text-blue-600 opacity-60" />
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-blue-700 font-semibold uppercase">
                    EVR 2016 (1ère Génération)
                  </div>
                  <div className="text-xl font-bold text-blue-800">
                    {mdfVendeurRows.reduce((sum, r) => sum + r.evr2016, 0)}
                  </div>
                </div>
                <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-1 rounded">
                  1ère Gén
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-emerald-700 font-semibold uppercase">
                    UGUR 2026 (Nouvelle Gén)
                  </div>
                  <div className="text-xl font-bold text-emerald-800">
                    {mdfVendeurRows.reduce((sum, r) => sum + r.ugur2026, 0)}
                  </div>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1 rounded">
                  Nouvelle Gén
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-purple-700 font-semibold uppercase">
                    Taux Global de Conformité
                  </div>
                  <div className="text-xl font-bold text-purple-900">
                    {Math.round(
                      (mdfVendeurRows.reduce((sum, r) => sum + r.contratRendu, 0) /
                        Math.max(
                          1,
                          mdfVendeurRows.reduce((sum, r) => sum + r.totalFrigos, 0)
                        )) *
                        100
                    )}
                    %
                  </div>
                </div>
                <CheckCircle2 className="w-7 h-7 text-purple-600 opacity-60" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
              <div className="p-2.5 bg-slate-50 border-b border-slate-300 font-bold text-slate-800 flex justify-between items-center">
                <span>
                  🧊 Requête [mdf_vendeur] : Répartition des Frigos Danone par Agence / Vendeur
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                      <th className="p-2 border-r border-slate-300">Vendeur / Agence</th>
                      <th className="p-2 border-r border-slate-300 text-center w-24">Total Frigos</th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 bg-blue-50 text-blue-900">
                        EVR 2016 (1ère Gén)
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 bg-emerald-50 text-emerald-900">
                        UGUR 2026 (Nouvelle Gén)
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-20">Autres</th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 text-emerald-800">
                        Contrats Rendus ✔
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 text-red-800">
                        Non Rendus / Attente
                      </th>
                      <th className="p-2 text-center w-36">Conformité des Contrats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {mdfVendeurRows.map((row) => (
                      <tr key={row.vendeur} className="hover:bg-slate-50 transition">
                        <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                          {row.vendeur}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-blue-900">
                          {row.totalFrigos}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-blue-50/50 text-blue-900">
                          {row.evr2016}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-emerald-50/50 text-emerald-900">
                          {row.ugur2026}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-500">
                          {row.autres}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-emerald-700">
                          {row.contratRendu}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-red-700">
                          {row.contratNonRendu}
                        </td>
                        <td className="p-2 text-center">
                          <div className="flex items-center gap-2 justify-center">
                            <div className="w-16 bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  row.tauxConformite >= 80
                                    ? 'bg-emerald-500'
                                    : row.tauxConformite >= 50
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                                }`}
                                style={{ width: `${row.tauxConformite}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold text-[10px] w-8">
                              {row.tauxConformite}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Matrice des Fréquences de Visites */}
        {activeTab === 'frequa' && (
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="p-2.5 bg-slate-50 border-b border-slate-300 font-bold text-slate-800 flex justify-between items-center">
              <span>
                📅 Requête [Clients_frequa] : Matrice de Fréquence Hebdomadaire des Visites par
                Vendeur
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300">Vendeur / Agence</th>
                    <th className="p-2 border-r border-slate-300 text-center w-24">
                      Portefeuille Clients
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-20">1 j/sem (F1)</th>
                    <th className="p-2 border-r border-slate-300 text-center w-20">2 j/sem (F2)</th>
                    <th className="p-2 border-r border-slate-300 text-center w-20 bg-yellow-50 text-[#800000]">
                      3 j/sem (F3)
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-20">4 j/sem (F4)</th>
                    <th className="p-2 border-r border-slate-300 text-center w-20 bg-blue-50 text-blue-900">
                      6 j/sem (F6)
                    </th>
                    <th className="p-2 text-center w-32 bg-emerald-50 text-emerald-900">
                      Total Visites / Semaine
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {frequaRows.map((row) => (
                    <tr key={row.vendeur} className="hover:bg-slate-50 transition">
                      <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                        {row.vendeur}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-blue-900">
                        {row.totalClients}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono">
                        {row.f1}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono">
                        {row.f2}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-yellow-50/60 text-[#800000]">
                        {row.f3}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono">
                        {row.f4}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-blue-50/60 text-blue-900">
                        {row.f6}
                      </td>
                      <td className="p-2 text-center font-mono font-bold text-emerald-800 bg-emerald-50/50">
                        {row.tauxCouvertureHebdo} visites
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: Faible Rentabilité */}
        {activeTab === 'faible_rentabilite' && (
          <div className="space-y-3">
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-900 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs">
                  Alerte Sous-Performance Matériel Danone (CA &lt; 800 DH/mois)
                </div>
                <div className="text-[11px] text-purple-800 mt-0.5">
                  Ces clients disposent d&apos;une vitrine réfrigérée Danone mais génèrent un chiffre
                  d&apos;affaires inférieur au seuil contractuel.
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
              <table className="w-full text-start border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300">Code MDF</th>
                    <th className="p-2 border-r border-slate-300">Client Titulaire</th>
                    <th className="p-2 border-r border-slate-300">Secteur</th>
                    <th className="p-2 border-r border-slate-300 text-end w-28">CA Réalisé</th>
                    <th className="p-2 border-r border-slate-300 text-center w-28">Écart Seuil</th>
                    <th className="p-2 text-center w-36">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {lowRentabilityList.map((item, idx) => {
                    const ecart = item.caMensuelMoyen - 800
                    return (
                      <tr key={`${item.code}-${idx}`} className="hover:bg-purple-50/30 transition">
                        <td className="p-2 border-r border-slate-200 font-mono font-bold text-blue-900">
                          {item.code}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <div className="font-bold text-slate-800">
                            {item.clientCode ? `(${item.clientCode}) ` : ''}
                            {item.clientNom}
                          </div>
                          <div className="text-[10px] text-slate-500">{item.frigo}</div>
                        </td>
                        <td className="p-2 border-r border-slate-200 text-slate-600">
                          {item.secteur}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-end font-mono font-bold text-red-600">
                          {item.caMensuelMoyen.toLocaleString('fr-FR')} DH
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-red-700 font-semibold">
                          {ecart} DH
                        </td>
                        <td className="p-2 text-center">
                          <button
                            onClick={() =>
                              toast.info(
                                `Avis d'optimisation programmé pour le client ${item.clientCode}`
                              )
                            }
                            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-md font-medium text-[10px] shadow-xs cursor-pointer"
                          >
                            Planifier Retrait / Relance
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Processing & Follow-up of a Fridge Inspection / Breakdown Report */}
      {processingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">
                  {isAr
                    ? `معالجة وتتبع تقرير الثلاجة #${processingItem.id} — (${processingItem.refClient})`
                    : `Traitement & Suivi Rapport Frigo #${processingItem.id} — (${processingItem.refClient})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProcessingItem(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[82vh] overflow-y-auto">
              {/* Formatted WhatsApp Preview Box */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-900">
                    {isAr
                      ? `معاينة رسالة واتساب المسؤول (${waConfig.responsablePhone || 'غير محدد'}):`
                      : `Aperçu message WhatsApp Responsable (${waConfig.responsablePhone || 'non configuré'}) :`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(processingItem)}
                      className="px-2 py-1 rounded bg-white border border-emerald-300 text-emerald-800 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{isAr ? 'نسخ' : 'Copier'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendToResponsableWhatsApp(processingItem)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>{isAr ? 'إرسال لواتساب المسؤول' : 'Envoyer WhatsApp'}</span>
                    </button>
                  </div>
                </div>
                <pre
                  dir="ltr"
                  className="text-[11px] font-mono bg-white p-2.5 rounded-lg border border-emerald-200 whitespace-pre-wrap text-slate-800 leading-relaxed"
                >
                  {buildItemWhatsAppMessage(processingItem)}
                </pre>
              </div>

              {/* Status & Technician */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'حالة المعالجة:' : 'Statut de traitement :'}
                  </label>
                  <select
                    value={procStatut}
                    onChange={(e) => setProcStatut(e.target.value as MdfTraitementStatus)}
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-bold bg-slate-50"
                  >
                    <option value="NOUVEAU">
                      {isAr ? '⏳ جديد / بانتظار التوجيه' : '⏳ Nouveau'}
                    </option>
                    <option value="ENVOYE_RESPONSABLE">
                      {isAr ? '📲 أُرسل إلى واتساب المسؤول' : '📲 Envoyé au Responsable'}
                    </option>
                    <option value="EN_COURS">
                      {isAr ? '🔧 قيد الإصلاح الميداني' : '🔧 En cours de réparation'}
                    </option>
                    <option value="TRAITE">
                      {isAr ? '✅ تمت المعالجة والإصلاح' : '✅ Traité / Réparé'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'اسم التقني / المتدخل:' : 'Technicien / Frigoriste :'}
                  </label>
                  <input
                    type="text"
                    value={procTechnicien}
                    onChange={(e) => setProcTechnicien(e.target.value)}
                    placeholder={isAr ? 'اسم التقني المكلف' : 'Nom du frigoriste'}
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'تاريخ المعالجة / الإصلاح:' : 'Date intervention :'}
                  </label>
                  <input
                    type="date"
                    value={procDateRep}
                    onChange={(e) => setProcDateRep(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isAr
                    ? 'تقرير وملاحظة المعالجة (قطع الغيار المستبدلة / النتيجة):'
                    : "Rapport d'intervention & pièces remplacées :"}
                </label>
                <textarea
                  rows={2}
                  value={procObsRep}
                  onChange={(e) => setProcObsRep(e.target.value)}
                  placeholder={
                    isAr
                      ? 'مثال: تم تغيير نابض الباب وضبط التيرموستات على 4 درجات...'
                      : 'Ex: Remplacement ressort porte + réglage thermostat à 4°C...'
                  }
                  className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={procSendFrig}
                    onChange={(e) => setProcSendFrig(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>
                    {isAr ? 'تم إشعار تقني التبريد / المسؤول' : 'Transmis au Frigoriste / Responsable'}
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={procSendSoc}
                    onChange={(e) => setProcSendSoc(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>{isAr ? 'تم إشعار شركة دانون (SAV Société)' : 'Transmis à Société Danone'}</span>
                </label>
              </div>

              <div className="pt-3 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProcessingItem(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="button"
                  disabled={savingProcess}
                  onClick={handleSaveProcessModal}
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ المعالجة' : 'Enregistrer le traitement'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add New Report from Office */}
      {showNewReportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-sky-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Snowflake className="w-4 h-4 text-cyan-300" />
                <h3 className="font-bold text-sm">
                  {isAr
                    ? 'تسجيل تقرير فحص / عطل ثلاجة دانون جديد'
                    : 'Nouveau Signalement / Contrôle Frigo MDF'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewReportModal(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'رقم الزبون:' : 'Code Client :'}
                  </label>
                  <input
                    type="text"
                    value={newRefClient}
                    onChange={(e) => handleLookupClientCode(e.target.value)}
                    placeholder="Ex: 5597"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'اسم الزبون:' : 'Nom du Client :'}
                  </label>
                  <input
                    type="text"
                    value={newClientNom}
                    onChange={(e) => setNewClientNom(e.target.value)}
                    placeholder="zeg25 MOHAMED EL BOUTOUBI"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'هاتف الزبون:' : 'Tél Client :'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newClientTel}
                    onChange={(e) => setNewClientTel(e.target.value)}
                    placeholder="0624361995"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'كود الثلاجة (EVR/UGUR):' : 'Code Frigo :'}
                  </label>
                  <input
                    type="text"
                    value={newCodeFrigo}
                    onChange={(e) => setNewCodeFrigo(e.target.value)}
                    placeholder="EVR06501500352"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'الرقم التسلسلي:' : 'N° Série :'}
                  </label>
                  <input
                    type="text"
                    value={newSerialFrigo}
                    onChange={(e) => setNewSerialFrigo(e.target.value)}
                    placeholder="111504278"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isAr ? 'نوع المشكل 🔧:' : 'Type de problème 🔧 :'}
                </label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {MDF_COMMON_PROBLEM_TYPES.slice(0, 7).map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => setNewTypePanne(p.code)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                        newTypePanne === p.code
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {p.code}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={newTypePanne}
                  onChange={(e) => setNewTypePanne(e.target.value)}
                  placeholder="RESSORT PORTE"
                  className="w-full p-2 rounded-lg border border-slate-300 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'اسم البائع:' : 'Vendeur :'}
                  </label>
                  <select
                    value={newVendeur}
                    onChange={(e) => {
                      const val = e.target.value
                      setNewVendeur(val)
                      const tel = resolveSellerPhone(val)
                      if (tel) setNewVendeurTel(tel)
                    }}
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                  >
                    <option value="MDF">MDF</option>
                    {vendeursList.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isAr ? 'هاتف البائع:' : 'Tél Vendeur :'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newVendeurTel}
                    onChange={(e) => setNewVendeurTel(e.target.value)}
                    placeholder="0654051029"
                    className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isAr ? 'رابط الموقع الجغرافي (Google Maps):' : 'Lien GPS Google Maps :'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newGpsLink}
                  onChange={(e) => setNewGpsLink(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full p-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>

              <div className="pt-2 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewReportModal(false)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="button"
                  disabled={savingNewReport}
                  onClick={() => handleCreateNewReport(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'حفظ فقط' : 'Enregistrer'}
                </button>
                <button
                  type="button"
                  disabled={savingNewReport}
                  onClick={() => handleCreateNewReport(true)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ وإرسال لواتساب المسؤول' : 'Enregistrer & WhatsApp Resp.'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
