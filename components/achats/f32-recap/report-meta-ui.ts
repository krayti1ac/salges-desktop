import type React from 'react'
import {
  FileBarChart2,
  Calendar,
  Layers,
  AlertTriangle,
  TrendingDown,
  CircleDollarSign,
  Boxes,
  Scale,
  BookOpen,
  Receipt,
} from 'lucide-react'
import {
  REPORT_META_BASE,
  type F32ReportMetaBase,
  type RecapReportType,
} from '@/lib/achats/f32-recap-utils'

export interface ReportMetaItem extends F32ReportMetaBase {
  icon: React.ComponentType<{ className?: string }>
}

const REPORT_ICONS: Record<RecapReportType, React.ComponentType<{ className?: string }>> = {
  article: FileBarChart2,
  famille: Layers,
  gamme: Layers,
  etat_receptions: Receipt,
  journal_achats: BookOpen,
  achat_prix_vente: CircleDollarSign,
  reception_mois: Calendar,
  comparatif: Scale,
  jetes_agence_usine: AlertTriangle,
  mvt_emballages: Boxes,
  manquants: TrendingDown,
}

export const REPORT_META: Record<RecapReportType, ReportMetaItem> = (
  Object.keys(REPORT_META_BASE) as RecapReportType[]
).reduce(
  (acc, key) => {
    acc[key] = { ...REPORT_META_BASE[key], icon: REPORT_ICONS[key] }
    return acc
  },
  {} as Record<RecapReportType, ReportMetaItem>
)
