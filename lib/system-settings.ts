import { safeLocalStorageSetItem } from '@/lib/safe-storage'
/**
 * SALGES ERP - Référentiel Complet des Paramètres Système
 *
 * Contient la totalité des options de configuration du système SALGES,
 * réparties par domaines de gestion avec explications, valeurs par défaut et persistance
 * hybride (API partagée + Base Cloud + LocalStorage avec fallback instantané).
 */

export type ParamCategory =
  | 'ventes'
  | 'stock'
  | 'achats'
  | 'agences'
  | 'impression'
  | 'compteurs'
  | 'telegram'
  | 'sauvegarde'

export interface SystemParamDef {
  key: string
  ycomKey?: string
  label: string
  labelAr: string
  description: string
  category: ParamCategory
  type: 'boolean' | 'string' | 'number' | 'select'
  defaultValue: boolean | string | number
  options?: Array<{ value: string; label: string }>
  badge?: string
}

export const ALL_SYSTEM_PARAM_DEFS: SystemParamDef[] = [
  // ==========================================
  // 1. VENTES & TARIFS & FACTURATION
  // ==========================================
  {
    key: 'plafonner_nouveaux_clients',
    label: 'Plafonner (0 DH) les nouveaux clients',
    labelAr: 'تحديد سقف 0 درهم للعملاء الجدد تلقائياً',
    description: 'Les nouveaux clients créés sur mobile ou PC démarrent avec un plafond de crédit nul (0 DH) jusqu à validation hiérarchique.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Crédit',
  },
  {
    key: 'vente_choix_prix',
    ycomKey: 'UseChoixPrix',
    label: 'Vente Choix Prix (Tarifs 1 / 2 / 3 / 4)',
    labelAr: 'تفعيل اختيار نوع التسعير (التعريفة 1/2/3/4)',
    description: 'Permet au vendeur ou à l agent de facturation de basculer entre le prix de détail (PV1), demi-gros (PV2), gros (PV3) ou conventionnel (PV4).',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Tarifs',
  },
  {
    key: 'vente_ignorer_prix_min',
    ycomKey: 'IgnorePrixMinVente',
    label: 'Vente : Ignorer le prix minimum de vente',
    labelAr: 'تجاوز تحذير السعر الأدنى للبيع',
    description: 'Autorise les utilisateurs habilités à saisir un prix unitaire inférieur au seuil de rentabilité sans blocage système.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Contrôle',
  },
  {
    key: 'prix_min_egale_prix_achat',
    ycomKey: 'IsPrixMinEgalePrixAchat',
    label: 'Prix de vente minimum égal au Prix d Achat',
    labelAr: 'منع البيع بأقل من سعر الشراء (Prix Achat)',
    description: 'Empêche toute vente à perte en fixant dynamiquement le prix plancher au coût d achat de l article.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Anti-perte',
  },
  {
    key: 'active_last_pu_vente',
    ycomKey: 'ActiveLastPUInVente',
    label: 'Appliquer automatiquement le dernier PU vendu',
    labelAr: 'تطبيق آخر سعر بيع مسجل لنفس العميل تلقائياً',
    description: 'Rappelle et pré-remplit instantanément le dernier prix négocié accordé à ce client spécifique lors de la saisie.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Fidélité',
  },
  {
    key: 'pu_bl_ht',
    label: 'PU BL => Hors Taxe (HT)',
    labelAr: 'حساب وإظهار سعر الوحدة بالـ HT في إيصالات التسليم',
    description: 'Affiche et calcule les prix unitaires sur les Bons de Livraison en Hors Taxe (HT) au lieu du TTC habituel.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Fiscalité',
  },
  {
    key: 'reliquent_bon_livraison',
    ycomKey: 'IsBLReliquant',
    label: 'Gestion des Reliquats sur Bon de Livraison',
    labelAr: 'إدارة المتبقيات (Reliquats) في إيصالات التسليم',
    description: 'Conserve et génère automatiquement un reliquat pour les articles en rupture ou partiellement livrés sur la commande initiale.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Logistique',
  },
  {
    key: 'is_commercial_bl_needed',
    ycomKey: 'IsCommerciale_BL_Nededd',
    label: 'Vendeur / Commercial obligatoire sur BL',
    labelAr: 'إلزامية تحديد المندوب / البائع في كل إيصال تسليم',
    description: 'Interdit la validation d un Bon de Livraison sans avoir sélectionné le représentant commercial responsable de l agence.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Obligatoire',
  },
  {
    key: 'block_edit_old_bl_date',
    ycomKey: 'BlockEditOldBL_ByDate',
    label: 'Bloquer la modification des anciens BL par date',
    labelAr: 'تجميد ومنع تعديل الإيصالات القديمة بعد انقضاء التاريخ',
    description: 'Interdit toute modification des BL antérieurs à la date de clôture d agence ou de journée.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Sécurité',
  },
  {
    key: 'block_edit_old_bl_regle',
    ycomKey: 'BlockEditOldBL_If_Regle',
    label: 'Bloquer toute modification d un BL dès qu il est réglé',
    labelAr: 'قفل الإيصال بمجرد تسديده ومنع أي تعديل عليه',
    description: 'Dès qu un BL fait l objet d un encaissement (espèces, chèque ou virement), il est verrouillé en lecture seule.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Comptabilité',
  },
  {
    key: 'facture_cumulant_qt_bl',
    ycomKey: 'Facture_cumulant_QT_BL',
    label: 'Cumuler les quantités identiques sur Facture globale',
    labelAr: 'تجميع كميات نفس السلعة في سطر واحد عند الفوترة الشاملة',
    description: 'Lors de la facturation mensuelle de plusieurs BL d un même client, fusionne les lignes d un même article en une quantité totale.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Facturation',
  },
  {
    key: 'facture_n_bl_is_n_facture',
    ycomKey: 'Facture_N_BL_is_N_Facture',
    label: 'Numéro de Facture identique au Numéro de BL',
    labelAr: 'جعل رقم الفاتورة مطابقاً لرقم إيصال التسليم (BL)',
    description: 'Pour les factures émises au comptant directement à la livraison, synchronise le numéro de facture sur le numéro du BL.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: false,
    badge: 'Numérotation',
  },
  {
    key: 'pos_duplicata',
    label: 'POS : Autoriser l impression Duplicata',
    labelAr: 'نقطة البيع POS: السماح بطباعة نسخة مكررة (Duplicata)',
    description: 'Affiche le bouton de réimpression de duplicata de ticket avec mention obligatoire « DUPLICATA » sur le terminal POS.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'POS',
  },
  {
    key: 'show_pos_ca',
    ycomKey: 'ShowPosCA',
    label: 'POS : Afficher le Chiffre d Affaires en direct',
    labelAr: 'نقطة البيع POS: إظهار إجمالي رقم المعاملات اليومي في الشاشة',
    description: 'Affiche en temps réel le total des ventes encaissées sur le bandeau supérieur de l écran caisse.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'POS',
  },
  {
    key: 'allow_avoir_pos',
    ycomKey: 'AllowAvoirPOS',
    label: 'POS : Autoriser les retours et avoirs comptoir',
    labelAr: 'نقطة البيع POS: تمكين إرجاع السلع وإصدار الوصولات الدائنة',
    description: 'Permet au caissier d enregistrer des retours de marchandises et de déduire la somme du ticket en cours.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'POS',
  },
  {
    key: 'mobile_block_client_cmd',
    ycomKey: 'Block_APPClient_CMD',
    label: 'Mobile : Bloquer les commandes des clients plafonnés',
    labelAr: 'تطبيق الهاتف: منع تسجيل طلبيات للزبائن المتجاوزين للسقف',
    description: 'Empêche le vendeur sur smartphone de valider un bon de commande si l encours du client dépasse son plafond de crédit.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Mobile App',
  },
  {
    key: 'mobile_can_edit_cmd',
    ycomKey: 'YCOMMobile_CANEDIT_CMD',
    label: 'Mobile : Autoriser la modification des commandes non chargées',
    labelAr: 'تطبيق الهاتف: السماح للمندوب بتعديل الطلبيات قبل شحنها',
    description: 'Autorise le vendeur à corriger les quantités commandées tant que le camion n a pas encore été chargé.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Mobile App',
  },
  {
    key: 'mdf_responsable_whatsapp',
    label: 'Parc Frigos MDF : Numéro WhatsApp du Responsable Maintenance',
    labelAr: 'حظيرة الثلاجات MDF: رقم واتساب المسؤول عن الصيانة والمراقبة (يحدد من المكتب)',
    description: 'Numéro WhatsApp du responsable recevant les rapports de contrôle et pannes frigos Danone enregistrés depuis la liste des clients POS (jamais envoyé au client).',
    category: 'ventes',
    type: 'string',
    defaultValue: '',
    badge: 'Frigos MDF',
  },
  {
    key: 'mdf_whatsapp_auto_send',
    label: 'Parc Frigos MDF : Envoi WhatsApp automatique au responsable dès sauvegarde',
    labelAr: 'حظيرة الثلاجات MDF: تفعيل إرسال تقرير الفحص تلقائياً لواتساب المسؤول بعد الحفظ',
    description: 'Ouvre ou transmet automatiquement le rapport formaté (client, GPS, N° frigo, type de panne, vendeur) vers le WhatsApp du responsable lors de la sauvegarde.',
    category: 'ventes',
    type: 'boolean',
    defaultValue: true,
    badge: 'Frigos MDF',
  },

  // ==========================================
  // 2. STOCK & PMP & TRANSFERTS
  // ==========================================
  {
    key: 'calcule_pmp_only_bl_factures',
    ycomKey: 'Calcule_PMP_For_Only_Factured_BL',
    label: 'PMP : Calculer uniquement sur les BL facturés',
    labelAr: 'حساب PMP بناءً على إيصالات الشراء المفوترة فقط',
    description: 'Exclut les bons de réception en instance de validation financière du calcul du Coût Moyen Pondéré du stock.',
    category: 'stock',
    type: 'boolean',
    defaultValue: false,
    badge: 'PMP',
  },
  {
    key: 'is_recalcule_pmp_show_bl',
    ycomKey: 'IsRecalculePMPANDShowItInBL',
    label: 'Recalculer le PMP et l afficher sur le Bon de Livraison',
    labelAr: 'إعادة حساب التكلفة PMP وعرض هامش الربح على إيصال التسليم',
    description: 'Calcule le coût de revient unitaire en temps réel lors de l impression interne pour afficher la marge brute dégagée.',
    category: 'stock',
    type: 'boolean',
    defaultValue: false,
    badge: 'Marges',
  },
  {
    key: 'is_production_pmp_variable',
    ycomKey: 'IsProductionPMPVariable',
    label: 'Production : PMP Variable selon coût des intrants',
    labelAr: 'الإنتاج: اعتماد تكلفة PMP متغيرة حسب أسعار المواد الأولية',
    description: 'Actualise automatiquement le coût de revient des produits finis en fonction de la fluctuation des composants de la nomenclature (BOM).',
    category: 'stock',
    type: 'boolean',
    defaultValue: true,
    badge: 'Industrie',
  },
  {
    key: 'valorise_les_transferts',
    label: 'Valoriser financièrement les Bons de Transfert',
    labelAr: 'تقييم التحويلات بين المستودعات بمبالغ مالية واضحة',
    description: 'Affiche la valeur monétaire totale des marchandises transférées sur les bons de mouvement entre agences et camions.',
    category: 'stock',
    type: 'boolean',
    defaultValue: true,
    badge: 'Transferts',
  },
  {
    key: 'valeur_trf_pmp',
    ycomKey: 'ValeurTRF_PMP',
    label: 'Valorisation des Transferts au PMP (au lieu du PV)',
    labelAr: 'تقييم بضائع التحويل بسعر التكلفة PMP بدل سعر البيع',
    description: 'Évalue les stocks transférés à leur coût moyen pondéré plutôt qu à leur tarif de vente de gros.',
    category: 'stock',
    type: 'boolean',
    defaultValue: true,
    badge: 'Comptabilité',
  },
  {
    key: 'transferts_preparation_valider',
    ycomKey: 'Transferts_Preparation_Valider',
    label: 'Validation des Transferts en 2 étapes (Préparation -> Validation)',
    labelAr: 'اعتماد تحويل البضائع على مرحلتين (تجهيز ثم تأكيد استلام)',
    description: 'Le dépôt émetteur prépare le lot de transfert (statut Préparé), et le stock n est incrémenté chez le récepteur qu après validation effective.',
    category: 'stock',
    type: 'boolean',
    defaultValue: true,
    badge: 'Contrôle',
  },
  {
    key: 'is_reserve_stock',
    ycomKey: 'ISreserveStock',
    label: 'Réservation automatique du stock sur commande',
    labelAr: 'حجز الكميات من المخزون فورياً عند تسجيل الطلبية',
    description: 'Déduit les quantités commandées du stock disponible pour éviter le surbooking avant même le chargement physique.',
    category: 'stock',
    type: 'boolean',
    defaultValue: false,
    badge: 'Disponibilité',
  },
  {
    key: 'mmvm_edit',
    ycomKey: 'MMVM_EDIT',
    label: 'Autoriser l édition des mouvements de stock manuels',
    labelAr: 'السماح بتعديل حركات المخزون اليدوية الاستثنائية',
    description: 'Permet aux gestionnaires de corriger les entrées/sorties exceptionnelles avec traçabilité complète de l opérateur.',
    category: 'stock',
    type: 'boolean',
    defaultValue: false,
    badge: 'Audit',
  },

  // ==========================================
  // 3. ACHATS & FOURNISSEURS
  // ==========================================
  {
    key: 'suggestion_pa_fournisseur',
    ycomKey: 'Achats_RemembreFournisseurt_PA',
    label: 'Suggestion automatique du dernier Prix d Achat par fournisseur',
    labelAr: 'اقتراح آخر سعر شراء لنفس المورد تلقائياً عند إدخال الفاتورة',
    description: 'Rappelle automatiquement le dernier tarif net facturé par ce fournisseur lors de la saisie d un bon de réception usine.',
    category: 'achats',
    type: 'boolean',
    defaultValue: true,
    badge: 'Négociation',
  },
  {
    key: 'auto_set_pv_from_achats',
    ycomKey: 'Auto_set_PV1234_FromAchats',
    label: 'Mise à jour automatique des prix de vente (PV1/2/3/4) à la réception',
    labelAr: 'تحديث أسعار البيع تلقائياً عند تغيير سعر الشراء من المصنع',
    description: 'Recalcule automatiquement les barèmes de vente 1, 2, 3 et 4 selon les coefficients de marge paramétrés en cas de hausse de prix usine.',
    category: 'achats',
    type: 'boolean',
    defaultValue: false,
    badge: 'Tarifs',
  },
  {
    key: 'achats_bl_vente_fournisseur',
    ycomKey: 'Achats_BL_VenteFournisseur',
    label: 'Ventes et Retours directs aux fournisseurs dans les Achats',
    labelAr: 'تفعيل المبيعات العكسية والإرجاع للمورد في شاشة المشتريات',
    description: 'Intègre les retours de marchandises avariées et emballages déconsignés directement sur le décompte de la facture usine.',
    category: 'achats',
    type: 'boolean',
    defaultValue: true,
    badge: 'Fournisseurs',
  },
  {
    key: 'separation_fournisseurs_agences',
    label: 'Séparation et cloisonnement des Fournisseurs par Agence',
    labelAr: 'فصل وتخصيص الموردين حسب كل وكالة ومستودع',
    description: 'Chaque agence ou filiale gère son propre carnet de fournisseurs locaux de manière étanche.',
    category: 'achats',
    type: 'boolean',
    defaultValue: false,
    badge: 'Multi-Agences',
  },

  // ==========================================
  // 4. AGENCES, CRÉDIT & SÉCURITÉ
  // ==========================================
  {
    key: 'plafond_credit_agence',
    ycomKey: 'PlafondCreditAgence',
    label: 'Plafond de crédit global attribué à chaque Agence',
    labelAr: 'تحديد سقف ائتماني إجمالي لكل وكالة تجارية',
    description: 'Limite le cumul de crédit client non recouvré que chaque agence régionale a le droit de porter.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Risque',
  },
  {
    key: 'restriction_gps',
    label: 'Restriction GPS : Vente interdite hors du périmètre client',
    labelAr: 'تفعيل قفل GPS: منع البيع خارج النطاق الجغرافي للعميل',
    description: 'Vérifie les coordonnées géographiques du livreur par rapport à la fiche client (rayon paramétré de 100m) avant validation.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Géolocalisation',
  },
  {
    key: 'separation_articles_agences',
    label: 'Séparation du catalogue Articles par Agence',
    labelAr: 'عزل وتخصيص كتالوج المنتجات حسب كل وكالة',
    description: 'Permet d afficher uniquement les références autorisées et commercialisées par l agence active.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Catalogue',
  },
  {
    key: 'separation_clients_agences',
    label: 'Séparation du fichier Clients par Agence',
    labelAr: 'عزل بيانات الزبائن حسب كل وكالة تجارية',
    description: 'Les agences ne voient et ne facturent que leurs clients affectés sans interférence avec les autres dépôts.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Clients',
  },
  {
    key: 'user_cmd_quota_enabled',
    ycomKey: 'User_CMD_Quota_Enabled',
    label: 'Gestion des quotas de vente et de commande par vendeur',
    labelAr: 'تفعيل نظام الحصص (Quotas) للمبيعات والطلبيات لكل بائع',
    description: 'Attribue un quota maximal de chargement ou de remise par vendeur pour répartir équitablement les stocks critiques.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Agences',
  },
  {
    key: 'block_edit_caisse_mvms',
    ycomKey: 'Block_EDIT_Caisse_MVMS',
    label: 'Verrouillage strict des clôtures et mouvements de caisse',
    labelAr: 'إغلاق وحظر تعديل حركات الصندوق فور إجراء الإقفال اليومي',
    description: 'Interdit toute altération a posteriori des encaissements ou dépenses après signature de la clôture journalière.',
    category: 'agences',
    type: 'boolean',
    defaultValue: true,
    badge: 'Trésorerie',
  },
  {
    key: 'block_user_reg_banque_pc',
    ycomKey: 'Block_User_Reg_Banque_PC',
    label: 'Bloquer la saisie des règlements bancaires sur PC non autorisé',
    labelAr: 'منع تسجيل العمليات البنكية إلا من الأجهزة المصرح بها',
    description: 'Réserve la saisie des virements et versements bancaires aux seuls postes de la direction financière.',
    category: 'agences',
    type: 'boolean',
    defaultValue: false,
    badge: 'Sécurité',
  },

  // ==========================================
  // 5. IMPRESSION & MODÈLES DOCUMENTS
  // ==========================================
  {
    key: 'utiliser_modeles_bl_avoir',
    label: 'Utiliser les modèles pré-imprimés BL / Avoir',
    labelAr: 'اعتماد النماذج المسبقة الطباعة لإيصالات التسليم والإرجاع',
    description: 'Adapte la mise en page pour imprimer uniquement le contenu sur des formulaires continus ou pré-imprimés.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Modèles',
  },
  {
    key: 'utiliser_papiers_en_tete',
    label: 'Utiliser les papiers à en-tête (Masquer le logo imprimé)',
    labelAr: 'استخدام الورق الرسمي المروس (إخفاء الشعار والعناوين)',
    description: 'Évite la redondance d impression en n imprimant pas le logo ni l en-tête de la société si le papier est déjà pré-imprimé.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Papier En-tête',
  },
  {
    key: 'ticket_bl_sans_remise',
    ycomKey: 'TicketBLNoRemise',
    label: 'Ticket (BL) sans affichage de la Remise',
    labelAr: 'طباعة الإيصال (BL) دون إظهار عمود التخفيض للزبون',
    description: 'Masque la colonne remise sur les tickets thermiques et affiche directement le prix net pour éviter les contestations en magasin.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Tickets',
  },
  {
    key: 'bl_sans_tva',
    ycomKey: 'IsModuleBLSansTVA',
    label: 'Modèle Bon de Livraison Hors TVA',
    labelAr: 'نموذج إيصال تسليم دون تدوين ضريبة TVA',
    description: 'Génère des BL commerciaux avec total net à payer sans mentionner le détail des taux de taxe sur la valeur ajoutée.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Mise en page',
  },
  {
    key: 'bl_sans_tva_avec_photos',
    ycomKey: 'BLNONTVA_NOREMISE_ImageProduct',
    label: 'Impression BL avec visuels / photos des produits',
    labelAr: 'طباعة إيصال التسليم مصحوباً بصور المنتجات المصغرة',
    description: 'Ajoute une vignette miniature de l article pour faciliter le contrôle visuel lors de la réception chez le client.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Catalogue Visuel',
  },
  {
    key: 'bl_sans_colisage',
    ycomKey: 'BLNONTVA_NOREMISE_NoQTCarton',
    label: 'Impression BL sans colonne Colisage / Cartons',
    labelAr: 'طباعة الإيصال دون عمود عدد الكراتين (بالقطع فقط)',
    description: 'N affiche que la quantité totale en unités consommateur sans détailler le nombre de cartons ou packs.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Colisage',
  },
  {
    key: 'show_client_solde_bl',
    ycomKey: 'ShowClientSoldeInBl',
    label: 'Afficher le Solde & Encours Client sur le BL',
    labelAr: 'إظهار رصيد العميل الحالي في أسفل إيصال التسليم',
    description: 'Affiche clairement l ancien solde, le montant du bon actuel et le nouveau solde total exigible au pied du ticket.',
    category: 'impression',
    type: 'boolean',
    defaultValue: true,
    badge: 'Solde Client',
  },
  {
    key: 'bl_arabe_avec_remise',
    ycomKey: 'BLArabeAvecTableRemise',
    label: 'Impression BL en Arabe avec tableau de remise',
    labelAr: 'طباعة إيصال التسليم باللغة العربية مع جدول مفصل للتخفيضات',
    description: 'Génère le Bon de Livraison bilingue ou en Arabe avec le détail des remises promotionnelles accordées.',
    category: 'impression',
    type: 'boolean',
    defaultValue: false,
    badge: 'Langue Arabe',
  },
  {
    key: 'liste_livraison_compacte',
    ycomKey: 'ListeLivraison_Compacte',
    label: 'Liste de Livraison / Feuille d Agence Compacte',
    labelAr: 'ورقة توزيع الوكالة بصيغة ملخصة ومدمجة (Format Compact)',
    description: 'Optimise l impression de la feuille de chargement pour faire tenir la liste de 40 clients sur une seule page A4.',
    category: 'impression',
    type: 'boolean',
    defaultValue: true,
    badge: 'Agences',
  },
]

const STORAGE_KEY = 'salges_system_parametres_v2'

/**
 * Charge les paramètres depuis le stockage local avec valeurs par défaut
 */
export function getSavedSystemParams(): Record<string, boolean | string | number> {
  const initial: Record<string, boolean | string | number> = {}
  ALL_SYSTEM_PARAM_DEFS.forEach((def) => {
    initial[def.key] = def.defaultValue
  })

  if (typeof window === 'undefined') return initial

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...initial, ...parsed }
    }
  } catch {
    // fallback
  }

  return initial
}

/**
 * Sauvegarde les paramètres dans le LocalStorage et déclenche l'événement global
 */
export function saveSystemParams(
  params: Record<string, boolean | string | number>
): void {
  if (typeof window === 'undefined') return
  try {
    safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(params))
    window.dispatchEvent(
      new CustomEvent('salges-system-params-changed', { detail: params })
    )
  } catch (err) {
    console.error('Erreur sauvegarde params:', err)
  }
}

/**
 * Récupère la liste des définitions filtrée par catégorie
 */
export function getParamDefsByCategory(category: ParamCategory): SystemParamDef[] {
  return ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === category)
}

