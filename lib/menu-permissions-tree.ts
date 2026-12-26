/**
 * Master 3-Level Menu Permissions Tree for SALGES
 * 100% synchronisé avec le menu de navigation latéral de SALGES ERP (SalgesDesktopShell.tsx)
 *
 * Niveau 1 : Rubriques Principales (Gestion, Achats, Ventes, Comptabilité, Situations, Outils)
 * Niveau 2 : Modules de chaque rubrique
 * Niveau 3 : Sous-écrans et actions détaillées
 */

import type { SmartRoleId } from '@/lib/smart-alerts'

export type CrudPermAction = 'view' | 'edit' | 'delete'

export interface ScreenCrudPermissions {
  canView: boolean
  canEdit: boolean
  canDelete: boolean
  matchedNodeIds: string[]
}

export interface MenuItemNode {
  id: string
  label: string
  allowed: boolean
  canEdit?: boolean
  canDelete?: boolean
  children?: MenuItemNode[]
}

export const SALGES_MENU_PERMISSIONS_TREE: MenuItemNode[] = [
  {
    id: 'gestion',
    label: 'Gestion',
    allowed: true,
    children: [
      {
        id: 'g-cockpit',
        label: 'Cockpit Intelligent (Par Rôle)',
        allowed: true,
        children: [
          { id: 'g-cockpit-kpi', label: 'Tableaux de bord & KPIs en temps réel', allowed: true },
          { id: 'g-cockpit-quick', label: 'Raccourcis & Actions Rapides Rôles', allowed: true },
        ],
      },
      {
        id: 'g-agencies',
        label: 'Agences, Dépôts & En-têtes',
        allowed: true,
        children: [
          { id: 'g-agences-list', label: 'Gestion des Agences (Dépôts / Camions)', allowed: true },
          { id: 'g-agencies-info', label: 'Coordonnées & En-têtes d’Impression', allowed: true },
          { id: 'g-agencies-logo', label: 'Logos, Arrière-plans & Cachets', allowed: true },
        ],
      },
      {
        id: 'g-change-agency',
        label: 'Changement d’Agence Actif',
        allowed: true,
        children: [
          { id: 'g-change-switch', label: 'Basculement Instantané entre Agences', allowed: true },
        ],
      },
      {
        id: 'g-users',
        label: 'Utilisateurs & Droits d’Accès',
        allowed: true,
        children: [
          { id: 'gu-roles', label: 'Définition des Rôles & Permissions Écrans (Accès / Modif / Supp)', allowed: true },
          { id: 'gu-mod', label: 'Fiche & Permissions Utilisateur (Mobile + Bureau)', allowed: true },
          { id: 'gu-add', label: 'Création de Nouveaux Utilisateurs', allowed: true },
          { id: 'gu-auth', label: 'Matrice des Autorisations Menus', allowed: true },
          { id: 'gu-affect', label: 'Affectations (Clients / Vendeurs / Secteurs)', allowed: true },
        ],
      },
      {
        id: 'g-perf',
        label: 'Objectifs & Commissions Vendeurs',
        allowed: true,
        children: [
          { id: 'gu-obj', label: 'Objectifs Mensuels & Run-Rate', allowed: true },
          { id: 'gu-comm', label: 'Grilles Commissions & Détecteur Erreur', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'achats',
    label: 'Achats',
    allowed: true,
    children: [
      {
        id: 'a-bl',
        label: 'Bons de Réception Fournisseurs',
        allowed: true,
        children: [
          { id: 'abl-mod', label: 'Édition & Modification des Réceptions', allowed: true },
          { id: 'abl-cons', label: 'Consultation & Historique des Réceptions', allowed: true },
          { id: 'abl-rec-imp', label: 'Importation PDF & Réception Multiple', allowed: true },
          { id: 'abl-mod-imp', label: 'Modification des Réceptions Importées', allowed: true },
        ],
      },
      {
        id: 'a-avoirs',
        label: 'Avoirs & Retours Fournisseurs',
        allowed: true,
        children: [
          { id: 'aav-mod', label: 'Saisie & Modification des Avoirs Achats', allowed: true },
          { id: 'aav-cons', label: 'Consultation & Historique des Avoirs Achats', allowed: true },
        ],
      },
      {
        id: 'a-fact',
        label: 'Facturation & Rapprochement Achats',
        allowed: true,
        children: [
          { id: 'afact-rapprochement', label: 'Rapprochement PDF, Factures & Chèques', allowed: true },
          { id: 'afact-gen', label: 'Génération & Regroupement BL en Facture', allowed: true },
          { id: 'afact-mod', label: 'Modification des Factures Achats', allowed: true },
          { id: 'afact-cons', label: 'Consultation des Factures Achats', allowed: true },
        ],
      },
      {
        id: 'a-cmd',
        label: 'Bons de Commande Fournisseurs',
        allowed: true,
        children: [
          { id: 'acmd-saisie', label: 'Saisie Nouvelle Commande Fournisseur', allowed: true },
          { id: 'acmd-mod', label: 'Modification des Commandes Fournisseurs', allowed: true },
          { id: 'acmd-cons', label: 'Consultation des Commandes Fournisseurs', allowed: true },
        ],
      },
      {
        id: 'a-etats',
        label: 'États, Ristournes & Statistiques Achats',
        allowed: true,
        children: [
          { id: 'a-recap-hub', label: 'Récapitulatif & Manquants Vendeurs', allowed: true },
          { id: 'a-ristournes-f32', label: 'Suivi des Ristournes par Famille', allowed: true },
          { id: 'a-comparatif-obj-f70', label: 'Comparatif Objectifs / Achats Agence', allowed: true },
          { id: 'a-stats-hub', label: 'Statistiques & Analyses des Achats', allowed: true },
          { id: 'a-param-achats', label: 'Paramétrage & Imports Usine', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'ventes',
    label: 'Ventes',
    allowed: true,
    children: [
      {
        id: 'v-bl',
        label: 'Bons de Livraison (Ventes)',
        allowed: true,
        children: [
          { id: 'vbl-desig', label: 'Saisie BL par Désignation', allowed: true },
          { id: 'vbl-ref', label: 'Saisie BL par Référence', allowed: true },
          { id: 'vbl-mod', label: 'Modification des BL Ventes', allowed: true },
          { id: 'vbl-cons', label: 'Consultation & Historique BL Ventes', allowed: true },
          { id: 'vbl-fourn', label: 'Vente Fournisseur Directe', allowed: true },
        ],
      },
      {
        id: 'v-avoirs',
        label: 'Avoirs & Retours Clients',
        allowed: true,
        children: [
          { id: 'vav-desig', label: 'Saisie Avoir Client par Désignation', allowed: true },
          { id: 'vav-ref', label: 'Saisie Avoir Client par Référence', allowed: true },
          { id: 'vav-mod', label: 'Modification & Annulation Avoirs Clients', allowed: true },
          { id: 'vav-cons', label: 'Consultation des Avoirs Clients', allowed: true },
        ],
      },
      {
        id: 'v-fact',
        label: 'Facturation Clients',
        allowed: true,
        children: [
          { id: 'vfact-gen', label: 'Génération de Factures Clients', allowed: true },
          { id: 'vfact-mod', label: 'Modification des Factures Clients', allowed: true },
          { id: 'vfact-cons', label: 'Consultation des Factures Clients', allowed: true },
        ],
      },
      {
        id: 'v-devis',
        label: 'Devis & Factures Proforma',
        allowed: true,
        children: [
          { id: 'vdev-std', label: 'Devis Standard (Articles Catalogue)', allowed: true },
          { id: 'vdev-libre', label: 'Devis Libre (Saisie Personnalisée)', allowed: true },
        ],
      },
      {
        id: 'v-cmd',
        label: 'Bons de Commande Clients',
        allowed: true,
        children: [
          { id: 'vcmd-saisie', label: 'Saisie Commande Client', allowed: true },
          { id: 'vcmd-mod', label: 'Modification des Commandes Clients', allowed: true },
          { id: 'vcmd-cons', label: 'Consultation des Commandes Clients', allowed: true },
        ],
      },
      {
        id: 'v-visites',
        label: 'Suivi GPS Live & Visites',
        allowed: true,
        children: [
          { id: 'vvis-live', label: 'Carte GPS Live & Positions Camions', allowed: true },
          { id: 'vvis-motifs', label: 'Journal Visites & Motifs Non-Vente Arabe', allowed: true },
        ],
      },
      {
        id: 'v-pos',
        label: 'SALGES Mobile POS (Agence Vendeur)',
        allowed: true,
        children: [
          { id: 'vpos-vente', label: 'Terminal Vente Directe & Facturation POS', allowed: true },
          { id: 'vpos-sync', label: 'Synchronisation Cloud & Clôture Vendeur', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'pos',
    label: 'POS (Système Mobile & Terrain)',
    allowed: true,
    children: [
      {
        id: 'pos-terminal-ventes-hub',
        label: 'Terminal & Ventes POS',
        allowed: true,
        children: [
          { id: 'pos-terminal', label: 'Terminal Mobile POS (Vente Directe)', allowed: true },
          { id: 'pos-bl-vendeurs', label: 'Bons de Livraison Vendeurs (Flux POS)', allowed: true },
          { id: 'pos-journal-vendeurs', label: 'Journal des Ventes POS (Consultations)', allowed: true },
          { id: 'pos-preventes', label: 'Bons de Commande & Préventes POS', allowed: true },
          { id: 'pos-avoirs', label: 'Avoirs & Retours Clients POS', allowed: true },
        ],
      },
      {
        id: 'pos-chargement-stock-hub',
        label: 'Chargement, Stock & Casiers POS',
        allowed: true,
        children: [
          { id: 'pos-demandes-chg', label: 'Demandes de Chargement POS (J+1)', allowed: true },
          { id: 'pos-prep-magasinier', label: 'Validation & Préparation Chargement POS', allowed: true },
          { id: 'pos-prep-preventes', label: 'Préparations Chargement (Préventes)', allowed: true },
          { id: 'pos-quai-soir', label: 'Rapprochement Quai Soir (Invendus POS)', allowed: true },
          { id: 'pos-casiers-mvt', label: 'Mouvements Casiers Terrain (Sync POS)', allowed: true },
          { id: 'pos-changes', label: 'Échanges & Périmés Synchronisés (POS)', allowed: true },
        ],
      },
      {
        id: 'pos-cloture-caisse-hub',
        label: 'Clôture, Caisse & Règlements POS',
        allowed: true,
        children: [
          { id: 'pos-cloture-60s', label: 'Guichet Clôture Vendeur POS (60s & QR)', allowed: true },
          { id: 'pos-cloture-ecarts', label: 'Validation des Écarts Caisse & Stock POS', allowed: true },
          { id: 'pos-cloture-comptoir', label: 'Clôture & Décharge Vendeur (Comptoir)', allowed: true },
          { id: 'pos-quittances-clients', label: 'Encaissements & Quittances Clients POS', allowed: true },
          { id: 'pos-sync-health', label: 'Santé Synchronisation & Flotte POS', allowed: true },
          { id: 'pos-audit-log', label: 'Journal d’Audit Terrain POS', allowed: true },
        ],
      },
      {
        id: 'pos-fleet-dashboard',
        label: 'Tableau de Flotte & GPS Live (Desktop)',
        allowed: true,
      },
      {
        id: 'pos-terrain-gps-hub',
        label: 'Tournées, GPS, Visites & Frigos POS',
        allowed: true,
        children: [
          { id: 'pos-visites-gps', label: 'Suivi des Visites & Carte GPS Live', allowed: true },
          { id: 'pos-motifs-nonvente', label: 'Motifs de Non-Vente Terrain POS', allowed: true },
          { id: 'pos-map-parcours', label: 'Suivi Parcours Journée (Carte POS)', allowed: true },
          { id: 'pos-jours-secteurs', label: 'Secteurs & Jours d’Affichage Mobile POS', allowed: true },
          { id: 'pos-affect-clients', label: 'Affectation Clients / Vendeurs POS', allowed: true },
          { id: 'pos-remarques-visites', label: 'Remarques & Justifications Visites POS', allowed: true },
          { id: 'pos-frigos-sav', label: 'Contrôle & Pannes Frigos Terrain (POS)', allowed: true },
        ],
      },
      {
        id: 'pos-catalogue-stats-hub',
        label: 'Catalogue, Tarifs & Statistiques POS',
        allowed: true,
        children: [
          { id: 'pos-articles-tarifs', label: 'Articles — Arabe, Photos & Tarifs POS', allowed: true },
          { id: 'pos-points-fidelite', label: 'Barème de Points & Fidélité [POS]', allowed: true },
          { id: 'pos-familles-mobile', label: 'Tarifs par Famille [Mobile POS]', allowed: true },
          { id: 'pos-stats-globales', label: 'Performance & Statistiques Globales POS', allowed: true },
          { id: 'pos-stats-vendeurs', label: 'Détail des Ventes par Vendeur POS', allowed: true },
        ],
      },
      {
        id: 'pos-admin-params-hub',
        label: 'Permissions, Utilisateurs & Paramètres POS',
        allowed: true,
        children: [
          { id: 'pos-mobile-perms', label: 'Autorisations Application Mobile POS', allowed: true },
          { id: 'pos-users-quotas', label: 'Utilisateurs, Rôles & Quotas POS', allowed: true },
          { id: 'pos-param-ventes', label: 'Paramètres Ventes, Caisse & Options POS', allowed: true },
          { id: 'pos-param-retours', label: 'Politique & Contrôle des Retours (Sync POS)', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'objectifs',
    label: 'Objectifs',
    allowed: true,
    children: [
      {
        id: 'obj-mensuels',
        label: 'Objectifs Mensuels & Vendeurs',
        allowed: true,
        children: [
          { id: 'obj-suivi-mensuel', label: 'Objectifs Mensuels & Run-Rate [Vendeurs]', allowed: true },
          { id: 'obj-valeur-tarifs', label: 'Objectifs de Vente (En Valeur MAD)', allowed: true },
          { id: 'obj-article-tarifs', label: 'Objectifs par Article / Volume', allowed: true },
        ],
      },
      {
        id: 'obj-agence-f70',
        label: 'Objectifs Agence & Comparatifs',
        allowed: true,
        children: [
          { id: 'obj-comparatif-f70-achat', label: 'Comparatif Objectifs / Achats Agence', allowed: true },
          { id: 'obj-comparatif-f70-vente', label: 'Comparatif Objectifs / Ventes Agence', allowed: true },
          { id: 'obj-saisie-f70', label: 'Saisie des Objectifs Agence', allowed: true },
          { id: 'obj-achats-f70-tab', label: 'Suivi Objectifs Achats', allowed: true },
          { id: 'obj-generation-f81', label: 'Génération Objectifs Agences', allowed: true },
          { id: 'obj-maj-f80', label: 'Mise à jour Objectifs Agences', allowed: true },
          { id: 'obj-edition-f80-e80', label: 'Édition Objectif par Agence', allowed: true },
          { id: 'obj-validation-f80', label: 'Validation Objectifs Agences', allowed: true },
          { id: 'obj-comparatif-tournee-f80', label: 'Comparatif Objectifs / Ventes par Agence', allowed: true },
        ],
      },
      {
        id: 'obj-commissions',
        label: 'Commissions & Performance',
        allowed: true,
        children: [
          { id: 'obj-commissions-bareme', label: 'Grilles & Barèmes de Commissions', allowed: true },
          { id: 'obj-commissions-calc', label: 'Calcul des Commissions Vendeurs', allowed: true },
        ],
      },
      {
        id: 'obj-analyses',
        label: 'Analyses & Comparatifs Périodiques',
        allowed: true,
        children: [
          { id: 'obj-comp-ventes-f50', label: 'Comparatif Global des Ventes', allowed: true },
          { id: 'obj-comp-tournee-f51', label: 'Comparatif par Agence', allowed: true },
          { id: 'obj-variation-ca-f202', label: 'Variation CA Agence', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'emballages-rendus',
    label: 'Emballages & Rendus',
    allowed: true,
    children: [
      {
        id: 'emb-controle',
        label: 'Contrôle & Stock Emballages',
        allowed: true,
        children: [
          { id: 'emb-saisie-najah', label: 'Saisie Retour Emballages Camions', allowed: true },
          { id: 'emb-controle-f33', label: 'Contrôle des Emballages Vides', allowed: true },
          { id: 'emb-stock-r45e', label: 'Suivi Stock Emballages (6 Catégories)', allowed: true },
          { id: 'emb-referentiel-t02', label: 'Répertoire des Emballages', allowed: true },
        ],
      },
      {
        id: 'rd-commercial',
        label: 'Rendus Commerciaux (RC)',
        allowed: true,
        children: [
          { id: 'rd-commercial-f16', label: 'Rendus Commerciaux & Facturation', allowed: true },
          { id: 'rd-journal-rc-f181', label: 'Journal des Rendus Commerciaux', allowed: true },
          { id: 'rd-famille-f32', label: 'Contrôle Rendus par Famille', allowed: true },
        ],
      },
      {
        id: 'rd-technique',
        label: 'Rendus Techniques & Jetés (RT)',
        allowed: true,
        children: [
          { id: 'rd-technique-f16', label: 'Rendus Techniques Déchargement', allowed: true },
          { id: 'rd-journal-rt-f181', label: 'Journal Rendus Techniques & Avariés', allowed: true },
          { id: 'rd-analyse-tournees-f182', label: 'Analyse Rendus par Agence', allowed: true },
          { id: 'rd-jetes-agence-usine-r48', label: 'Comparatif Jetés Agence vs Usine', allowed: true },
        ],
      },
    ],
  },


  {
    id: 'comptabilite',
    label: 'Comptabilité',
    allowed: true,
    children: [
      {
        id: 'c-cloture-vendeur',
        label: 'Guichet Clôture Vendeur (60s)',
        allowed: true,
        children: [
          { id: 'cclot-saisie', label: 'Guichet Express Clôture Journalière (60s)', allowed: true },
          { id: 'cclot-comptoir-2030', label: 'Clôture & Décharge Vendeur (Comptoir)', allowed: true },
          { id: 'cclot-synthese-manques', label: 'Synthèse Manques & Frais Vendeurs [Période]', allowed: true },
          { id: 'cclot-ecarts', label: 'Validation des Écarts & Synthèse Caisse', allowed: true },
        ],
      },
      {
        id: 'c-clients',
        label: 'Règlements Clients',
        allowed: true,
        children: [
          { id: 'cc-reg', label: 'Saisie Règlement Client', allowed: true },
          { id: 'cc-remise', label: 'Remise / Rabais / Ristourne', allowed: true },
          { id: 'cc-retour', label: 'Retour Espèce', allowed: true },
        ],
      },
      {
        id: 'c-fournisseurs',
        label: 'Règlements Fournisseurs',
        allowed: true,
        children: [
          { id: 'cf-reg', label: 'Saisie Règlement Fournisseur', allowed: true },
          { id: 'cf-remise', label: 'Remise Fournisseur', allowed: true },
        ],
      },
      {
        id: 'c-impayes',
        label: 'Suivi & Régularisation des Impayés',
        allowed: true,
        children: [
          { id: 'ci-reg', label: 'Régularisation Chèques & Effets Impayés', allowed: true },
          { id: 'ci-hist', label: 'Historique Global des Impayés', allowed: true },
        ],
      },
      {
        id: 'c-caisse-divers',
        label: 'Trésorerie, Caisses & Historique MVM',
        allowed: true,
        children: [
          { id: 'ccd-trf', label: 'Transfert Inter-caisses', allowed: true },
          { id: 'ccd-reg', label: 'Régularisation Caisse', allowed: true },
          { id: 'ccd-charges', label: 'Saisie Charges & Dépenses', allowed: true },
          { id: 'c-solde-depart', label: 'Solde Départ (MVM Départ)', allowed: true },
          { id: 'cmd-hist', label: 'Historique & Modification MVM', allowed: true },
        ],
      },
      {
        id: 'c-banques',
        label: 'Banques & Portefeuille Chèques/Effets',
        allowed: true,
        children: [
          { id: 'cc-suivi', label: 'Portefeuille Chèques/Effets & Transfert', allowed: true },
          { id: 'cb-remis', label: 'Remise Chèque/Effet en Banque', allowed: true },
          { id: 'cb-valeur', label: 'Valeur Impayé / Date Valeur (48h)', allowed: true },
          { id: 'cb-vers', label: 'Versement / Retrait Bancaire', allowed: true },
          { id: 'cb-ops', label: 'Opérations, Charges & Trf Interbanques', allowed: true },
        ],
      },
      {
        id: 'c-lettrage',
        label: 'Centre Lettrage & Délettrage Unifié',
        allowed: true,
        children: [
          { id: 'cl-clients', label: 'Lettrage Clients / BL / Fournisseurs', allowed: true },
          { id: 'cdl-clients', label: 'Délettrage Clients & Fournisseurs', allowed: true },
        ],
      },
      {
        id: 'c-rentabilite',
        label: 'Rentabilité & Bénéfice Net',
        allowed: true,
        children: [
          { id: 'cr-profitability', label: 'Rentabilité & Bénéfice Net par Tournée', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'situations',
    label: 'Situations',
    allowed: true,
    children: [
      {
        id: 's-tiers-hub',
        label: 'Situations Tiers, Caisses & Livraisons',
        allowed: true,
        children: [
          { id: 's-globale', label: 'Situation Tiers Globale & Encours', allowed: true },
          { id: 's-tiere', label: 'Relevé Détaillé Situation Tiers', allowed: true },
          { id: 's-caisses', label: 'Situation des Caisses', allowed: true },
          { id: 's-livraisons', label: 'Liste des Livraisons', allowed: true },
          { id: 's-ca-clients', label: 'Chiffre d’Affaires Clients & Commissions', allowed: true },
        ],
      },
      {
        id: 's-stock',
        label: 'Situations & Mouvements du Stock',
        allowed: true,
        children: [
          { id: 'ss-etat', label: 'État de Stock Global', allowed: true },
          { id: 'ss-fiche', label: 'Fiche de Stock Détaillée', allowed: true },
          { id: 'ss-valeur-sit', label: 'Valorisation du Stock', allowed: true },
          { id: 's-mouv', label: 'Rapports Avancés & Clôture Journalière', allowed: true },
        ],
      },
      {
        id: 's-stats-hub',
        label: 'Statistiques Ventes & Achats',
        allowed: true,
        children: [
          { id: 'st-av-global', label: 'Comparatif Général Achats vs Ventes', allowed: true },
          { id: 'st-av-famille', label: 'Analyse par Famille d’Articles', allowed: true },
          { id: 'st-res-marge', label: 'Marges Brutes & Taux de Marque', allowed: true },
          { id: 'st-pos-stats', label: 'POS Statistiques Globales', allowed: true },
          { id: 'st-pos-detail', label: 'Détail Ventes par Vendeur', allowed: true },
        ],
      },
    ],
  },
  {
    id: 'outils',
    label: 'Outils',
    allowed: true,
    children: [
      {
        id: 'o-transferts',
        label: 'Hub Logistique : Chargements, Stock & Changes',
        allowed: true,
        children: [
          { id: 'otr-prep', label: 'Préparations Chargement (Préventes → Camion)', allowed: true },
          { id: 'otr-soir', label: 'Rapprochement Quai Soir (Stock Matin vs Soir)', allowed: true },
          { id: 'otr-damaged', label: 'Portail Avariés & Bon Retour Usine', allowed: true },
          { id: 'otr-ref', label: 'Transferts Inter-Dépôts / Camions', allowed: true },
          { id: 'och-saisie', label: 'Saisie & Consultation Changes', allowed: true },
          { id: 'oi-ref', label: 'Inventaire Physique & Recalcul Stock', allowed: true },
          { id: 'ocv-ref', label: 'Conversion du Stock (Colis / Unités)', allowed: true },
        ],
      },
      {
        id: 'o-referentiel',
        label: 'Référentiel : Clients, Articles, Tarifs & Affectations',
        allowed: true,
        children: [
          { id: 'o-clients', label: 'Fichier Clients', allowed: true },
          { id: 'o-secteurs', label: 'Secteurs & Tournées', allowed: true },
          { id: 'o-visites', label: 'Jours de Visite', allowed: true },
          { id: 'o-articles', label: 'Articles — Commerce, Tarifs & POS', allowed: true },
          { id: 'o-articles-achats-stock', label: 'Articles — Achats, Coûts & Stock', allowed: true },
          { id: 'o-fournisseurs', label: 'Fichier Fournisseurs', allowed: true },
          { id: 'o-services', label: 'Services', allowed: true },
          { id: 'ot-ref', label: 'Tarifs Clients, Promotions & Simulateur Marge', allowed: true },
          { id: 'o-affect-cv', label: 'Affectations (Clients / Vendeurs / Secteurs)', allowed: true },
          { id: 'ocr-agences', label: 'Agences & Dépôts', allowed: true },
          { id: 'ocr-caisses', label: 'Caisses & Tiroirs', allowed: true },
          { id: 'ocr-banques', label: 'Banques & Comptes', allowed: true },
          { id: 'ocr-charges', label: 'Charges & Dépenses', allowed: true },
          { id: 'ocr-ops-banque', label: 'Opérations Bancaires', allowed: true },
          { id: 'ocr-remarques', label: 'Remarques (Visites PDA)', allowed: true },
        ],
      },
      {
        id: 'o-clients',
        label: 'Fichier Clients',
        allowed: true,
        children: [
          { id: 'o-mdf-parc', label: 'Parc Frigos & SAV (Matériel De Froid)', allowed: true, children: [
            { id: 'mdf-parc-liste', label: 'Parc Frigos & Emplacements Clients', allowed: true },
            { id: 'mdf-sav-demandes', label: 'Demandes de Réparations & SAV', allowed: true },
            { id: 'mdf-frigoriste-dispatch', label: 'Envoi Frigoriste (WhatsApp / Telegram)', allowed: true },
            { id: 'mdf-pannes-gps', label: 'Cartographie des Pannes & Frigos GPS', allowed: true },
          ] },
        ],
      },
      {
        id: 'o-production-hub',
        label: 'Production & Approvisionnement',
        allowed: true,
        children: [
          { id: 'op-prod', label: 'Ordres de Fabrication (OF)', allowed: true },
          { id: 'op-nomenclature', label: 'Nomenclature & Consommation MP', allowed: true },
          { id: 'op-pmp', label: 'Calcul PMP & Prix de Revient', allowed: true },
          { id: 'op-stats', label: 'Historique & Statistiques Production', allowed: true },
        ],
      },
      {
        id: 'o-marches-hub',
        label: 'Marchés Publics & Collectivités',
        allowed: true,
        children: [
          { id: 'op-marche', label: 'Contrats Marchés & Conventions', allowed: true },
          { id: 'om-bl', label: 'Suivi des BLs HT & Livraisons', allowed: true },
          { id: 'om-garantie', label: 'Retenue de Garantie (7%/10%)', allowed: true },
          { id: 'om-decomptes', label: 'Décomptes Provisoires & Facturation', allowed: true },
        ],
      },
      {
        id: 'o-barcodes-hub',
        label: 'Impression Étiquettes Codes-barres',
        allowed: true,
        children: [
          { id: 'op-barcodes', label: 'Impression Planche A4 (24/40)', allowed: true },
          { id: 'ob-thermique', label: 'Impression Thermique (50x30 / 40x25)', allowed: true },
          { id: 'ob-gen', label: 'Générateur EAN13 & Lots/DLC', allowed: true },
        ],
      },
      {
        id: 'o-param-hub',
        label: 'Paramètres (Général & Spécialisés)',
        allowed: true,
        children: [
          { id: 'o-param', label: 'Hub Paramètres (Vue Générale)', allowed: true },
          { id: 'o-param-ventes', label: 'Paramètres Ventes & Tarifs', allowed: true },
          { id: 'o-param-stock', label: 'Paramètres Stock & PMP', allowed: true },
          { id: 'o-param-achats', label: 'Paramètres Achats & Fournisseurs', allowed: true },
          { id: 'o-param-agences', label: 'Paramètres Agences & Sécurité', allowed: true },
          { id: 'o-param-impression', label: 'Paramètres Impression & Modèles', allowed: true },
          { id: 'o-compteurs', label: 'Compteurs Documents (BL, Factures, Devis)', allowed: true },
          { id: 'o-telegram', label: 'Chaîne Telegram (Alertes Temps Réel)', allowed: true },
          { id: 'o-param-sauvegarde', label: 'Sauvegarde & Restauration Système', allowed: true },
        ],
      },
    ],
  },
]

/**
 * Deep clones the menu permissions tree
 */
export function cloneMenuTree(nodes: MenuItemNode[]): MenuItemNode[] {
  return nodes.map((node) => ({
    id: node.id,
    label: node.label,
    allowed: node.allowed,
    canEdit: typeof node.canEdit === 'boolean' ? node.canEdit : node.allowed,
    canDelete: typeof node.canDelete === 'boolean' ? node.canDelete : node.allowed,
    children: node.children ? cloneMenuTree(node.children) : undefined,
  }))
}

/**
 * Merges a saved permissions tree from localStorage with the master tree.
 * Guarantees that all 3 levels from the master tree are ALWAYS present,
 * updated labels are applied, while user's custom `allowed`, `canEdit`, and `canDelete` values are preserved.
 */
export function mergeMenuTreeWithMaster(
  savedTree: MenuItemNode[] | null | undefined,
  masterTree: MenuItemNode[] = SALGES_MENU_PERMISSIONS_TREE
): MenuItemNode[] {
  if (!savedTree || !Array.isArray(savedTree) || savedTree.length === 0) {
    return cloneMenuTree(masterTree)
  }

  // Create lookup map of saved nodes by ID
  const savedMap = new Map<string, { allowed: boolean; canEdit?: boolean; canDelete?: boolean }>()
  function indexNodes(nodes: MenuItemNode[]) {
    for (const n of nodes) {
      if (typeof n.allowed === 'boolean') {
        savedMap.set(n.id, {
          allowed: n.allowed,
          canEdit: typeof n.canEdit === 'boolean' ? n.canEdit : undefined,
          canDelete: typeof n.canDelete === 'boolean' ? n.canDelete : undefined,
        })
      }
      if (n.children && Array.isArray(n.children)) {
        indexNodes(n.children)
      }
    }
  }
  indexNodes(savedTree)

  function applyMaster(nodes: MenuItemNode[]): MenuItemNode[] {
    return nodes.map((m) => {
      const entry = savedMap.get(m.id)
      const fallbackSyncHealth =
        m.id === 'pos-sync-health' ? savedMap.get('pos-cloture-caisse-hub') : undefined
      const fallbackPos =
        m.id !== 'pos-sync-health' && m.id.startsWith('pos') ? savedMap.get('v-pos') : undefined
      const fallbackRoles = m.id === 'gu-roles' ? savedMap.get('gu-auth') || savedMap.get('gu-mod') : undefined
      const fallbackProfitability =
        m.id === 'c-rentabilite' || m.id === 'cr-profitability'
          ? savedMap.get('comptabilite') || savedMap.get('st-res-marge')
          : undefined
      const source = entry || fallbackSyncHealth || fallbackPos || fallbackRoles || fallbackProfitability

      const allowed = source ? Boolean(source.allowed) : false
      const canEdit = allowed
        ? typeof source?.canEdit === 'boolean'
          ? source.canEdit
          : allowed
        : false
      const canDelete = allowed
        ? typeof source?.canDelete === 'boolean'
          ? source.canDelete
          : allowed
        : false

      return {
        id: m.id,
        label: m.label,
        allowed,
        canEdit,
        canDelete,
        children: m.children ? applyMaster(m.children) : undefined,
      }
    })
  }

  return applyMaster(masterTree)
}

/**
 * Toggle Level 1 (Rubrique) and cascade to all children
 */
export function toggleLevel1(tree: MenuItemNode[], l1Id: string): MenuItemNode[] {
  return toggleNodeCrud(tree, 1, { l1Id }, 'view')
}

/**
 * Toggle Level 2 (Module) and cascade to all Level 3 children
 */
export function toggleLevel2(tree: MenuItemNode[], l1Id: string, l2Id: string): MenuItemNode[] {
  return toggleNodeCrud(tree, 2, { l1Id, l2Id }, 'view')
}

/**
 * Toggle Level 3 (Action / Screen) and bubble up to Level 2 and Level 1
 */
export function toggleLevel3(
  tree: MenuItemNode[],
  l1Id: string,
  l2Id: string,
  l3Id: string
): MenuItemNode[] {
  return toggleNodeCrud(tree, 3, { l1Id, l2Id, l3Id }, 'view')
}

function getNodeFlag(node: MenuItemNode, action: CrudPermAction): boolean {
  if (action === 'view') return Boolean(node.allowed)
  if (action === 'edit') return Boolean(node.allowed && (node.canEdit ?? node.allowed))
  return Boolean(node.allowed && (node.canDelete ?? false))
}

function applyFlagToNode(node: MenuItemNode, action: CrudPermAction, nextVal: boolean): MenuItemNode {
  const curView = Boolean(node.allowed)
  const curEdit = Boolean(curView && (node.canEdit ?? curView))
  const curDelete = Boolean(curView && (node.canDelete ?? false))

  if (action === 'view') {
    return {
      ...node,
      allowed: nextVal,
      canEdit: nextVal ? curEdit || true : false,
      canDelete: nextVal ? curDelete : false,
    }
  }
  if (action === 'edit') {
    return {
      ...node,
      allowed: nextVal ? true : curView,
      canEdit: nextVal,
      canDelete: nextVal ? curDelete : false,
    }
  }
  return {
    ...node,
    allowed: nextVal ? true : curView,
    canEdit: nextVal ? true : curEdit,
    canDelete: nextVal,
  }
}

function recomputeParentFlags(node: MenuItemNode): MenuItemNode {
  if (!node.children || node.children.length === 0) return node
  const children = node.children.map(recomputeParentFlags)
  const anyView = children.some((c) => Boolean(c.allowed))
  const anyEdit = children.some((c) => Boolean(c.allowed && (c.canEdit ?? c.allowed)))
  const anyDelete = children.some((c) => Boolean(c.allowed && (c.canDelete ?? false)))
  return {
    ...node,
    allowed: anyView,
    canEdit: anyView && anyEdit,
    canDelete: anyView && anyDelete,
    children,
  }
}

/**
 * Granular CRUD toggle (Accès / Modification / Suppression) at Level 1, 2, or 3
 */
export function toggleNodeCrud(
  tree: MenuItemNode[],
  level: 1 | 2 | 3,
  ids: { l1Id: string; l2Id?: string; l3Id?: string },
  action: CrudPermAction
): MenuItemNode[] {
  const cascadeDown = (node: MenuItemNode, nextVal: boolean): MenuItemNode => {
    const updated = applyFlagToNode(node, action, nextVal)
    return {
      ...updated,
      children: node.children?.map((c) => cascadeDown(c, nextVal)),
    }
  }

  return tree.map((l1) => {
    if (l1.id !== ids.l1Id) return l1
    if (level === 1) {
      const nextVal = !getNodeFlag(l1, action)
      return recomputeParentFlags(cascadeDown(l1, nextVal))
    }
    const nextL2 = l1.children?.map((l2) => {
      if (l2.id !== ids.l2Id) return l2
      if (level === 2) {
        const nextVal = !getNodeFlag(l2, action)
        return recomputeParentFlags(cascadeDown(l2, nextVal))
      }
      const nextL3 = l2.children?.map((l3) => {
        if (l3.id !== ids.l3Id) return l3
        const nextVal = !getNodeFlag(l3, action)
        return applyFlagToNode(l3, action, nextVal)
      })
      return recomputeParentFlags({ ...l2, children: nextL3 })
    })
    return recomputeParentFlags({ ...l1, children: nextL2 })
  })
}

export type MenuCrudPreset = 'full' | 'view_edit' | 'readonly' | 'none'

export function setAllMenuCrudPreset(
  tree: MenuItemNode[],
  preset: MenuCrudPreset
): MenuItemNode[] {
  const allowed = preset !== 'none'
  const canEdit = preset === 'full' || preset === 'view_edit'
  const canDelete = preset === 'full'

  const walk = (nodes: MenuItemNode[]): MenuItemNode[] =>
    nodes.map((n) => ({
      ...n,
      allowed,
      canEdit,
      canDelete,
      children: n.children ? walk(n.children) : undefined,
    }))

  return walk(tree)
}

/**
 * Bulk toggle all menu nodes
 */
export function setAllMenuPermissions(tree: MenuItemNode[], allowed: boolean): MenuItemNode[] {
  return setAllMenuCrudPreset(tree, allowed ? 'full' : 'none')
}

/**
 * Combine multiple role permission trees using logical OR (union of granted rights)
 */
export function mergeMenuTreesUnion(
  trees: Array<MenuItemNode[] | null | undefined>,
  masterTree: MenuItemNode[] = SALGES_MENU_PERMISSIONS_TREE
): MenuItemNode[] {
  const normalized = trees
    .filter((t): t is MenuItemNode[] => Array.isArray(t) && t.length > 0)
    .map((t) => mergeMenuTreeWithMaster(t, masterTree))

  if (normalized.length === 0) {
    return setAllMenuCrudPreset(cloneMenuTree(masterTree), 'none')
  }
  if (normalized.length === 1) {
    return normalized[0]
  }

  const maps = normalized.map((tree) => {
    const map = new Map<string, MenuItemNode>()
    const index = (nodes: MenuItemNode[]) => {
      for (const n of nodes) {
        map.set(n.id, n)
        if (n.children) index(n.children)
      }
    }
    index(tree)
    return map
  })

  const build = (nodes: MenuItemNode[]): MenuItemNode[] =>
    nodes.map((m) => {
      const matches = maps.map((mp) => mp.get(m.id)).filter(Boolean) as MenuItemNode[]
      const allowed = matches.some((x) => Boolean(x.allowed))
      const canEdit = allowed && matches.some((x) => Boolean(x.allowed && (x.canEdit ?? x.allowed)))
      const canDelete = allowed && matches.some((x) => Boolean(x.allowed && (x.canDelete ?? false)))
      return {
        id: m.id,
        label: m.label,
        allowed,
        canEdit,
        canDelete,
        children: m.children ? build(m.children) : undefined,
      }
    })

  return build(masterTree)
}

/**
 * Quick Role Templates for 1-click permission assignment
 */
export function applyRoleMenuTemplate(
  tree: MenuItemNode[],
  role: SmartRoleId
): MenuItemNode[] {
  if (role === 'admin') {
    return setAllMenuPermissions(tree, true)
  }

  const allowedL1ByRole: Record<SmartRoleId, string[]> = {
    admin: ['gestion', 'achats', 'ventes', 'pos', 'objectifs', 'emballages-rendus', 'comptabilite', 'situations', 'outils'],
    magasinier: ['achats', 'pos', 'emballages-rendus', 'situations', 'outils'],
    comptable: ['comptabilite', 'pos', 'situations', 'outils', 'objectifs'],
    superviseur: ['ventes', 'pos', 'objectifs', 'situations', 'outils'],
    vendeur_pda: ['ventes', 'pos'],
  }

  const allowedL1 = allowedL1ByRole[role] || []

  return tree.map((l1) => {
    const isL1Allowed = allowedL1.includes(l1.id)
    const canDeleteDefault = false
    return {
      ...l1,
      allowed: isL1Allowed,
      canEdit: isL1Allowed,
      canDelete: canDeleteDefault,
      children: l1.children?.map((l2) => ({
        ...l2,
        allowed: isL1Allowed,
        canEdit: isL1Allowed,
        canDelete: canDeleteDefault,
        children: l2.children?.map((l3) => ({
          ...l3,
          allowed: isL1Allowed,
          canEdit: isL1Allowed,
          canDelete: canDeleteDefault,
        })),
      })),
    }
  })
}

export const SECTION_PERMISSION_MAP: Record<string, string[]> = {
  gestion: ['gestion'],
  agences: ['g-agencies', 'g-change-agency', 'ocr-agences'],
  utilisateurs: ['g-users', 'gu-roles', 'gu-mod', 'gu-auth'],
  achats: ['achats'],
  ventes: ['ventes'],
  pos: ['pos', 'v-pos'],
  commandes: ['a-cmd', 'v-cmd', 'v-devis', 'otr-prep', 'pos-chargement-stock-hub'],
  stock: ['s-stock', 'o-transferts', 'oi-ref', 'o-articles-achats-stock'],
  articles: ['o-articles', 'o-articles-achats-stock', 'ot-ref'],
  clients: ['o-clients', 'o-secteurs', 'o-visites', 'c-clients', 's-tiers-hub'],
  fournisseurs: ['o-fournisseurs', 'c-fournisseurs', 'achats'],
  vendeurs: ['o-affect-cv', 'c-cloture-vendeur', 'v-visites', 'v-pos'],
  objectifs: ['objectifs'],
  'emballages-rendus': ['emballages-rendus'],
  comptabilite: ['comptabilite'],
  situations: ['situations', 's-tiers-hub', 's-stock', 's-stats-hub'],
  outils: ['outils'],
}

const SUBITEM_PERMISSION_RULES: Array<{ test: (id: string, href: string) => boolean; nodeIds: string[] }> = [
  { test: (id, href) => href.includes('/admin/roles'), nodeIds: ['gu-roles', 'g-users'] },
  { test: (id, href) => href.includes('/admin/users') || href === '/admin/permissions', nodeIds: ['gu-mod', 'gu-auth', 'g-users'] },
  { test: (id, href) => href.includes('/agencies/details') || href.includes('/finance/agences'), nodeIds: ['g-agencies', 'ocr-agences'] },
  {
    test: (id, href) =>
      id === 'pos-sync-health' ||
      id === 'pos-audit-log' ||
      id === 'pos-fleet-dashboard' ||
      href.includes('/admin/sync-health') ||
      href.includes('/admin/audit-log') ||
      href.includes('/admin/fleet'),
    nodeIds: ['pos-sync-health', 'pos-audit-log', 'pos-fleet-dashboard', 'pos-cloture-caisse-hub'],
  },
  { test: (id, href) => id.startsWith('pos-') || href.startsWith('/sales/') || href.includes('/mobile-permissions') || href.includes('/chargement-prep'), nodeIds: ['pos', 'v-pos'] },
  { test: (id, href) => href.includes('/achats/avoirs'), nodeIds: ['a-avoirs'] },
  { test: (id, href) => href.includes('/achats/facturation'), nodeIds: ['a-fact'] },
  { test: (id, href) => href.includes('/achats/commandes'), nodeIds: ['a-cmd'] },
  { test: (id, href) => href.includes('/achats/recap') || href.includes('/statistiques/achats'), nodeIds: ['a-etats'] },
  { test: (id, href) => href === '/admin/achats' || href.startsWith('/admin/achats?'), nodeIds: ['a-bl', 'achats'] },
  { test: (id, href) => id.includes('avoir') || href.includes('/avoirs'), nodeIds: ['a-avoirs', 'v-avoirs'] },
  { test: (id, href) => id.includes('fact') || href.includes('facture'), nodeIds: ['a-fact', 'v-fact'] },
  { test: (id, href) => id.includes('cmd') || href.includes('/commandes'), nodeIds: ['a-cmd', 'v-cmd'] },
  { test: (id, href) => id.includes('devis') || href.includes('/devis'), nodeIds: ['v-devis'] },
  { test: (id, href) => href.includes('/visites'), nodeIds: ['v-visites'] },
  { test: (id, href) => href.includes('/admin/sales') || href.includes('/statistiques/ventes') || href.includes('/admin/reports'), nodeIds: ['v-bl', 'ventes'] },
  { test: (id, href) => href.includes('/cloture'), nodeIds: ['c-cloture-vendeur'] },
  { test: (id, href) => href.includes('/comptabilite/clients'), nodeIds: ['c-clients'] },
  { test: (id, href) => href.includes('/comptabilite/fournisseurs'), nodeIds: ['c-fournisseurs'] },
  { test: (id, href) => href.includes('/comptabilite/caisse') || href.includes('/comptabilite/mvm'), nodeIds: ['c-caisse-divers'] },
  { test: (id, href) => href.includes('/banques') || href.includes('/cheques'), nodeIds: ['c-banques'] },
  { test: (id, href) => href.includes('/impaye'), nodeIds: ['c-impayes'] },
  { test: (id, href) => href.includes('/lettrage') || href.includes('/delettrage'), nodeIds: ['c-lettrage'] },
  { test: (id, href) => href.includes('/emballages-rendus'), nodeIds: ['emballages-rendus'] },
  { test: (id, href) => href.includes('/objectives') || href.includes('/commissions'), nodeIds: ['objectifs'] },
  { test: (id, href) => href.includes('/clients'), nodeIds: ['o-clients', 'c-clients', 's-tiers-hub'] },
  { test: (id, href) => href.includes('/fournisseurs'), nodeIds: ['o-fournisseurs', 'c-fournisseurs', 'achats'] },
  { test: (id, href) => href.includes('/sectors'), nodeIds: ['o-secteurs'] },
  { test: (id, href) => href.includes('/affectation'), nodeIds: ['o-affect-cv', 'gu-affect'] },
  { test: (id, href) => href.includes('/tarifs') || href.includes('/promotions'), nodeIds: ['ot-ref'] },
  { test: (id, href) => href.includes('/situations'), nodeIds: ['situations', 's-tiers-hub', 's-stock'] },
  { test: (id, href) => href.includes('/inventory') || href.includes('/stock'), nodeIds: ['s-stock', 'oi-ref', 'o-transferts'] },
  { test: (id, href) => href.includes('/settings'), nodeIds: ['o-param-hub'] },
  { test: (id, href) => href.includes('/loading') || href.includes('/transfers') || href.includes('/exchanges'), nodeIds: ['o-transferts', 'pos-chargement-stock-hub'] },
  { test: (id, href) => href.includes('/production'), nodeIds: ['o-production-hub'] },
  { test: (id, href) => href.includes('/marches'), nodeIds: ['o-marches-hub'] },
  { test: (id, href) => href.includes('/barcodes'), nodeIds: ['o-barcodes-hub'] },
  { test: (id, href) => href.includes('/mdf'), nodeIds: ['o-mdf-parc'] },
  {
    test: (id, href) => id === 'cr-profitability' || href.includes('/finance/profitability'),
    nodeIds: ['cr-profitability', 'c-rentabilite', 'comptabilite'],
  },
  { test: (id, href) => href.includes('/finance/'), nodeIds: ['o-referentiel', 'comptabilite'] },
  {
    test: (id, href) =>
      id.includes('achats-stock') ||
      id.includes('articles-stock') ||
      id.includes('articles-achats') ||
      href.includes('/products/achats-stock'),
    nodeIds: ['o-articles-achats-stock'],
  },
  {
    test: (id, href) =>
      (id === 'art-liste' || href.includes('/admin/products')) && !href.includes('/achats-stock'),
    nodeIds: ['o-articles'],
  },
]

function findPermissionNode(nodes: MenuItemNode[], id: string): MenuItemNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children?.length) {
      const found = findPermissionNode(node.children, id)
      if (found) return found
    }
  }
  return null
}

export function isSectionAllowedByMenuTree(
  tree: MenuItemNode[] | null | undefined,
  sectionId: string,
  activeUsername?: string
): boolean {
  if (activeUsername && activeUsername.trim().toLowerCase() === 'admin') return true
  if (!tree || !Array.isArray(tree) || tree.length === 0) return false
  const candidateIds = SECTION_PERMISSION_MAP[sectionId] || [sectionId]
  return candidateIds.some((cid) => {
    const node = findPermissionNode(tree, cid)
    return node ? Boolean(node.allowed) : false
  })
}

export function isSubMenuAllowedByMenuTree(
  tree: MenuItemNode[] | null | undefined,
  itemId: string,
  href?: string,
  activeUsername?: string
): boolean {
  if (activeUsername && activeUsername.trim().toLowerCase() === 'admin') return true
  if (!tree || !Array.isArray(tree) || tree.length === 0) return false
  const directNode = findPermissionNode(tree, itemId)
  if (directNode) return Boolean(directNode.allowed)
  const normalizedHref = (href || '').toLowerCase()
  const matchedRule = SUBITEM_PERMISSION_RULES.find((r) => r.test(itemId.toLowerCase(), normalizedHref))
  if (!matchedRule) return false
  return matchedRule.nodeIds.some((nid) => {
    const node = findPermissionNode(tree, nid)
    return node ? Boolean(node.allowed) : false
  })
}

/**
 * Resolves exact screen CRUD permissions (Accès / Modification / Suppression)
 * from a user's or role's MenuItemNode[] tree for any given pathname + query.
 */
export function resolveScreenCrudFromMenuTree(
  tree: MenuItemNode[] | null | undefined,
  pathname: string,
  searchQuery: string = '',
  activeUsername?: string
): ScreenCrudPermissions {
  if (activeUsername && activeUsername.trim().toLowerCase() === 'admin') {
    return { canView: true, canEdit: true, canDelete: true, matchedNodeIds: ['admin'] }
  }

  const cleanPath = (pathname || '').trim().toLowerCase()
  if (cleanPath === '/admin' || cleanPath === '/admin/' || cleanPath === '/admin/login') {
    return { canView: true, canEdit: true, canDelete: false, matchedNodeIds: ['g-cockpit'] }
  }

  if (!tree || !Array.isArray(tree) || tree.length === 0) {
    return { canView: true, canEdit: true, canDelete: true, matchedNodeIds: [] }
  }

  const fullHref = searchQuery
    ? `${cleanPath}?${searchQuery.replace(/^\?/, '').toLowerCase()}`
    : cleanPath

  const matchedRule = SUBITEM_PERMISSION_RULES.find((r) => r.test('', fullHref))
  if (!matchedRule) {
    return { canView: true, canEdit: true, canDelete: false, matchedNodeIds: [] }
  }

  const nodes = matchedRule.nodeIds
    .map((id) => findPermissionNode(tree, id))
    .filter((n): n is MenuItemNode => Boolean(n))

  if (nodes.length === 0) {
    return { canView: false, canEdit: false, canDelete: false, matchedNodeIds: matchedRule.nodeIds }
  }

  const canView = nodes.some((n) => Boolean(n.allowed))
  const canEdit = canView && nodes.some((n) => Boolean(n.allowed && (n.canEdit ?? n.allowed)))
  const canDelete = canView && nodes.some((n) => Boolean(n.allowed && (n.canDelete ?? false)))

  return {
    canView,
    canEdit,
    canDelete,
    matchedNodeIds: matchedRule.nodeIds,
  }
}
