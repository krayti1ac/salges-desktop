'use client'

import React from 'react'
import { F16RendusAccessForm } from '@/components/admin/F16RendusAccessForm'
import { HistoriqueDesCommandesAccessForm } from '@/components/admin/HistoriqueDesCommandesAccessForm'
import { F15FeuilleDeChargementDialog } from '@/components/admin/F15FeuilleDeChargementDialog'
import { F18JournalDesVentesAccessForm } from '@/components/admin/F18JournalDesVentesAccessForm'
import { F18RecapDesVentesAccessForm } from '@/components/admin/F18RecapDesVentesAccessForm'
import { F49VentesParGammesAccessForm } from '@/components/admin/F49VentesParGammesAccessForm'
import { F181JournalDesRendusAccessForm } from '@/components/admin/F181JournalDesRendusAccessForm'
import { F182AnalyseRendusAccessForm } from '@/components/admin/F182AnalyseRendusAccessForm'
import { F20VenteParTourneeAccessForm } from '@/components/admin/F20VenteParTourneeAccessForm'
import { F201VentesTourneeParMoisAccessForm } from '@/components/admin/F201VentesTourneeParMoisAccessForm'
import { F202CATourneeMoisAccessForm } from '@/components/admin/F202CATourneeMoisAccessForm'
import { F05TourneesAccessForm } from '@/components/admin/F05TourneesAccessForm'
import { F203VentesGrossisteMargeAccessForm } from '@/components/admin/F203VentesGrossisteMargeAccessForm'
import { F33EtatControleEmballagesVidesAccessForm } from '@/components/admin/F33EtatControleEmballagesVidesAccessForm'
import { F19VenteParChauffeurAccessForm } from '@/components/admin/F19VenteParChauffeurAccessForm'
import { F19CommissionChauffeursAccessForm } from '@/components/admin/F19CommissionChauffeursAccessForm'
import { F32DComparatifDesVentesAccessForm } from '@/components/admin/F32DComparatifDesVentesAccessForm'
import { F50ComparatifDesVentesAccessForm } from '@/components/admin/F50ComparatifDesVentesAccessForm'
import { F51ComparatifDesVentesTrnAccessForm } from '@/components/admin/F51ComparatifDesVentesTrnAccessForm'
import { F70ComparatifObjAchatAgenceAccessForm } from '@/components/admin/F70ComparatifObjAchatAgenceAccessForm'
import { F70ObjectifAgenceAccessForm } from '@/components/admin/F70ObjectifAgenceAccessForm'
import { F70EditionObjectifAgenceDialog } from '@/components/admin/F70EditionObjectifAgenceDialog'
import { F80ObjectifTourneeAccessForm } from '@/components/admin/F80ObjectifTourneeAccessForm'
import { F80EditionObjectifTourneeDialog } from '@/components/admin/F80EditionObjectifTourneeDialog'
import { F80ValidationObjectifTourneeModal } from '@/components/admin/F80ValidationObjectifTourneeModal'
import { F80ComparatifObjVenteTourneeAccessForm } from '@/components/admin/F80ComparatifObjVenteTourneeAccessForm'
import { F81GenerationObjectifTourneeForm } from '@/components/admin/F81GenerationObjectifTourneeForm'
import { F16SyntheseVentesPeriodeDialog } from '@/components/admin/F16SyntheseVentesPeriodeDialog'
import type { useLoadingController } from '@/hooks/useLoadingController'

export interface LoadingAccessSubViewsProps {
  controller: ReturnType<typeof useLoadingController>
}

