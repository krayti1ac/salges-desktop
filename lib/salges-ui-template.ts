'use client'

import { useEffect, useState } from 'react'
import {
  getSavedWorkspaceMode,
  LEGACY_MODE_STORAGE_KEY,
  MODE_STORAGE_KEY,
  SmartRoleId,
  WorkspaceUiMode,
} from '@/lib/smart-alerts'

export interface ScreenHeaderMeta {
  code: string
  title: string
  subtitle: string
  sectionBadge: string
}

/**
 * Jetons visuels unifiés SALGES (Classic Win32 / MS Access & Moderne Next.js)
 */
export const SALGES_TEMPLATE_CLASSES = {
  classicWindow:
    'flex-1 flex flex-col min-h-0 min-w-0 bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040]',
  classicHeader:
    'shrink-0 px-2.5 py-1 flex items-center justify-between select-none bg-[#0000ff] text-white border-b-2 border-[#000080]',
  classicBody: 'flex-1 flex flex-col min-h-0 min-w-0 overflow-y-auto p-1.5 bg-[#c0c0c0]',
  classicFooter:
    'shrink-0 px-2 py-0.5 flex items-center justify-between text-[11px] select-none bg-[#d4d0c8] border-t border-white text-black',

  modernWindow:
    'flex-1 flex flex-col min-h-0 min-w-0 rounded-xl border border-slate-200/90 bg-white shadow-sm overflow-hidden',
  modernHeader:
    'shrink-0 px-3.5 py-2 flex items-center justify-between gap-3 select-none bg-gradient-to-r from-slate-900 via-slate-800 to-sky-900 text-white border-b border-slate-700/80',
  modernBody: 'flex-1 flex flex-col min-h-0 min-w-0 overflow-y-auto p-3 sm:p-4 bg-[#f8fafc]',
  modernFooter:
    'shrink-0 px-3.5 py-1.5 flex items-center justify-between text-[11px] select-none bg-slate-50 border-t border-slate-200 text-slate-600',

  modernCard: 'rounded-xl border border-slate-200 bg-white shadow-2xs',
  modernInput:
    'h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none',
  modernBtnPrimary:
    'inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white px-3 py-1.5 text-xs font-semibold shadow-2xs transition cursor-pointer',
  modernBtnSecondary:
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold transition cursor-pointer',
} as const

/**
 * Hook client synchronisé avec le sélecteur global Classic / Moderne de SalgesDesktopShell.
 */
export function useSalgesWorkspaceMode(): WorkspaceUiMode {
  const [mode, setMode] = useState<WorkspaceUiMode>('classic')

  useEffect(() => {
    setMode(getSavedWorkspaceMode())

    const onRoleOrModeChange = (e: Event) => {
      const custom = e as CustomEvent<{ role?: SmartRoleId; mode?: WorkspaceUiMode }>
      if (custom.detail?.mode === 'classic' || custom.detail?.mode === 'smart') {
        setMode(custom.detail.mode)
        return
      }
      setMode(getSavedWorkspaceMode())
    }

    const onStorageChange = (e: StorageEvent) => {
      if (!e.key || e.key === MODE_STORAGE_KEY || e.key === LEGACY_MODE_STORAGE_KEY) {
        setMode(getSavedWorkspaceMode())
      }
    }

    window.addEventListener('salges-role-change', onRoleOrModeChange)
    window.addEventListener('storage', onStorageChange)
    return () => {
      window.removeEventListener('salges-role-change', onRoleOrModeChange)
      window.removeEventListener('storage', onStorageChange)
    }
  }, [])

  return mode
}

/**
 * Résout un en-tête unifié (Code, Titre, Sous-titre, Module) pour chaque écran / sous-onglet SALGES.
 */
