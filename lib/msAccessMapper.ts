/**
 * MS ACCESS SMART COLUMN MAPPER & ALIAS RESOLVER
 * Resolves column naming discrepancies between legacy MS Access databases (.accdb, .mdb)
 * and SALGES data models.
 * 
 * Supports French, Arabic, English, and common database naming conventions.
 */

// Helper to normalize strings for comparison (lowercase, strip special chars)
export function normalizeColumnKey(key: string): string {
  return String(key || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^a-z0-9\u0600-\u06FF]/g, '') // keep letters, numbers, arabic chars
}

// Universal lookup for any row object given a list of candidate aliases
export function extractField<T = any>(row: Record<string, any>, aliases: string[], defaultValue: T): T {
  if (!row || typeof row !== 'object') return defaultValue

  // 1. Direct key match
  for (const alias of aliases) {
    if (alias in row && row[alias] !== undefined && row[alias] !== null && row[alias] !== '') {
      return row[alias] as T
    }
  }

  // 2. Normalized key match
  const rowKeys = Object.keys(row)
  const normalizedMap = new Map<string, string>()
  for (const rk of rowKeys) {
    normalizedMap.set(normalizeColumnKey(rk), rk)
  }

  for (const alias of aliases) {
    const normAlias = normalizeColumnKey(alias)
    if (normalizedMap.has(normAlias)) {
      const originalKey = normalizedMap.get(normAlias)!
      const val = row[originalKey]
      if (val !== undefined && val !== null && val !== '') {
        return val as T
      }
    }
  }

  return defaultValue
}

/* =========================================================================
 * 1. ARTICLE / PRODUCT ALIASES
 * ========================================================================= */
export const ARTICLE_ALIASES = {
  ref: [
    'ref', 'reference', 'code_article', 'codeart', 'code_art', 'code', 'id_article',
    'idarticle', 'codeproduit', 'code_produit', 'article_id', 'code_mat', 'ref_art',
    'code_frns', 'codefrns', 'code_fournisseur', 'codefournisseur', 'code_frn', 'codefrn',
    'ref_usine', 'ref_fournisseur', 'ref_frns', 'c_frns', 'كود المورد', 'كود_المورد', 'رمز المورد',
    'كود المادة', 'رمز المادة', 'المرجع', 'كود المنتوج'
  ],
  num: [
    'num', 'numero', 'n', 'no', 'num_ordre', 'ordre', 'tri', 'rang', 'position', 'seq', 'sequence',
    'رقم', 'ترتيب', 'الرقم الترتيبي'
  ],
  nom: [
    'nom', 'designation', 'libelle', 'nom_article', 'designation_article', 'libelle_article',
    'nomproduit', 'nom_produit', 'description', 'libellé', 'intitule',
    'اسم المادة', 'التعيين', 'اسم المنتوج', 'البيان'
  ],
  nomFacture: [
    'nomfacture', 'nom_facture', 'designation_facture', 'libelle_facture', 'nom_fact', 'lib_fact',
    'اسم الفاتورة'
  ],
  posName: [
    'posname', 'pos_name', 'nom_pos', 'nom_arabe', 'nom_mobile', 'libelle_mobile',
    'اسم الجوال', 'اسم البوس'
  ],
  un: [
    'un', 'unite', 'unite_mesure', 'unite_vente', 'u', 'mesure', 'cond',
    'الوحدة', 'وحدة البيع'
  ],
  prixVente: [
    'prixvente', 'prix_vente', 'pu_vente', 'pu', 'prix_unitaire', 'pv', 'prix', 'tarif',
    'prix_detail', 'pv_ht', 'pv_ttc', 'pu_ht', 'pu_ttc', 'prix_de_vente',
    'سعر البيع', 'ثمن البيع', 'السعر', 'ثمن'
  ],
  prixVente2: ['prixvente2', 'prix_vente_2', 'pv2', 'tarif2', 'prix_gros', 'pu_gros'],
  prixVente3: ['prixvente3', 'prix_vente_3', 'pv3', 'tarif3', 'prix_demi_gros'],
  prixVente4: ['prixvente4', 'prix_vente_4', 'pv4', 'tarif4'],
  pMin: [
    'pmin', 'p_min', 'prix_min', 'prix_minimum', 'prix_plancher', 'pv_min',
    'السعر الأدنى', 'الحد الأدنى للسعر'
  ],
  pa: [
    'pa', 'prixachat', 'prix_achat', 'pu_achat', 'cout_achat', 'p_achat', 'pa_ht', 'pa_ttc',
    'سعر الشراء', 'ثمن الشراء'
  ],
  pmp: ['pmp', 'cmp', 'cout_moyen_pondere', 'prix_moyen_pondere', 'cout_moyen'],
  stock: [
    'stock', 'qte_stock', 'stock_actuel', 'stock_reel', 'stock_magasin', 'qte_dispo',
    'quantite_stock', 'solde_stock', 'stk', 'quantite_en_stock',
    'المخزون', 'الستوك', 'الكمية المتوفرة', 'كمية المخزن'
  ],
  stockMin: ['stockmin', 'stock_min', 'seuil_alerte', 'stock_minimum', 'alerte_stock', 'الحد الأدنى للمخزون'],
  colisage: [
    'colisage', 'conditionnement', 'qte_colis', 'pcb', 'cdt', 'pack', 'unites_par_carton',
    'التعبئة', 'عدد الوحدات في الكرتون'
  ],
  sousColisage: ['sous_colisage', 'souscolisage', 'sub_pack', 's_colis'],
  codeBarre: [
    'codebarre', 'code_barre', 'code_a_barre', 'gencode', 'ean', 'ean13', 'code_ean', 'barcode',
    'الباركود', 'رمز الباركود'
  ],
  famille: ['famille', 'categorie', 'rayon', 'groupe', 'classe', 'rubrique', 'الفئة', 'العائلة'],
  marque: ['marque', 'brand', 'fabricant', 'fournisseur', 'societe', 'الشركة', 'العلامة'],
  tva: ['tva', 'taux_tva', 'tva_taux', 'taxe', 'الضريبة'],
  marge2: ['marge2', 'marge', 'taux_marge', 'marge_pourcent'],
  isService: ['service', 'is_service', 'prestation'],
  isMobile: ['ismobile', 'is_mobile', 'disponible_mobile', 'mobile', 'synchro_mobile'],
  activer: ['activer', 'actif', 'active', 'bloque', 'disponible', 'نشط']
}