export const LoadingAccessSubViews = React.memo(function LoadingAccessSubViews({
  controller,
}: LoadingAccessSubViewsProps) {
  const {
    viewTab,
    bonsList,
    currentBonIndex,
    currentBon,
    fluxParam,
    handleSelectBonIndex,
    handleUpdateCurrentBon,
    handleCloseSubView,
    handlePrintR15,
    handleOpenCommandeFromHistory,
    handleOpenRendusFromHistory,
  } = controller

  const wrap = (node: React.ReactNode) => (
    <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">{node}</div>
  )

  switch (viewTab) {
    case 'dechargement_soir':
      return wrap(
        <F16RendusAccessForm
          bonsList={bonsList}
          currentBonIndex={currentBonIndex}
          onSelectBonIndex={handleSelectBonIndex}
          onUpdateBon={handleUpdateCurrentBon}
          onOpenF15Commandes={handleCloseSubView}
          onPrintFacture={() => handlePrintR15(200)}
        />
      )
    case 'historique':
      return wrap(
        <HistoriqueDesCommandesAccessForm
          initialDate={currentBon.dateCommande || '08/11/2026'}
          onClose={handleCloseSubView}
          onOpenCommande={handleOpenCommandeFromHistory}
          onOpenRendus={handleOpenRendusFromHistory}
        />
      )
    case 'feuille_chargement':
      return wrap(
        <F15FeuilleDeChargementDialog
          initialDate={currentBon.dateCommande || '08/11/2026'}
          bonsList={bonsList}
          onClose={handleCloseSubView}
        />
      )
    case 'journal_ventes':
      return wrap(<F18JournalDesVentesAccessForm onClose={handleCloseSubView} />)
    case 'recap_ventes':
      return wrap(<F18RecapDesVentesAccessForm onClose={handleCloseSubView} />)
    case 'ventes_gammes':
      return wrap(<F49VentesParGammesAccessForm onClose={handleCloseSubView} />)
    case 'journal_rendus':
      return wrap(<F181JournalDesRendusAccessForm onClose={handleCloseSubView} />)
    case 'analyse_rendus':
      return wrap(<F182AnalyseRendusAccessForm onClose={handleCloseSubView} />)
    case 'vente_tournee_f20':
      return wrap(<F20VenteParTourneeAccessForm onClose={handleCloseSubView} />)
    case 'ventes_tournee_mois':
      return wrap(<F201VentesTourneeParMoisAccessForm onClose={handleCloseSubView} />)
    case 'variation_ca_tournee':
      return wrap(<F202CATourneeMoisAccessForm onClose={handleCloseSubView} />)
    case 'f05_tournees':
      return wrap(<F05TourneesAccessForm onClose={handleCloseSubView} />)
    case 'ventes_grossiste_f203':
      return wrap(<F203VentesGrossisteMargeAccessForm onClose={handleCloseSubView} />)
    case 'controle_emballages_f33':
      return wrap(<F33EtatControleEmballagesVidesAccessForm onClose={handleCloseSubView} />)
    case 'vente_chauffeur_f19':
      return wrap(<F19VenteParChauffeurAccessForm onClose={handleCloseSubView} />)
    case 'commission_chauffeurs_f19':
      return wrap(<F19CommissionChauffeursAccessForm onClose={handleCloseSubView} />)
    case 'comparatif_ventes_f32d':
      return wrap(<F32DComparatifDesVentesAccessForm onClose={handleCloseSubView} />)
    case 'comparatif_ventes_f50':
      return wrap(<F50ComparatifDesVentesAccessForm onClose={handleCloseSubView} />)
    case 'comparatif_ventes_f51':
      return wrap(<F51ComparatifDesVentesTrnAccessForm onClose={handleCloseSubView} />)
    case 'comparatif_obj_achat_f70':
      return wrap(
        <F70ComparatifObjAchatAgenceAccessForm
          initialFluxMode={fluxParam === 'vente' ? 'vente' : 'achat'}
          onClose={handleCloseSubView}
        />
      )
    case 'objectif_agence_f70':
      return wrap(<F70ObjectifAgenceAccessForm onClose={handleCloseSubView} />)
    case 'edition_objectif_f70':
      return <F70EditionObjectifAgenceDialog onClose={handleCloseSubView} />
    case 'f80_objectif_tournee':
      return wrap(<F80ObjectifTourneeAccessForm onClose={handleCloseSubView} />)
    case 'edition_objectif_tournee_e80':
      return <F80EditionObjectifTourneeDialog onClose={handleCloseSubView} />
    case 'validation_objectif_tournee_f80':
      return <F80ValidationObjectifTourneeModal onClose={handleCloseSubView} />
    case 'comparatif_obj_vente_tournee_f80':
      return wrap(<F80ComparatifObjVenteTourneeAccessForm onClose={handleCloseSubView} />)
    case 'f81_generation_obj_tournee':
      return wrap(<F81GenerationObjectifTourneeForm onClose={handleCloseSubView} />)
    case 'cloture_vendeur_comptoir':
      return wrap(
        <F16RendusAccessForm
          bonsList={bonsList}
          currentBonIndex={currentBonIndex}
          onSelectBonIndex={handleSelectBonIndex}
          onUpdateBon={handleUpdateCurrentBon}
          onOpenF15Commandes={handleCloseSubView}
          initialDisplayMode="comptoir_express"
        />
      )
    case 'synthese_ventes_periode':
      return wrap(<F16SyntheseVentesPeriodeDialog onClose={handleCloseSubView} />)
    default:
      return null
  }
})
