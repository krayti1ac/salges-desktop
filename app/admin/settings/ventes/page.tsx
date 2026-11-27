'use client'

import React from 'react'
import { ShoppingBag } from 'lucide-react'
import ParamSectionEditor from '@/components/admin/ParamSectionEditor'

export default function ParametresVentesPage() {
  return (
    <ParamSectionEditor
      category="ventes"
      title="Paramètres Ventes, Tarifs & POS"
      titleAr="إعدادات المبيعات والتسعير ونقاط البيع"
      subtitle="Règles d'encadrement des prix de vente, plafonnement du crédit client, gestion des reliquats de livraison et options du terminal de caisse."
      icon={ShoppingBag}
      badgeColor="indigo"
    />
  )
}

