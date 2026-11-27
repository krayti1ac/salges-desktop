'use client'

import React from 'react'
import { Printer } from 'lucide-react'
import ParamSectionEditor from '@/components/admin/ParamSectionEditor'

export default function ParametresImpressionPage() {
  return (
    <ParamSectionEditor
      category="impression"
      title="Paramètres Impression & Modèles Documents"
      titleAr="إعدادات الطباعة ونماذج الوثائق"
      subtitle="Choix des modèles pour Bons de Livraison, tickets thermiques, papiers en-tête officiels, impression en Arabe et feuilles d'agence compactes."
      icon={Printer}
      badgeColor="blue"
    />
  )
}