/* =========================================================================
 * 2. CLIENT ALIASES
 * ========================================================================= */
export const CLIENT_ALIASES = {
  code: [
    'code', 'code_client', 'codeclient', 'codecl', 'id_client', 'idclient', 'num_client', 'client_id',
    'كود العميل', 'رمز الزبون', 'كود الزبون'
  ],
  nom: [
    'nom', 'nom_client', 'raison_sociale', 'client', 'designation', 'intitule', 'nom_prenom',
    'اسم العميل', 'اسم الزبون', 'المحل'
  ],
  tel: [
    'tel', 'telephone', 'gsm', 'mobile', 'phone', 'contact_tel', 'num_tel',
    'الهاتف', 'رقم الهاتف', 'الجوال'
  ],
  adresse: ['adresse', 'adr', 'localisation', 'rue', 'adresse_client', 'العنوان'],
  ville: ['ville', 'localite', 'city', 'commune', 'المدينة'],
  secteur: ['secteur', 'zone', 'route', 'tournee', 'circuit', 'المسار', 'المنطقة', 'القطاع'],
  ice: ['ice', 'identifiant_commun_entreprise', 'rc', 'if', 'patente', 'رقم التعريف الموحد'],
  typePrix: ['typeprix', 'type_prix', 'categorie_tarif', 'code_tarif', 'tarif_id', 'نوع التسعير', 'الصنف'],
  solde: ['solde', 'solde_actuel', 'credit', 'reste', 'debit', 'رصيد', 'الدين', 'الباقي'],
  plafond: ['plafond', 'plafond_credit', 'limite_credit', 'max_credit', 'سقف الدين']
}

/* =========================================================================
 * 3. CASIER / EMBALLAGE (CRATES) ALIASES
 * ========================================================================= */
export const CASIER_ALIASES = {
  id: ['id', 'num_casier', 'code_emballage'],
  client: ['client', 'code_client', 'nom_client', 'destinataire'],
  chauffeur: ['chauffeur', 'vendeur', 'livreur', 'camion', 'matricule'],
  date: ['date', 'date_mvt', 'date_sortie', 'date_retour'],
  casiersSortis: ['casiers_sortis', 'sortie', 'qte_sortie', 'pris', 'chargement'],
  casiersRendus: ['casiers_rendus', 'retour', 'qte_retour', 'rendu', 'decharge'],
  soldeCasiers: ['solde_casiers', 'solde', 'reste', 'dette_emballage']
}

