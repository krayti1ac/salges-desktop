'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'

const menuSections = [
  {
    label: 'Gestion',
    children: [
      { label: 'Utilisateurs & Rôles Unifiés', href: '/admin/users/edit' },
      { label: 'Permissions & Droits d’Accès', href: '/admin/permissions' },
      { label: 'Agences & Secteurs', href: '/admin/sectors' },
    ],
  },
  {
    label: 'Achats',
    children: [
      { label: 'Bons de Réception Fournisseurs', href: '/admin/achats' },
      { label: 'Articles : Fournisseurs, Prix Achat & Coûts', href: '/admin/products/achats-stock' },
      { label: 'Facturation & Rapprochement Achats', href: '/admin/achats/facturation' },
      { label: 'Avoirs & Retours Fournisseurs', href: '/admin/achats/avoirs' },
      { label: 'Bons de Commande Fournisseurs', href: '/admin/achats/commandes' },
      { label: 'Récapitulatif des Réceptions', href: '/admin/achats/recap' },
      { label: 'État des Ristournes par Famille', href: '/admin/achats?tab=ristournes' },
      { label: 'Comparatif Objectifs / Achats Agence', href: '/admin/achats?tab=f70' },
      { label: 'Saisie des Objectifs Agence', href: '/admin/loading?tab=f70_obj' },
      { label: 'Édition Objectifs Agence', href: '/admin/loading?tab=e70' },
      { label: 'État des Manquants Vendeurs', href: '/admin/achats/manquants' },
      { label: 'Statistiques des Achats', href: '/admin/statistiques/achats' },
      { label: 'Statistiques Achats par Famille', href: '/admin/statistiques/achats' },
    ],
  },
  {
    label: 'Ventes',
    children: [
      { label: 'Bons de Livraison Dépôt (Comptoir)', href: '/admin/sales?channel=depot' },
      { label: 'Bons de Livraison Vendeurs (Agence)', href: '/admin/sales?channel=vendeur' },
      { label: 'Terminal Mobile POS (Vendeurs)', href: '/sales/new' },
      { label: 'Facturation Clients (Dépôt)', href: '/admin/ventes/facturation?channel=depot' },
      { label: 'Avoirs & Retours Clients', href: '/admin/ventes/avoirs' },
      { label: 'Devis & Proforma Clients', href: '/admin/ventes/devis' },
      { label: 'Suivi Visites & GPS Vendeurs', href: '/admin/ventes/visites' },
      { label: 'Statistiques des Ventes', href: '/admin/statistiques/ventes' },
      { label: 'Comparatif Global des Ventes', href: '/admin/loading?tab=f50' },
      { label: 'Comparatif par Agence & Catégorie', href: '/admin/loading?tab=f51' },
      { label: 'Comparatif Objectifs / Ventes Agence', href: '/admin/loading?tab=f70&flux=vente' },
      { label: 'Rapports Journaliers des Ventes', href: '/admin/reports' },
    ],
  },
  {
    label: 'Commandes',
    children: [
      { label: 'Bons de Chargement Vendeurs', href: '/admin/loading?tab=f15' },
      { label: 'Rendus & Facturation (Déchargement)', href: '/admin/loading?tab=f16_rendus' },
      { label: 'Historique des Commandes (Par Date)', href: '/admin/loading?tab=historique' },
      { label: 'Feuille de Chargement (Matrice & Global)', href: '/admin/loading?tab=feuille_chargement' },
      { label: 'Journal des Ventes par Article', href: '/admin/loading?tab=journal_ventes' },
      { label: 'Récapitulatif des Ventes (HT / TVA / TTC)', href: '/admin/loading?tab=recap_ventes' },
      { label: 'Ventes par Famille (Prix Achat)', href: '/admin/loading?tab=ventes_gammes' },
      { label: 'Journal des Rendus par Article', href: '/admin/loading?tab=journal_rendus' },
      { label: 'Analyse des Rendus Agences', href: '/admin/loading?tab=analyse_rendus' },
      { label: 'Ventes Agence par Période', href: '/admin/loading?tab=vente_tournee_f20' },
      { label: 'Ventes Agence par Mois', href: '/admin/loading?tab=ventes_tournee_mois' },
      { label: 'Variation CA Agence (Mois)', href: '/admin/loading?tab=variation_ca_tournee' },
      { label: 'Répertoire des Agences', href: '/admin/loading?tab=f05_tournees' },
      { label: 'Ventes Grossistes & Marges', href: '/admin/loading?tab=ventes_grossiste' },
      { label: 'Contrôle Emballages Vides', href: '/admin/loading?tab=controle_emballages' },
      { label: 'Ventes par Vendeur', href: '/admin/loading?tab=vente_chauffeur' },
      { label: 'Commissions Vendeurs', href: '/admin/loading?tab=commission_chauffeurs' },
      { label: 'Comparatif des Ventes par Période', href: '/admin/loading?tab=comparatif_ventes' },
      { label: 'Comparatif Global des Ventes', href: '/admin/loading?tab=f50' },
      { label: 'Comparatif par Agence & Catégorie', href: '/admin/loading?tab=f51' },
      { label: 'Transferts Inter-Dépôts / Camions', href: '/admin/transfers?mode=reference' },
      { label: 'Préparations Chargement (Préventes)', href: '/admin/transfers?mode=preparations' },
      { label: 'Suivi Livraisons Vendeurs & BL', href: '/admin/sales?channel=chauffeur' },
      { label: 'Commandes Vendeurs (Prise de Commandes)', href: '/admin/orders' },
      { label: 'Gestion des Échanges & Périmés (Changes)', href: '/admin/exchanges?view=saisie' },
      { label: 'Portail Avariés & Retour Usine Danone', href: '/admin/transfers?mode=damaged_hub' },
    ],
  },
  {
    label: 'Stock',
    children: [
      { label: 'État du Stock Global', href: '/admin/situations?view=etat_stock' },
      { label: 'Articles : Stock Min, PMP & Coûts', href: '/admin/products/achats-stock' },
      { label: 'Fiche de Stock', href: '/admin/situations?view=fiche_stock' },
      { label: 'Valorisation du Stock', href: '/admin/situations?view=valeur_stock' },
      { label: 'Saisie Inventaire', href: '/admin/inventory' },
      { label: 'Transferts Inter-Dépôts', href: '/admin/transfers?mode=reference' },
      { label: 'Conversion (Colis / Unités)', href: '/admin/inventory/conversion?mode=reference' },
    ],
  },
  {
    label: 'Articles',
    children: [
      { label: 'Articles — Commerce & Tarifs Vente', href: '/admin/products' },
      { label: 'Articles — Achats, Coûts & Stock', href: '/admin/products/achats-stock' },
      { label: 'Impression Codes-barres (EAN13)', href: '/admin/barcodes' },
      { label: 'Importation Articles (Excel / CSV)', href: '/admin/import' },
      { label: 'Fiche de Stock par Article', href: '/admin/situations?view=fiche_stock' },
      { label: 'Statistiques des Ventes Articles', href: '/admin/statistiques/ventes' },
      { label: 'Statistiques des Achats Articles', href: '/admin/statistiques/achats' },
      { label: 'Marges & Rentabilité par Article', href: '/admin/statistiques?view=resultat' },
      { label: 'Grille Tarifaire par Article', href: '/admin/tarifs?view=article_ref' },
    ],
  },
  {
    label: 'Clients',
    children: [
      { label: 'Liste & Répertoire Clients', href: '/admin/clients' },
      { label: 'Règlements & Encaissements', href: '/admin/comptabilite/clients?mode=reglement' },
      { label: 'Chèques & Effets Clients', href: '/admin/cheques' },
      { label: 'Relevé Détaillé & Soldes', href: '/admin/situations?view=tiere' },
      { label: 'Chiffre d’Affaires Clients', href: '/admin/situations?view=ca_clients' },
      { label: 'Scoring & Analyses Risques', href: '/admin/clients/analyses' },
      { label: 'Tarifs Clients & Promotions', href: '/admin/tarifs?view=client_ref' },
    ],
  },
  {
    label: 'Fournisseurs',
    children: [
      { label: 'Liste & Répertoire Fournisseurs', href: '/admin/fournisseurs' },
      { label: 'Règlements Fournisseurs', href: '/admin/comptabilite/fournisseurs?mode=reglement' },
      { label: 'Remises & Ristournes Usine', href: '/admin/comptabilite/fournisseurs?mode=remise' },
      { label: 'Relevé de Compte Fournisseur', href: '/admin/situations?view=tiere' },
      { label: 'Soldes & Situation Globale', href: '/admin/situations?view=globale' },
      { label: 'Commandes Fournisseurs (Usine)', href: '/admin/achats?channel=commandes' },
      { label: 'Avoirs & Retours Fournisseurs', href: '/admin/achats?channel=avoirs' },
    ],
  },
  {
    label: 'Vendeurs',
    children: [
      { label: 'Répertoire & Profils Vendeurs', href: '/admin/sellers' },
      { label: 'Clôture Vendeur (Saisie 60s)', href: '/admin/comptabilite/cloture' },
      { label: 'Validation des Écarts Caisse & Stock', href: '/admin/comptabilite/cloture?tab=ecarts' },
      { label: 'Objectifs Vendeurs', href: '/admin/objectives' },
      { label: 'Calcul des Commissions', href: '/admin/commissions?mode=reference' },
      { label: 'Suivi Visites & GPS Live', href: '/admin/ventes/visites' },
      { label: 'Affectation Vendeurs / Secteurs', href: '/admin/affectation?view=sectors' },
      { label: 'Gestion des Agences', href: '/admin/loading?tab=f05_tournees' },
      { label: 'Affectation Clients / Vendeurs', href: '/admin/affectation?view=clients' },
      { label: 'Détail Ventes par Vendeur', href: '/admin/statistiques?view=pos_vente' },
    ],
  },
  {
    label: 'Comptabilité',
    children: [
      { label: 'Clients & Soldes', href: '/admin/clients' },
      { label: 'Analyses & Scoring Clients', href: '/admin/clients/analyses' },
      { label: 'Chèques & Effets', href: '/admin/cheques' },
      { label: 'Trésorerie', href: '/admin/finance' },
      { label: 'Marges & Résultats Financiers', href: '/admin/statistiques?view=resultat' },
      { label: 'Rapports & Mouvements', href: '/admin/reports' },
    ],
  },
  {
    label: 'Outils',
    children: [
      { label: 'Import Produits', href: '/admin/import' },
      { label: 'Import Clients', href: '/admin/import-clients' },
      { label: 'Importation & Reprise de Données', href: '/admin/tools/data-import' },
      { label: 'Paramètres Agence', href: '/admin/settings/agency' },
      { label: 'Sauvegarde', href: '/admin/settings/sauvegarde' },
    ],
  },
]

export default function AdminMenuBar() {
  const pathname = usePathname()

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  return (
    <div className="border-b border-border bg-slate-100 px-4">
      <nav className="flex items-center gap-0.5 py-1">
        {menuSections.map((section) => (
          <div key={section.label} className="relative group">
            <button
              type="button"
              className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-colors"
            >
              {section.label}
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
            <div className="absolute left-0 top-full z-50 hidden group-hover:block min-w-[200px] border border-border bg-white shadow-md py-1">
              {section.children.map((child, idx) => {
                const active = isActive(child.href)
                return (
                  <Link
                    key={idx}
                    href={child.href}
                    prefetch={true}
                    className={cn(
                      'block px-3 py-1.5 text-sm transition-colors',
                      active
                        ? 'bg-slate-100 text-slate-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    {child.label}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  )
}
