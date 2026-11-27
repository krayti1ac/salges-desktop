'use client'

import React from 'react'
import { Warehouse } from 'lucide-react'
import ParamSectionEditor from '@/components/admin/ParamSectionEditor'

export default function ParametresStockPage() {
  return (
    <ParamSectionEditor
      category="stock"
      title="Paramètres Stock, PMP & Transferts"
      titleAr="إعدادات المخزون والتكلفة PMP والتحويلات"
      subtitle="Méthodes de calcul du Coût Moyen Pondéré (PMP), valorisation financière des transferts inter-dépôts et règles de réservation des stocks."
      icon={Warehouse}
      badgeColor="emerald"
    />
  )
}