/* =========================================================================
 * 4. MAPPER HELPER FUNCTIONS
 * ========================================================================= */

/**
 * Maps a single raw MS Access row into a standard SALGES ArticleItem
 */
export function mapAccessArticleRow(row: Record<string, any>, idx: number) {
  const ref = String(extractField(row, ARTICLE_ALIASES.ref, `C${idx + 1000}`))
  const numVal = String(extractField(row, ARTICLE_ALIASES.num, idx + 1000))
  const nom = String(extractField(row, ARTICLE_ALIASES.nom, `Article ${ref}`))
  const nomFacture = String(extractField(row, ARTICLE_ALIASES.nomFacture, nom))
  const posName = String(extractField(row, ARTICLE_ALIASES.posName, ''))
  const un = String(extractField(row, ARTICLE_ALIASES.un, ''))
  const prixVente = Number(extractField(row, ARTICLE_ALIASES.prixVente, 0)) || 0
  const prixVente2 = Number(extractField(row, ARTICLE_ALIASES.prixVente2, 0)) || undefined
  const prixVente3 = Number(extractField(row, ARTICLE_ALIASES.prixVente3, 0)) || undefined
  const prixVente4 = Number(extractField(row, ARTICLE_ALIASES.prixVente4, 0)) || undefined
  const pMin = Number(extractField(row, ARTICLE_ALIASES.pMin, 0)) || undefined
  const pa = Number(extractField(row, ARTICLE_ALIASES.pa, 0)) || 0
  const pmp = Number(extractField(row, ARTICLE_ALIASES.pmp, pa)) || pa
  const stock = Number(extractField(row, ARTICLE_ALIASES.stock, 0)) || 0
  const stockMin = Number(extractField(row, ARTICLE_ALIASES.stockMin, 20)) || 20
  const colisage = Number(extractField(row, ARTICLE_ALIASES.colisage, 24)) || 24
  const sousColisage = Number(extractField(row, ARTICLE_ALIASES.sousColisage, 1)) || 1
  const codeBarre = String(extractField(row, ARTICLE_ALIASES.codeBarre, ''))
  const famille = String(extractField(row, ARTICLE_ALIASES.famille, 'LAIT'))
  const marque = String(extractField(row, ARTICLE_ALIASES.marque, 'LP'))
  const tva = Number(extractField(row, ARTICLE_ALIASES.tva, 0)) || 0
  const marge2 = Number(extractField(row, ARTICLE_ALIASES.marge2, 0)) || 0
  const isService = String(extractField(row, ARTICLE_ALIASES.isService, 'false')).toLowerCase() === 'true'
  const disponibleMobile = String(extractField(row, ARTICLE_ALIASES.isMobile, 'true')).toLowerCase() !== 'false'
  const activer = String(extractField(row, ARTICLE_ALIASES.activer, 'true')).toLowerCase() !== 'false'

  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + idx),
    ref,
    num: numVal,
    ordre: parseFloat(numVal) || idx + 1000,
    nom,
    nomFacture,
    posName,
    un,
    prixVente,
    prixVentePOS: prixVente,
    prixVente2,
    prixVente3,
    prixVente4,
    pMin,
    pa,
    pmp,
    stock,
    stockMin,
    gererStock: true,
    alerter: true,
    colisage,
    sousColisage,
    codeBarre,
    famille,
    marque,
    tva,
    marge2,
    isService,
    disponibleMobile,
    activer,
  }
}

/**
 * يطابق الاستعلامات الـ 6 لتعيين البائع تلقائياً حسب القطاع في CONTROL VENTES.accdb:
 * R_ClientsADM (154), R_ClientsAfkir (155), R_ClientsGors (156),
 * R_ClientsLKL (157), R_ClientsZEG (158), R_Mdf_Hors_Services (161)
 */
