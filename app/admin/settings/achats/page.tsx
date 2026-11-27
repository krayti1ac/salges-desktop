'use client'

import React from 'react'
import { ShoppingCart } from 'lucide-react'
import ParamSectionEditor from '@/components/admin/ParamSectionEditor'

export default function ParametresAchatsPage() {
  return (
    <ParamSectionEditor
      category="achats"
      title="Paramètres Achats & Fournisseurs"
      titleAr="إعدادات المشتريات والموردين"
      subtitle="Suggestion automatique du dernier prix d'achat usine, répercussion sur les prix de vente et traitement des retours fournisseurs."
      icon={ShoppingCart}
      badgeColor="amber"
    />
  )
}