export function resolveScreenHeaderMeta(
  pathname: string,
  searchQuery: string,
  isAr: boolean
): ScreenHeaderMeta {
  const cleanQuery = searchQuery.startsWith('?') ? searchQuery.slice(1) : searchQuery
  const params = new URLSearchParams(cleanQuery)
  const mode = (params.get('mode') || '').toLowerCase()
  const view = (params.get('view') || params.get('tab') || '').toLowerCase()

  // Accueil Cockpit
  if (pathname === '/admin') {
    return isAr
      ? {
          code: 'ACCUEIL',
          title: 'لوحة القيادة الرئيسية — SALGES ERP',
          subtitle: 'فضاء العمليات الموحد · إيداع دانون المركزي',
          sectionBadge: 'عام',
        }
      : {
          code: 'ACCUEIL',
          title: 'TABLEAU DE BORD — SALGES ERP',
          subtitle: 'Espace Opérationnel Unifié · Dépositaire Centrale Danone',
          sectionBadge: 'Général',
        }
  }

  // Terminal POS, Parcours Carte POS & Permissions Mobile POS
  if (pathname === '/sales/new') {
    return isAr
      ? {
          code: 'POS-01',
          title: 'محطة نقطة البيع المتنقلة — SALGES POS',
          subtitle: 'البيع المباشر، التحصيل، الفوترة وإغلاق يومية البائع',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-01',
          title: 'TERMINAL MOBILE POS — Vente Embarquée',
          subtitle: 'Facturation Directe, Encaissements & Clôture Fin de Journée POS',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname === '/sales/map') {
    return isAr
      ? {
          code: 'POS-MAP',
          title: 'خريطة مسار الجولة اليومية — POS',
          subtitle: 'تتبع نقاط البيع والزيارات المنجزة والمتبقية على الخريطة',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-MAP',
          title: 'SUIVI PARCOURS JOURNÉE — Carte POS',
          subtitle: 'Suivi Géographique des Points de Vente Visités & Restants',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname.includes('/chargement-prep') || (pathname.includes('/loading') && (view === 'pos_requests' || view === 'demandes_pos'))) {
    return isAr
      ? {
          code: 'POS-CHG',
          title: 'طلبات وتحضير شحن البائعين — POS',
          subtitle: 'استقبال ومراجعة والمصادقة على طلبات الشحن الواردة من أجهزة POS',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-CHG',
          title: 'DEMANDES & PRÉPARATION CHARGEMENT POS',
          subtitle: 'Réception, Ajustement Stock & Validation des Demandes Terminaux POS',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname.includes('/admin/fleet')) {
    return isAr
      ? {
          code: 'POS-FLOTTE',
          title: 'لوحة تتبع المركبات والخرائط الحية — Flotte',
          subtitle: 'متابعة الموقع المباشر، مسار اليوم ورادار التغطية بالقطاعات وإدارة المركبات وخادم Traccar',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-FLOTTE',
          title: 'TABLEAU DE FLOTTE & GPS LIVE',
          subtitle: 'Suivi en Direct, Parcours Journée, Radar de Couverture Par Secteurs & Administration Véhicules',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname.includes('/admin/sync-health')) {
    return isAr
      ? {
          code: 'POS-SYNC',
          title: 'مراقبة صحة المزامنة وإصدارات الأجهزة — Sync Health',
          subtitle: 'متابعة نبضات أجهزة البائعين، الفواتير المعلّقة والفاشلة، وإصدار التطبيق المثبّت قبل الإغلاق المسائي',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-SYNC',
          title: 'SANTÉ SYNCHRONISATION & FLOTTE POS',
          subtitle: 'Supervision en Temps Réel des Terminaux Vendeurs, Files Offline & Versions App POS',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname.includes('/admin/audit-log')) {
    return isAr
      ? {
          code: 'POS-AUDIT',
          title: 'سجل التدقيق الميداني — Audit Terrain',
          subtitle: 'تتبّع العمليات، الفواتير، التعديلات، إخفاء السلع والتنبيهات مع مؤشرات السواقية',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-AUDIT',
          title: 'JOURNAL D’AUDIT TERRAIN POS',
          subtitle: 'Traçabilité Opérations, Ventes, Modifications, Prix & Remises avec Indicateurs d’Intégrité',
          sectionBadge: 'SALGES POS',
        }
  }

  if (pathname.includes('/vendeurs/mobile-permissions')) {
    return isAr
      ? {
          code: 'POS-PRM',
          title: 'صلاحيات وأذونات تطبيق البائعين — Mobile POS',
          subtitle: 'ضبط الصلاحيات الميدانية، طرق الأداء، والقيود الأمنية لكل بائع',
          sectionBadge: 'نظام POS',
        }
      : {
          code: 'POS-PRM',
          title: 'AUTORISATIONS & PERMISSIONS MOBILE POS',
          subtitle: 'Contrôle Granulaire des Droits Terrain, Règlements & Restrictions POS',
          sectionBadge: 'SALGES POS',
        }
  }

  // Chargement & Commandes Agences
  if (pathname.includes('/loading') || pathname.includes('/orders')) {
    return isAr
      ? {
          code: 'CHG-01',
          title: 'شحن وتجهيز الوكالات',
          subtitle: 'إدارة الشحنات، أوامر الخروج، والتوزيع اليومي',
          sectionBadge: 'التوزيع',
        }
      : {
          code: 'CHG-01',
          title: 'COMMANDES AGENCES & CHARGEMENTS',
          subtitle: 'Gestion des Chargements, Ordres de Sortie & Expéditions',
          sectionBadge: 'Distribution',
        }
  }

  // Produits & Articles — Écran Achats & Stock (doit précéder /products)
  if (pathname.includes('/products/achats-stock')) {
    return isAr
      ? {
          code: 'T01-STK',
          title: 'المواد — الشراء، التكلفة والمخزون',
          subtitle: 'الموردون، أثمنة الشراء، الخصومات، PMP والمخزون',
          sectionBadge: 'الشراء والمخزون',
        }
      : {
          code: 'T01-STK',
          title: 'ARTICLES — Achats, Coûts & Stock',
          subtitle: 'Fournisseurs, Prix d’Achat, Ristournes, Colisage & Stock/PMP',
          sectionBadge: 'Achats & Stock',
        }
  }

  // Produits & Articles — Écran Commerce & Tarifs Vente
  if (pathname.includes('/products')) {
    return isAr
      ? {
          code: 'T01-COM',
          title: 'المواد — التجارة، التسعير والعروض',
          subtitle: 'التسعيرات التجارية، التعيين POS، الباركود والعروض',
          sectionBadge: 'التجارة والمبيعات',
        }
      : {
          code: 'T01-COM',
          title: 'ARTICLES — Commerce & Tarifs Vente',
          subtitle: 'Tarifs Secteur/Grossiste/POS, Codes-barres, Arabe & Promotions',
          sectionBadge: 'Commerce',
        }
  }

  // Clients & Analyses (sub-route first)
  if (pathname.includes('/clients/analyses')) {
    return isAr
      ? {
          code: 'CLI-ANL',
          title: 'تحليلات وتقييم مؤشرات الزبناء',
          subtitle: 'معدلات السحب، الثلاجات، وجودة المتابعة التجارية',
          sectionBadge: 'الزبناء',
        }
      : {
          code: 'CLI-ANL',
          title: 'ANALYSES, SCORING & RATIOS CLIENTS',
          subtitle: 'Indicateurs de Prélèvement, Frigos & Ratios Commerciaux',
          sectionBadge: 'Clients',
        }
  }

  // Clients
  if (pathname.includes('/clients') && !pathname.includes('/comptabilite')) {
    return isAr
      ? {
          code: 'CLI-01',
          title: 'الزبناء والوكالات — دليل الزبناء',
          subtitle: 'تحديد الأسعار حسب الزبون، المواقع، وسقف الائتمان',
          sectionBadge: 'الزبناء',
        }
      : {
          code: 'CLI-01',
          title: 'CLIENTS & AGENCES — Répertoire Clients',
          subtitle: 'Fiches Clients, Grilles Tarifaires, Secteurs & Plafonds',
          sectionBadge: 'Clients',
        }
  }

  // Achats sub-routes (before broad /achats)
  if (pathname.includes('/achats/avoirs')) {
    return isAr
      ? {
          code: 'ACH-AVR',
          title: 'مرتجعات وإشعارات الموردين',
          subtitle: 'إدارة إشعارات الدائن ومرتجعات المصنع والمستودعات',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'ACH-AVR',
          title: 'AVOIRS & RETOURS FOURNISSEURS',
          subtitle: 'Saisie, Consultation & Rapprochement des Avoirs Usine',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/achats/facturation')) {
    return isAr
      ? {
          code: 'ACH-FAC',
          title: 'فوترة ومطابقة المشتريات',
          subtitle: 'تجميع وصولات الاستلام وتتبع أداءات المصنع',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'ACH-FAC',
          title: 'FACTURATION & RAPPROCHEMENT ACHATS',
          subtitle: 'Regroupement BLs Usine, Factures & Suivi des Paiements',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/achats/recap') || pathname.includes('/achats/reception-par-mois')) {
    return isAr
      ? {
          code: 'F32',
          title: 'مركز تقارير وملخصات المشتريات',
          subtitle: 'الاستلامات الدورية، المقارنات الشهرية، والتوالف',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'F32',
          title: 'ÉTATS & RÉCAPITULATIFS DES ACHATS',
          subtitle: 'Hub Périodique F32, Matrice 12 Mois, Comparatifs & Audit',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/achats/manquants')) {
    return isAr
      ? {
          code: 'F32-MNQ',
          title: 'كشف النواقص وفوارق المصنع',
          subtitle: 'حصر الفوارق حسب السائق ووصولات الاستلام',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'F32-MNQ',
          title: 'ÉTAT DES MANQUANTS & ÉCARTS USINE',
          subtitle: 'Contrôle des Manquants Livraison par Chauffeur & Période',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/achats/importation')) {
    return isAr
      ? {
          code: 'ACH-IMP',
          title: 'استيراد وصولات المشتريات',
          subtitle: 'معالجة ملفات المشتريات والواردات التجارية',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'ACH-IMP',
          title: 'IMPORTATION BONS D’ACHAT',
          subtitle: 'Saisie Importation & Réceptions Commerciales',
          sectionBadge: 'Achats',
        }
  }

  // Achats & Commandes Fournisseurs
  if (pathname.includes('/achats/commandes')) {
    return isAr
      ? {
          code: 'ACH-CMD',
          title: 'طلبيات الموردين',
          subtitle: 'تموين المصنع ومتابعة أوامر الشراء',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'ACH-CMD',
          title: 'COMMANDES FOURNISSEURS',
          subtitle: 'Approvisionnement Usine & Suivi des Ordres d’Achat',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/achats')) {
    if (mode === 'consultations') {
      return isAr
        ? {
            code: 'ACH-CST',
            title: 'استشارة وصولات الاستلام والمشتريات',
            subtitle: 'تتبع مدخلات المصنع والفواتير حسب الوكالة والمورد',
            sectionBadge: 'المشتريات',
          }
        : {
            code: 'ACH-CST',
            title: 'CONSULTATION BONS DE RÉCEPTION & ACHATS',
            subtitle: 'Historique Entrées Usine, BL Fournisseurs & Écarts',
            sectionBadge: 'Achats',
          }
    }
    return isAr
      ? {
          code: 'T32',
          title: 'استلام المشتريات — مدخلات المصنع',
          subtitle: 'تسجيل وصولات الاستلام، الأثمنة، وحسابات الموردين',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'T32',
          title: 'RÉCEPTION ACHATS — Entrées Marchandises Usine',
          subtitle: 'Saisie des Bons de Réception, Coûts & Mouvements Stock',
          sectionBadge: 'Achats',
        }
  }

  // Inventaire & Stock (sub-routes first)
  if (pathname.includes('/inventory/conversion')) {
    return isAr
      ? {
          code: 'STK-CNV',
          title: 'تحويل وحدات وتعبئة المخزون',
          subtitle: 'التحويل بين الصناديق والوحدات حسب المرجع والتسمية',
          sectionBadge: 'المخزون',
        }
      : {
          code: 'STK-CNV',
          title: 'CONVERSION D’UNITÉS & COLISAGE STOCK',
          subtitle: 'Conversion Caisses / Unités par Référence & Désignation',
          sectionBadge: 'Stock',
        }
  }

  if (pathname.includes('/stock/fiche')) {
    return isAr
      ? {
          code: 'STK-FCH',
          title: 'بطاقة حركة المخزون لكل مادة',
          subtitle: 'سجل المدخلات والمخرجات والرصيد التراكمي',
          sectionBadge: 'المخزون',
        }
      : {
          code: 'STK-FCH',
          title: 'FICHE DE STOCK PAR ARTICLE',
          subtitle: 'Traçabilité Détaillée Entrées / Sorties & Solde Cumulé',
          sectionBadge: 'Stock',
        }
  }

  if (pathname.includes('/inventory') || pathname.includes('/stock')) {
    return isAr
      ? {
          code: 'STK-INV',
          title: 'الجرد الفعلي وحركة المخزون',
          subtitle: 'مخزون غرف التبريد، الجرد الفعلي، وبطاقات الأصناف',
          sectionBadge: 'المخزون',
        }
      : {
          code: 'STK-INV',
          title: 'INVENTAIRE & STOCK — Entrepôt Frigo',
          subtitle: 'Saisie Inventaire Physique, Écarts & Fiches Articles',
          sectionBadge: 'Stock',
        }
  }

  // Ventes & BLs + sous-modules (spécifiques avant /ventes)
  if (pathname.includes('/ventes/avoirs')) {
    return isAr
      ? {
          code: 'VTE-AVR',
          title: 'مرتجعات وإشعارات الزبناء',
          subtitle: 'تسجيل ومراجعة وإلغاء إشعارات الدائن للزبناء',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-AVR',
          title: 'AVOIRS & RETOURS CLIENTS',
          subtitle: 'Saisie, Consultation & Régularisation des Avoirs Clients',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/ventes/facturation')) {
    return isAr
      ? {
          code: 'VTE-FAC',
          title: 'فوترة الزبناء وتجميع الوصولات',
          subtitle: 'توليد الفواتير انطلاقاً من وصولات التسليم واستشارتها',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-FAC',
          title: 'FACTURATION CLIENTS & REGROUPEMENT BL',
          subtitle: 'Génération de Factures, Consultations & Modifications',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/ventes/visites')) {
    return isAr
      ? {
          code: 'VTE-GPS',
          title: 'تتبع الزيارات والخريطة الحية GPS',
          subtitle: 'مراقبة جولات المندوبين وكشف التأخرات الميدانية',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-GPS',
          title: 'SUIVI DES VISITES & CARTE GPS LIVE',
          subtitle: 'Planification Commerciale, Retards & Géolocalisation',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/ventes/commandes')) {
    return isAr
      ? {
          code: 'VTE-CMD',
          title: 'طلبيات الزبناء',
          subtitle: 'تسجيل ومتابعة طلبيات البيع قبل الفوترة',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-CMD',
          title: 'COMMANDES CLIENTS',
          subtitle: 'Saisie, Validation & Transformation en Bons de Livraison',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/ventes/devis')) {
    return isAr
      ? {
          code: 'VTE-DEV',
          title: 'عروض الأسعار — الفواتير التقديرية',
          subtitle: 'إعداد وتتبع عروض الأسعار للزبناء',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-DEV',
          title: 'DEVIS & PROFORMAS CLIENTS',
          subtitle: 'Élaboration des Offres Commerciales & Conversions',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/sales') || pathname.includes('/ventes')) {
    if (mode === 'consultations') {
      return isAr
        ? {
            code: 'VTE-CST',
            title: 'مركز المبيعات — استشارة وصولات التسليم',
            subtitle: 'بحث ومراقبة الوصولات والفواتير اليومية',
            sectionBadge: 'المبيعات',
          }
        : {
            code: 'VTE-CST',
            title: 'CENTRE DES VENTES — Consultations BLs',
            subtitle: 'Recherche, Filtrage & Contrôle des Bons de Livraison',
            sectionBadge: 'Ventes',
          }
    }
    if (mode === 'modifications') {
      return isAr
        ? {
            code: 'VTE-MOD',
            title: 'تعديل ومراجعة وصولات التسليم',
            subtitle: 'تصحيح الكميات، الأسعار، وحالات التوصيل',
            sectionBadge: 'المبيعات',
          }
        : {
            code: 'VTE-MOD',
            title: 'MODIFICATION DES BONS DE LIVRAISON',
            subtitle: 'Ajustement des Quantités, Tarifs & Régularisations',
            sectionBadge: 'Ventes',
          }
    }
    if (mode === 'designation') {
      return isAr
        ? {
            code: 'VTE-DES',
            title: 'المبيعات — البيع حسب التسمية',
            subtitle: 'شاشة الإدخال السريع حسب تسمية المنتوج',
            sectionBadge: 'المبيعات',
          }
        : {
          code: 'VTE-DES',
          title: 'VENTES — Saisie par Désignation',
          subtitle: 'Guichet Rapide Bons de Livraison & Facturation Directe',
          sectionBadge: 'Ventes',
        }
    }
    return isAr
      ? {
          code: 'VTE-01',
          title: 'المبيعات والفوترة — وصولات التسليم',
          subtitle: 'إصدار، طباعة، ومتابعة فواتير التوزيع',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'VTE-01',
          title: 'VENTES & FACTURATION — Bons de Livraison',
          subtitle: 'Édition, Impression A4 & Suivi Commercial Vendeurs',
          sectionBadge: 'Ventes',
        }
  }

  // Chèques & Banques
  if (pathname.includes('/cheques') || pathname.includes('/comptabilite/banques')) {
    return isAr
      ? {
          code: 'TRÉ-CHQ',
          title: 'البنوك والخزينة — محفظة الشيكات',
          subtitle: 'تتبع الشيكات، الكمبيالات، والإيداعات البنكية',
          sectionBadge: 'الخزينة',
        }
      : {
          code: 'TRÉ-CHQ',
          title: 'BANQUE & TRÉSORERIE — Portefeuille Chèques & Effets',
          subtitle: 'Suivi Encaissements, Remises en Banque & Échéancier',
          sectionBadge: 'Trésorerie',
        }
  }

  // Comptabilité (Clôture & sous-modules)
  if (pathname.includes('/comptabilite/cloture')) {
    return isAr
      ? {
          code: 'F16',
          title: 'المحاسبة — إغلاق الصناديق (شباك 60 ثانية)',
          subtitle: 'تصفية وكالات البائعين، النقد، الشيكات، والمصادقة',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'F16',
          title: 'COMPTABILITÉ — Clôture & Caisses Vendeurs',
          subtitle: 'Guichet Clôture 60s, Règlements Espèces & Écarts Journée',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/caisse')) {
    return isAr
      ? {
          code: 'CPT-CAI',
          title: 'صندوق الخزينة وحركات السيولة',
          subtitle: 'المداخيل، المصاريف، والرصيد اليومي للصندوق',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-CAI',
          title: 'CAISSE & MOUVEMENTS ESPÈCES',
          subtitle: 'Journal de Caisse, Recettes, Dépenses & Solde Coffre',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/clients')) {
    return isAr
      ? {
          code: 'CPT-CLI',
          title: 'محاسبة الزبناء ومستحقات الديون',
          subtitle: 'أرصدة الزبناء، التسديدات، واسترجاعات الوصولات',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-CLI',
          title: 'COMPTABILITÉ CLIENTS & RÈGLEMENTS',
          subtitle: 'Relevés Comptables, Encaissements & Retours BL',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/fournisseurs')) {
    return isAr
      ? {
          code: 'CPT-FRN',
          title: 'محاسبة الموردين والذمم الدائنة',
          subtitle: 'الفواتير، الأداءات، وكشوفات الحسابات',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-FRN',
          title: 'COMPTABILITÉ FOURNISSEURS',
          subtitle: 'Suivi Soldes Usines, Règlements & Relevés Fournisseurs',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/impaye')) {
    return isAr
      ? {
          code: 'CPT-IMP',
          title: 'الأوراق المالية غير المؤداة والشيكات المرجعة',
          subtitle: 'متابعة واستخلاص الشيكات والكمبيالات المرجعة',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-IMP',
          title: 'IMPAYÉS & REJETS BANCAIRES',
          subtitle: 'Gestion des Chèques & Effets Impayés et Recouvrement',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/lettrage')) {
    return isAr
      ? {
          code: 'CPT-LET',
          title: 'ربط وتسوية الفواتير (Lettrage)',
          subtitle: 'مطابقة التسديدات مع وصولات التسليم والفواتير',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-LET',
          title: 'LETTRAGE & RAPPROCHEMENT',
          subtitle: 'Affectation des Règlements sur Factures & Bons de Livraison',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/delettrage')) {
    return isAr
      ? {
          code: 'CPT-DLT',
          title: 'فك ارتباط التسويات (Délettrage)',
          subtitle: 'مراجعة وإلغاء التسويات المحاسبية السابقة',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-DLT',
          title: 'DÉLETTRAGE & RÉGULARISATION',
          subtitle: 'Annulation Contrôlée des Rapprochements Antérieurs',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite/mvm')) {
    return isAr
      ? {
          code: 'CPT-MVM',
          title: 'الحركات المحاسبية والعمليات المتنوعة',
          subtitle: 'تقييد الحركات المالية والتحويلات الداخلية',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-MVM',
          title: 'MOUVEMENTS COMPTABLES & OD',
          subtitle: 'Journal des Opérations Diverses & Mouvements Financiers',
          sectionBadge: 'Comptabilité',
        }
  }

  if (pathname.includes('/comptabilite')) {
    return isAr
      ? {
          code: 'CPT-01',
          title: 'المحاسبة العامة والتصفية',
          subtitle: 'إغلاق الصناديق والمحاسبة اليومية',
          sectionBadge: 'المحاسبة',
        }
      : {
          code: 'CPT-01',
          title: 'COMPTABILITÉ — Gestion & Trésorerie',
          subtitle: 'Clôture Journalière, Caisses & Règlements',
          sectionBadge: 'Comptabilité',
        }
  }

  // Fournisseurs
  if (pathname.includes('/fournisseurs')) {
    return isAr
      ? {
          code: 'FRN-01',
          title: 'الموردون — دليل الشركاء والمصانع',
          subtitle: 'بيانات الموردين، المعرفات الضريبية، وشروط الأداء',
          sectionBadge: 'الشركاء',
        }
      : {
          code: 'FRN-01',
          title: 'FOURNISSEURS — Gestion & Paramétrage',
          subtitle: 'Répertoire Partenaires, Usines & Identifiants Fiscaux',
          sectionBadge: 'Partenaires',
        }
  }

  // Vendeurs / Chauffeurs
  if (pathname.includes('/sellers') || pathname.includes('/chauffeurs')) {
    return isAr
      ? {
          code: 'RH-VND',
          title: 'فرق البيع والمندوبون',
          subtitle: 'دليل البائعين، السائقين، والشاحنات المخصصة',
          sectionBadge: 'الفرق',
        }
      : {
          code: 'RH-VND',
          title: 'ÉQUIPES DE VENTE — Vendeurs & Chauffeurs',
          subtitle: 'Table Utilisateurs, Camions & Affectations Agences',
          sectionBadge: 'Équipes',
        }
  }

  // Transferts
  if (pathname.includes('/transfers')) {
    return isAr
      ? {
          code: 'TRF-01',
          title: 'التحويلات وحركات بين المستودعات',
          subtitle: 'تحضير الشحن، المصالحة المسائية، وتحويلات الوكالات',
          sectionBadge: 'اللوجستيك',
        }
      : {
          code: 'TRF-01',
          title: 'TRANSFERTS — Mouvements Inter-Dépôts',
          subtitle: 'Préparation Chargement, Réconciliation & Flux Agences',
          sectionBadge: 'Logistique',
        }
  }

  // Avaries & Retours
  if (pathname.includes('/exchanges')) {
    return isAr
      ? {
          code: 'AVR-01',
          title: 'التوالف والإرجاعات والمعاوضات',
          subtitle: 'تسجيل التوالف، إرجاعات الزبناء، والمصادقة',
          sectionBadge: 'المراقبة',
        }
      : {
          code: 'AVR-01',
          title: 'AVARIES & RETOURS — Échanges & Démarques',
          subtitle: 'Suivi Pertes, Retours Agences & Avoirs Qualité',
          sectionBadge: 'Contrôle',
        }
  }

  // Affectations
  if (pathname.includes('/affectation')) {
    return isAr
      ? {
          code: 'AFF-01',
          title: 'التعيينات — الزبناء والمندوبون والقطاعات',
          subtitle: 'ربط الزبناء بالبائعين وتنظيم الجولات اليومية',
          sectionBadge: 'التنظيم',
        }
      : {
          code: 'AFF-01',
          title: 'AFFECTATIONS — Clients, Vendeurs & Secteurs',
          subtitle: 'Maillage Commercial, Secteurs & Rattachement Agences',
          sectionBadge: 'Organisation',
        }
  }

  // Objectifs
  if (pathname.includes('/objectives')) {
    return isAr
      ? {
          code: 'OBJ-01',
          title: 'الأهداف والمقارنات التجارية',
          subtitle: 'تتبع نسب الإنجاز وأداء الفرق حسب المنتجات',
          sectionBadge: 'الأداء',
        }
      : {
          code: 'OBJ-01',
          title: 'OBJECTIFS & COMPARATIFS',
          subtitle: 'Suivi Commercial, Quotas Vendeurs & Ratios de Réalisation',
          sectionBadge: 'Performance',
        }
  }

  // Emballages & Rendus
  if (pathname.includes('/emballages-rendus')) {
    return isAr
      ? {
          code: 'EMB-01',
          title: 'الصناديق والتغليف (Consignes & Rendus)',
          subtitle: 'متابعة أرصدة الصناديق الفارغة بين الزبناء والمستودع',
          sectionBadge: 'التغليف',
        }
      : {
          code: 'EMB-01',
          title: 'EMBALLAGES & RENDUS — Caisses & Palettes',
          subtitle: 'Suivi des Consignes, Retours Vides & Balances Matériel',
          sectionBadge: 'Emballages',
        }
  }

  // Situations
  if (pathname.includes('/situations')) {
    return isAr
      ? {
          code: 'SIT-01',
          title: 'الوضعيات العامة ولوحات التسيير',
          subtitle: 'الحصيلة التجارية، السيولة، والديون المستحقة',
          sectionBadge: 'الإدارة',
        }
      : {
          code: 'SIT-01',
          title: 'SITUATIONS & ÉTATS — Tableaux de Gestion',
          subtitle: 'Synthèse Globale, Créances Clients & Soldes Partenaires',
          sectionBadge: 'Direction',
        }
  }

  // Statistiques & Rapports (spécifiques avant /statistiques)
  if (pathname.includes('/statistiques/achats')) {
    return isAr
      ? {
          code: 'STA-ACH',
          title: 'إحصائيات وتحليلات المشتريات',
          subtitle: 'تطور الاستلامات، الموردين، والخصومات الصناعية',
          sectionBadge: 'المشتريات',
        }
      : {
          code: 'STA-ACH',
          title: 'STATISTIQUES & ANALYSES DES ACHATS',
          subtitle: 'Évolution Réceptions Usine, Fournisseurs & Remises',
          sectionBadge: 'Achats',
        }
  }

  if (pathname.includes('/statistiques/ventes')) {
    return isAr
      ? {
          code: 'STA-VTE',
          title: 'إحصائيات وتحليلات المبيعات',
          subtitle: 'أداء البائعين، القطاعات، الزبناء والأصناف المباعة',
          sectionBadge: 'المبيعات',
        }
      : {
          code: 'STA-VTE',
          title: 'STATISTIQUES & ANALYSES DES VENTES',
          subtitle: 'Performance Commerciale, Secteurs, Clients & Articles',
          sectionBadge: 'Ventes',
        }
  }

  if (pathname.includes('/statistiques') || pathname.includes('/reports')) {
    return isAr
      ? {
          code: 'STA-01',
          title: 'الإحصائيات والتقارير',
          subtitle: 'التحليلات التفصيلية والمطبوعات الإدارية',
          sectionBadge: 'التقارير',
        }
      : {
          code: 'STA-01',
          title: 'STATISTIQUES & RAPPORTS',
          subtitle: 'Analyses Décisionnelles, Palmarès & Éditions A4',
          sectionBadge: 'Reporting',
        }
  }

  // Parc Frigos MDF, Tarifs, Commissions, Services, Marchés, Utilisateurs, Agences, Référentiels
  if (pathname.includes('/mdf')) {
    return isAr
      ? {
          code: 'MDF-01',
          title: 'حظيرة ثلاجات دانون والصيانة',
          subtitle: 'توزيع ثلاجات EVR و UGUR، العقود، وتتبع الأعطال',
          sectionBadge: 'المراقبة',
        }
      : {
          code: 'MDF-01',
          title: 'PARC FRIGOS DANONE (MDF) & SAV',
          subtitle: 'Suivi EVR/UGUR, Contrats Dépositaire & Réparations',
          sectionBadge: 'Contrôle',
        }
  }

  if (pathname.includes('/tarifs')) {
    return isAr
      ? {
          code: 'TRF-CLI',
          title: 'جداول التسعيرات والأسعار الخاصة',
          subtitle: 'تخصيص الأثمنة حسب الزبون والفئة والمادة',
          sectionBadge: 'التجارة',
        }
      : {
          code: 'TRF-CLI',
          title: 'GRILLES TARIFAIRES & PRIX SPÉCIAUX',
          subtitle: 'Tarification Personnalisée par Client, Type & Article',
          sectionBadge: 'Commerce',
        }
  }

  if (pathname.includes('/commissions')) {
    return isAr
      ? {
          code: 'COM-VND',
          title: 'عمولات وحوافز البائعين',
          subtitle: 'ضبط نسب العمولة حسب الأصناف والمندوبين',
          sectionBadge: 'الفرق',
        }
      : {
          code: 'COM-VND',
          title: 'COMMISSIONS & PRIMES VENDEURS',
          subtitle: 'Paramétrage des Taux de Commission par Article & Vendeur',
          sectionBadge: 'Équipes',
        }
  }

  if (pathname.includes('/services')) {
    return isAr
      ? {
          code: 'SRV-01',
          title: 'تدبير الخدمات والعمليات',
          subtitle: 'تعريف وتسعير الخدمات الملحقة والفوترة',
          sectionBadge: 'الأدوات',
        }
      : {
          code: 'SRV-01',
          title: 'GESTION DES SERVICES & PRESTATIONS',
          subtitle: 'Référentiel Services, Tarifs & Affectations Comptables',
          sectionBadge: 'Outils',
        }
  }

  if (pathname.includes('/marches')) {
    return isAr
      ? {
          code: 'MRC-01',
          title: 'تدبير الصفقات والعقود',
          subtitle: 'متابعة صفقات التوريد والشروط التجارية',
          sectionBadge: 'التجارة',
        }
      : {
          code: 'MRC-01',
          title: 'GESTION DES MARCHÉS & CONTRATS',
          subtitle: 'Suivi des Marchés Publics, Conditions & Engagements',
          sectionBadge: 'Commerce',
        }
  }

  if (pathname.includes('/admin/roles')) {
    return isAr
      ? {
          code: 'ROL-01',
          title: 'تعريف الأدوار وصلاحيات الشاشات — SALGES RÔLES',
          subtitle: 'إدارة الأدوار وتحديد الشاشات وصلاحيات الولوج وتغيير البيانات والحذف',
          sectionBadge: 'الإدارة والحكامة',
        }
      : {
          code: 'ROL-01',
          title: 'DÉFINITION DES RÔLES & PERMISSIONS ÉCRANS',
          subtitle: 'Configuration des Rôles SALGES, Écrans Autorisés & Droits (Accès · Modification · Suppression)',
          sectionBadge: 'Gouvernance',
        }
  }

  if (pathname.includes('/users/edit') || pathname.includes('/users/new') || pathname.includes('/permissions')) {
    return isAr
      ? {
          code: 'USR-01',
          title: 'المستخدمون والأدوار والصلاحيات',
          subtitle: 'إدارة حسابات المكتب و POS وصلاحيات القوائم والكوطا',
          sectionBadge: 'الإدارة',
        }
      : {
          code: 'USR-01',
          title: 'UTILISATEURS, RÔLES & AUTORISATIONS',
          subtitle: 'Gestion Comptes Bureau/POS, Permissions Menus & Quotas',
          sectionBadge: 'Gestion',
        }
  }

  if (pathname.includes('/agencies/details') || pathname.includes('/finance/agences')) {
    return isAr
      ? {
          code: 'AGC-01',
          title: 'الوكالات والمستودعات والهوية',
          subtitle: 'معلومات الوكالة، الترويسة الرسمية، ونقاط التوزيع',
          sectionBadge: 'الإدارة',
        }
      : {
          code: 'AGC-01',
          title: 'AGENCES, DÉPÔTS & IDENTITÉ',
          subtitle: 'Paramétrage Dépôts, En-têtes Officiels & Points de Vente',
          sectionBadge: 'Gestion',
        }
  }

  if (pathname.includes('/finance/profitability')) {
    return isAr
      ? {
          code: 'FIN-RENT',
          title: 'تقرير الربح الصافي والربحية حسب الجولة',
          subtitle: 'CA Net · كلفة الشراء · الشونج · مصاريف الجولة · العمولات والربح الصافي',
          sectionBadge: 'المالية',
        }
      : {
          code: 'FIN-RENT',
          title: 'RENTABILITÉ & BÉNÉFICE NET PAR TOURNÉE',
          subtitle: 'CA Net · COGS · Change Net · Dépenses Route · Commissions & Bénéfice Net',
          sectionBadge: 'Finance',
        }
  }

  if (pathname.includes('/finance/') || pathname.includes('/articles/emballages') || pathname.includes('/personnel')) {
    return isAr
      ? {
          code: 'REF-01',
          title: 'الجداول المرجعية والإعدادات',
          subtitle: 'البنوك، الصناديق، التغليف، المصاريف والأصناف المرجعية',
          sectionBadge: 'المراجع',
        }
      : {
          code: 'REF-01',
          title: 'TABLES DE RÉFÉRENCE & PARAMÉTRAGE',
          subtitle: 'Banques, Caisses, Emballages, Charges & Référentiels Maîtres',
          sectionBadge: 'Référentiels',
        }
  }

  if (pathname.includes('/barcodes')) {
    return isAr
      ? {
          code: 'BAR-01',
          title: 'طباعة الباركود والملصقات',
          subtitle: 'توليد وطباعة ملصقات A4 وحرارية للأصناف',
          sectionBadge: 'الأدوات',
        }
      : {
          code: 'BAR-01',
          title: 'IMPRESSION CODES-BARRES & ÉTIQUETTES',
          subtitle: 'Génération & Impression Étiquettes A4 / Thermiques',
          sectionBadge: 'Outils',
        }
  }

  if (pathname.includes('/import') || pathname.includes('/tools/data-import')) {
    return isAr
      ? {
          code: 'IMP-01',
          title: 'استيراد واسترجاع البيانات',
          subtitle: 'استيراد ملفات Excel و CSV ومعالجة البيانات المرجعية',
          sectionBadge: 'الأدوات',
        }
      : {
          code: 'IMP-01',
          title: 'IMPORTATION & REPRISE DES DONNÉES',
          subtitle: 'Import Excel / CSV & Synchronisation Bases Externes',
          sectionBadge: 'Outils',
        }
  }

  // Paramètres & Synchronisation (spécifiques avant /settings)
  if (pathname.includes('/settings/retours')) {
    return isAr
      ? {
          code: 'CFG-RET',
          title: 'سياسة وضبط المرتجعات',
          subtitle: 'قواعد قبول المرتجعات والتوالف بين المكتب و POS',
          sectionBadge: 'الإعدادات',
        }
      : {
          code: 'CFG-RET',
          title: 'POLITIQUE & CONTRÔLE DES RETOURS',
          subtitle: 'Règles de Validation, Seuils & Contrôle Retours Desktop/POS',
          sectionBadge: 'Paramètres',
        }
  }

  if (pathname.includes('/settings')) {
    if (view === 'telegram') {
      return isAr
        ? {
            code: 'CFG-TG',
            title: 'إعدادات وتنبيهات تيليغرام الذكية',
            subtitle: 'ربط الإشعارات الفورية ومراقبة التنبيهات الحية',
            sectionBadge: 'الإعدادات',
          }
        : {
            code: 'CFG-TG',
            title: 'CENTRE D’ALERTES INTELLIGENTES TELEGRAM',
            subtitle: 'Configuration Bot, Notifications Temps Réel & Journaux',
            sectionBadge: 'Paramètres',
          }
    }
    return isAr
      ? {
          code: 'CFG-01',
          title: 'إعدادات النظام والصلاحيات والمزامنة',
          subtitle: 'تسيير المستخدمين، الوكالات، وقواعد البيانات',
          sectionBadge: 'الإعدادات',
        }
      : {
          code: 'CFG-01',
          title: 'PARAMÈTRES, UTILISATEURS & SYNCHRO',
          subtitle: 'Droits d’Accès, Multi-Agences & Maintenance Base',
          sectionBadge: 'Paramètres',
        }
  }

  return isAr
    ? {
        code: 'SALGES',
        title: 'فضاء العمليات — الإيداع المركزي دانون',
        subtitle: 'النظام الموحد لتدبير المبيعات والمخزون',
        sectionBadge: 'عمليات',
      }
    : {
        code: 'SALGES',
        title: 'ESPACE OPÉRATIONNEL — Dépositaire Danone',
        subtitle: 'Système Unifié de Gestion Commerciale & Logistique',
        sectionBadge: 'Opérations',
      }
}