export function resolveSellerBySectorAccessRules(
  secteurRaw: string,
  currentVendeur?: string
): string {
  const secteur = String(secteurRaw || '').trim()
  const secteurUpper = secteur.toUpperCase()
  let vendeur = String(currentVendeur || '').trim()

  if (secteurUpper.startsWith('ADM')) {
    vendeur = 'Gros_ADM'
  } else if (
    secteurUpper === 'ZRIF KASSITA' ||
    secteur.includes('DRIss:ميضار') ||
    secteur.includes('ميضار')
  ) {
    vendeur = 'Afkir'
  } else if (secteurUpper.startsWith('LKL')) {
    vendeur = 'Gros_LKL'
  } else if (secteurUpper.startsWith('ZEG')) {
    vendeur = 'Gros_ZEG'
  } else if (
    secteurUpper === 'DÉPOT NADOR' ||
    secteurUpper === 'DEPOT NADOR' ||
    secteur.includes('مفقودة') ||
    secteur.includes('محكمة')
  ) {
    vendeur = 'mdf_Hors_Service'
  }

  if (!vendeur || vendeur.toLowerCase() === 'mdf') {
    vendeur = 'Gros'
  }

  return vendeur
}

/**
 * Maps a single raw MS Access / Excel row into a standard SALGES ClientRow
 * المطابق لـ R_Client_add, R_Clients_mis, mdf_Avoir_Autres, و F_Clients
 */
export function mapAccessClientRow(row: Record<string, any>, idx: number) {
  const code = String(extractField(row, CLIENT_ALIASES.code, `CL${idx + 100}`)).trim()
  const nom = String(extractField(row, CLIENT_ALIASES.nom, `Client ${code}`)).trim()
  const tel = String(extractField(row, CLIENT_ALIASES.tel, '')).trim()
  const adresse = String(extractField(row, CLIENT_ALIASES.adresse, '')).trim()
  const ville = String(extractField(row, CLIENT_ALIASES.ville, 'Nador')).trim()
  const secteur = String(extractField(row, CLIENT_ALIASES.secteur, 'ART.N')).trim()
  const ice = String(extractField(row, CLIENT_ALIASES.ice, '')).trim()
  const ifCode = String(extractField(row, ['_if', 'if', 'identifiant_fiscal'], '')).trim()
  const prixType = String(extractField(row, CLIENT_ALIASES.typePrix, '1'))
  const solde = Number(extractField(row, CLIENT_ALIASES.solde, 0)) || 0
  const plafond = Number(extractField(row, CLIENT_ALIASES.plafond, 5000)) || 5000

  // 1. استخراج كود الثلاجة: Trim(IIf([ICE]=" ",[_IF],[ICE])) (R_Client_add & R_Clients_mis)
  const rawCodeMdf = String(extractField(row, ['codemdf', 'code_mdf'], '')).trim()
  const codeMdf = rawCodeMdf || (ice !== '' ? ice : ifCode)

  // 2. قراءة أيام الزيارة السبعة وحساب Frequance = Abs(lundi+...+Dimanche)
  const lundi = Boolean(extractField(row, ['lundi'], false))
  const mardi = Boolean(extractField(row, ['mardi'], false))
  const mercredi = Boolean(extractField(row, ['mercredi'], false))
  const jeudi = Boolean(extractField(row, ['jeudi'], false))
  const vendredi = Boolean(extractField(row, ['vendredi'], false))
  const samedi = Boolean(extractField(row, ['samedi'], false))
  const dimanche = Boolean(extractField(row, ['dimanche'], false))

  const frequance =
    (lundi ? 1 : 0) +
    (mardi ? 1 : 0) +
    (mercredi ? 1 : 0) +
    (jeudi ? 1 : 0) +
    (vendredi ? 1 : 0) +
    (samedi ? 1 : 0) +
    (dimanche ? 1 : 0)

  // 3. تعيين البائع وفق قواعد القطاعات في CONTROL VENTES.accdb
  const rawVendeur = String(
    extractField(row, ['vendeur', 'agence_vendeur', 'commerciale'], '105: SAID KENCHOUR')
  )
  const vendeur = resolveSellerBySectorAccessRules(secteur, rawVendeur)

  // 4. الإحداثيات الجغرافية وتاريخ آخر زيارة وآخر إصلاح ثلاجة
  const xLatitude = Number(
    String(extractField(row, ['xlatitude', 'lat', 'latitude', 'x'], 0)).replace(',', '.')
  ) || 0
  const yLatitude = Number(
    String(extractField(row, ['ylatitude', 'lng', 'longitude', 'y'], 0)).replace(',', '.')
  ) || 0
  const gpsAlternatif = String(extractField(row, ['gpsalternatif', 'gpsalternatiff', 'localisation'], ''))
  const dernierVisite = String(extractField(row, ['derniervisite', 'maxdedate', 'last_visit_at'], ''))
  const dernierReparation = String(extractField(row, ['dernierreparation', 'datereparation'], ''))

  // 5. تقييم استحقاق الثلاجة (mdf_Avoir_Autres) وحالة العقد (mdf_Contrat non rendu)
  const adrLower = adresse.toLowerCase()
  const nomLower = nom.toLowerCase()
  const isEligibleForNewMdf =
    adrLower.includes('mdf_dmd') ||
    adrLower.includes('dmd_mdf') ||
    (!nomLower.includes('evr') &&
      !nomLower.includes('ugur') &&
      (nom.startsWith('*') || nom.startsWith('@')) &&
      frequance > 2)

  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + idx),
    code,
    qrCode: String(extractField(row, ['qrcode', 'qr_code'], code)),
    nom,
    prixType,
    tel,
    adresse,
    ville,
    commerciale: vendeur,
    vendeur,
    ice,
    ifCode,
    codeMdf,
    email: String(extractField(row, ['email', 'mail'], '')),
    plafond,
    cin: String(extractField(row, ['cin'], '')),
    soldePoint: Number(extractField(row, ['soldepoint'], 0)) || 0,
    secteur,
    clientDefaultPOS: Boolean(extractField(row, ['clientcaisse'], false)),
    clientComptant: Boolean(extractField(row, ['clientcomptant'], false)),
    echeanceJours: Number(extractField(row, ['jecheance'], 90)) || 90,
    clientPlafonner: Boolean(extractField(row, ['plafoner'], true)),
    desactRestrictionsGPS: false,
    solde,
    bloquer: false,
    fidelite: false,
    actif: !nomLower.includes('xx') && code !== '999',
    dateCreation: String(extractField(row, ['datecreation'], new Date().toISOString().split('T')[0])),
    selected: false,
    // حقول التتبع والتقييم المحدثة من CONTROL VENTES.accdb
    lundi,
    mardi,
    mercredi,
    jeudi,
    vendredi,
    samedi,
    dimanche,
    frequance,
    xLatitude,
    yLatitude,
    gpsAlternatif,
    dernierVisite,
    dernierReparation,
    isEligibleForNewMdf,
  }
}

