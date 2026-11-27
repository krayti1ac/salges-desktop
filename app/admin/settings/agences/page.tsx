'use client'

import React from 'react'
import { Building2 } from 'lucide-react'
import ParamSectionEditor from '@/components/admin/ParamSectionEditor'

export default function ParametresAgencesPage() {
  return (
    <ParamSectionEditor
      category="agences"
      title="Paramètres Agences, Crédit & Sécurité"
      titleAr="إعدادات الوكالات والائتمان والأمان"
      subtitle="Cloisonnement multi-agences des articles et clients, restriction de périmètre géographique GPS et plafonds de crédit régionaux."
      icon={Building2}
      badgeColor="purple"
    />
  )
}