/* =========================================================================
 * 5. T32 RECEPTIONS ENTETES & DETAILS ALIASES (appCom2032.mdb / BDCOM.mdb)
 * ========================================================================= */
export const RECEPTION_ENTETE_ALIASES = {
  nCommande: ['ncommande', 'n_commande', 'bon_reception', 'n_bon_reception', 'num_commande'],
  typeCommande: ['typecommande', 'type_commande'],
  codeFournisseur: ['codefournisseur', 'code_fournisseur', 'fournisseur'],
  dateCommande: ['datecommande', 'date_commande', 'date_achat', 'date'],
  codeChauffeur: ['codechauffeur', 'code_chauffeur', 'chauffeur'],
  codeVehicule: ['codevehicule', 'code_vehicule', 'vehicule', 'camion'],
  nFacture: ['nfacture', 'n_facture', 'num_facture'],
  mntFacture: ['mntfacture', 'mnt_facture', 'montant_facture'],
  mntRemise: ['mntremise', 'mnt_remise', 'montant_remise'],
  valider: ['valider', 'valid', 'valide'],
  totalNet: ['totalnet', 'total_net'],
  remise: ['remise'],
  totalValeur: ['totalvaleur', 'total_valeur'],
  promosT: ['promost', 'promos_t'],
}

export const RECEPTION_DETAIL_ALIASES = {
  nCommande: ['ncommande', 'n_commande'],
  codeArticle: ['codearticle', 'code_article', 'article'],
  qteCommandee: ['qtecommandee', 'qte_commandee', 'qteemb', 'qte_emb'],
  prixUnitaireC: ['prixunitairec', 'prix_unitaire_c', 'pu_achat', 'prix_unitaire'],
  tauxRemise: ['tauxremise', 'taux_remise', 'remise_unitaire'],
  tva: ['tva', 'taux_tva'],
  codeEmballage: ['codeemballage', 'code_emballage', 'emballage'],
  uniteEmballage: ['uniteemballage', 'unite_emballage', 'unite_emb'],
  qteTotal: ['qtetotal', 'qte_total'],
  qtesupp: ['qtesupp', 'qte_supp', 'manque'],
  rRecup: ['rrecup', 'r_recup'],
  rComer: ['rcomer', 'r_comer'],
  rTeche: ['rteche', 'r_teche', 'r_tech'],
  totRend: ['totrend', 'tot_rend'],
  vTotRend: ['vtotrend', 'v_tot_rend'],
  prixUnitaireVente: ['prixunitairevente', 'prix_unitaire_vente', 'pu_vente'],
}

export function mapAccessReceptionEnteteRow(row: Record<string, any>) {
  return {
    NCommande: String(extractField(row, RECEPTION_ENTETE_ALIASES.nCommande, '')),
    TypeCommande: 'R' as const,
    Codefournisseur: String(extractField(row, RECEPTION_ENTETE_ALIASES.codeFournisseur, 'Centrale laitiére')),
    Datecommande: String(extractField(row, RECEPTION_ENTETE_ALIASES.dateCommande, new Date().toISOString().split('T')[0])),
    CodeChauffeur: String(extractField(row, RECEPTION_ENTETE_ALIASES.codeChauffeur, '1000')),
    CodeVehicule: String(extractField(row, RECEPTION_ENTETE_ALIASES.codeVehicule, '')),
    CodeEmballage1: String(extractField(row, ['codeemballage1'], '100')),
    PrixEmballage1: Number(extractField(row, ['prixemballage1'], 24)) || 24,
    QteEmballage1: Number(extractField(row, ['qteemballage1'], 0)) || 0,
    CodeEmballage2: String(extractField(row, ['codeemballage2'], '200')),
    PrixEmballage2: Number(extractField(row, ['prixemballage2'], 48)) || 48,
    QteEmballage2: Number(extractField(row, ['qteemballage2'], 0)) || 0,
    CodeEmballage3: String(extractField(row, ['codeemballage3'], '250')),
    PrixEmballage3: Number(extractField(row, ['prixemballage3'], 32)) || 32,
    QteEmballage3: Number(extractField(row, ['qteemballage3'], 0)) || 0,
    CodeEmballage4: String(extractField(row, ['codeemballage4'], '251')),
    PrixEmballage4: Number(extractField(row, ['prixemballage4'], 24)) || 24,
    QteEmballage4: Number(extractField(row, ['qteemballage4'], 0)) || 0,
    CodeEmballage5: String(extractField(row, ['codeemballage5'], '252')),
    PrixEmballage5: Number(extractField(row, ['prixemballage5'], 200)) || 200,
    QteEmballage5: Number(extractField(row, ['qteemballage5'], 0)) || 0,
    CodeEmballage6: String(extractField(row, ['codeemballage6'], '253')),
    PrixEmballage6: Number(extractField(row, ['prixemballage6'], 0)) || 0,
    QteEmballage6: Number(extractField(row, ['qteemballage6'], 0)) || 0,
    CodeEmballage7: String(extractField(row, ['codeemballage7'], '335')),
    PrixEmballage7: Number(extractField(row, ['prixemballage7'], 27)) || 27,
    QteEmballage7: Number(extractField(row, ['qteemballage7'], 0)) || 0,
    QteEmballageR1: Number(extractField(row, ['qteemballager1'], 0)) || 0,
    QteEmballageR2: Number(extractField(row, ['qteemballager2'], 0)) || 0,
    QteEmballageR3: Number(extractField(row, ['qteemballager3'], 0)) || 0,
    QteEmballageR4: Number(extractField(row, ['qteemballager4'], 0)) || 0,
    QteEmballageR5: Number(extractField(row, ['qteemballager5'], 0)) || 0,
    QteEmballageR6: Number(extractField(row, ['qteemballager6'], 0)) || 0,
    QteEmballageR7: Number(extractField(row, ['qteemballager7'], 0)) || 0,
    QteEmballageM1: Number(extractField(row, ['qteemballagem1'], 0)) || 0,
    QteEmballageM2: Number(extractField(row, ['qteemballagem2'], 0)) || 0,
    QteEmballageM3: Number(extractField(row, ['qteemballagem3'], 0)) || 0,
    QteEmballageM4: Number(extractField(row, ['qteemballagem4'], 0)) || 0,
    QteEmballageM5: Number(extractField(row, ['qteemballagem5'], 0)) || 0,
    QteEmballageM6: Number(extractField(row, ['qteemballagem6'], 0)) || 0,
    QteEmballageM7: Number(extractField(row, ['qteemballagem7'], 0)) || 0,
    Mntfacture: Number(extractField(row, RECEPTION_ENTETE_ALIASES.mntFacture, 0)) || 0,
    Valider: Boolean(extractField(row, RECEPTION_ENTETE_ALIASES.valider, false)),
    Mntremise: Number(extractField(row, RECEPTION_ENTETE_ALIASES.mntRemise, 0)) || 0,
    TVAA: Number(extractField(row, ['tvaa'], 0)) || 0,
    TauxRemiseT: Number(extractField(row, ['tauxremiset'], 0)) || 0,
    TauxRemiseHT: Number(extractField(row, ['tauxremiseht'], 0)) || 0,
    TauxRemiseTva: Number(extractField(row, ['tauxremisetva'], 0)) || 0,
    TotalNet: Number(extractField(row, RECEPTION_ENTETE_ALIASES.totalNet, 0)) || 0,
    Remise: Number(extractField(row, RECEPTION_ENTETE_ALIASES.remise, 0)) || 0,
    TotalValeur: Number(extractField(row, RECEPTION_ENTETE_ALIASES.totalValeur, 0)) || 0,
    NFACTURE: String(extractField(row, RECEPTION_ENTETE_ALIASES.nFacture, '')),
    PromosT: Number(extractField(row, RECEPTION_ENTETE_ALIASES.promosT, 0)) || 0,
  }
}

export function mapAccessReceptionDetailRow(row: Record<string, any>) {
  const qteCommandee = Number(extractField(row, RECEPTION_DETAIL_ALIASES.qteCommandee, 0)) || 0
  const uniteEmballage = Number(extractField(row, RECEPTION_DETAIL_ALIASES.uniteEmballage, 1)) || 1
  const qtesupp = Number(extractField(row, RECEPTION_DETAIL_ALIASES.qtesupp, 0)) || 0
  const defaultQteTotal = qteCommandee * uniteEmballage + qtesupp
  const qteTotal = Number(extractField(row, RECEPTION_DETAIL_ALIASES.qteTotal, defaultQteTotal)) || defaultQteTotal

  const rRecup = Number(extractField(row, RECEPTION_DETAIL_ALIASES.rRecup, 0)) || 0
  const rComer = Number(extractField(row, RECEPTION_DETAIL_ALIASES.rComer, 0)) || 0
  const rTeche = Number(extractField(row, RECEPTION_DETAIL_ALIASES.rTeche, 0)) || 0
  const defaultTotRend = rRecup + rComer + rTeche
  const totRend = Number(extractField(row, RECEPTION_DETAIL_ALIASES.totRend, defaultTotRend)) || defaultTotRend

  return {
    NCommande: String(extractField(row, RECEPTION_DETAIL_ALIASES.nCommande, '')),
    CodeArticle: String(extractField(row, RECEPTION_DETAIL_ALIASES.codeArticle, '')),
    QteCommandee: qteCommandee,
    PrixUnitaireC: Number(extractField(row, RECEPTION_DETAIL_ALIASES.prixUnitaireC, 0)) || 0,
    TauxRemise: Number(extractField(row, RECEPTION_DETAIL_ALIASES.tauxRemise, 0)) || 0,
    Tva: Number(extractField(row, RECEPTION_DETAIL_ALIASES.tva, 0)) || 0,
    CodeEmballage: String(extractField(row, RECEPTION_DETAIL_ALIASES.codeEmballage, '100')),
    UniteEmballage: uniteEmballage,
    QteTotal: qteTotal,
    qtesupp,
    RRecup: rRecup,
    RComer: rComer,
    RTeche: rTeche,
    TotRend: totRend,
    VTotRend: Number(extractField(row, RECEPTION_DETAIL_ALIASES.vTotRend, 0)) || 0,
    PrixUnitaireVente: Number(extractField(row, RECEPTION_DETAIL_ALIASES.prixUnitaireVente, 0)) || 0,
  }
}


