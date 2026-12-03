/**
 * كتالوج مورد سنطرال دانون (Centrale Danone Supplier Catalog)
 * مطابق 100% لجدول [T02 Emballages] وكود VBA في النموذج [F32 Commandes Agence] و [F32 Rendus Agence]
 */
export type ConsignationType = 'aucun' | 'consignation' | 'deconsignation'

export type AccessEmballageCode = '100' | '200' | '600' | '250' | '251' | '252' | '253' | '335' | ''

export type AccessEmballageLabel =
  | 'Pack'
  | 'CASIER 24'
  | 'D40 HAUT'
  | 'C.PLF'
  | 'Casier Tetra'
  | 'PALETTE EN BOIS'
  | 'C. A LAIT'
  | 'AUTRE'

export interface T02EmballageRecord {
  slotIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7
  codeEmballage: AccessEmballageCode
  lookupCode?: AccessEmballageCode // الكود البديل في DLookUp مثل '600' للغلاف الثاني
  designation: AccessEmballageLabel
  prixEmballage: number           // السعر الرسمي في Form_BeforeUpdate (DH)
  prixEmballageAlt?: number       // السعر البديل في Texte239/Texte241/Texte242 (40 DH للغلاف 2)
  visibleInForm: boolean
}

/**
 * جدول الأغلفة الـ 7 الرسمي في MS Access (Form_BeforeUpdate صفحة 130)
 */
export const T02_EMBALLAGES_ACCESS: T02EmballageRecord[] = [
  {
    slotIndex: 1,
    codeEmballage: '100',
    designation: 'CASIER 24',
    prixEmballage: 24,
    visibleInForm: true,
  },
  {
    slotIndex: 2,
    codeEmballage: '200',
    lookupCode: '600',
    designation: 'D40 HAUT',
    prixEmballage: 48,
    prixEmballageAlt: 40,
    visibleInForm: true,
  },
  {
    slotIndex: 3,
    codeEmballage: '250',
    designation: 'C.PLF',
    prixEmballage: 32,
    visibleInForm: true,
  },
  {
    slotIndex: 4,
    codeEmballage: '251',
    designation: 'Casier Tetra',
    prixEmballage: 24,
    visibleInForm: true,
  },
  {
    slotIndex: 5,
    codeEmballage: '252',
    designation: 'PALETTE EN BOIS',
    prixEmballage: 200,
    visibleInForm: true,
  },
  {
    slotIndex: 6,
    codeEmballage: '253',
    designation: 'AUTRE',
    prixEmballage: 0,
    visibleInForm: false, // QteEmballage6 و PrixEmballage6 مخفيان (Visible: Faux)
  },
  {
    slotIndex: 7,
    codeEmballage: '335',
    designation: 'C. A LAIT',
    prixEmballage: 27,
    visibleInForm: true,
  },
]

export interface DanoneSupplierCatalogItem {
  codeInterne: string
  refUsine: string
  altRefUsine?: string
  designation: string
  puBrut: number
  codeEmballage: AccessEmballageCode
  emballageAccess: AccessEmballageLabel
  uniteEmb: number
  tva: boolean
  tauxTva: number          // 0 | 0.14 | 0.20 كما في استعلام R32 (صفحة 60)
  tauxRemiseUnitaire: number
  consignation: ConsignationType
  consignationValue: number // مطابق لـ PrixEmballage1..7
}

export const DANONE_SUPPLIER_CATALOG: DanoneSupplierCatalogItem[] = [
  {
    codeInterne: '1040',
    refUsine: 'C1187',
    altRefUsine: 'C1192',
    designation: 'SALIM 1L ENTIER',
    puBrut: 10.1,
    codeEmballage: '',
    emballageAccess: 'Pack',
    uniteEmb: 6,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 1.5655,
    consignation: 'aucun',
    consignationValue: 0,
  },
  {
    codeInterne: '1041',
    refUsine: 'C1192',
    designation: 'LAIT UHT ENTIER SALIM 1L SQUAR',
    puBrut: 10.1,
    codeEmballage: '',
    emballageAccess: 'Pack',
    uniteEmb: 6,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 1.5655,
    consignation: 'aucun',
    consignationValue: 0,
  },
  {
    codeInterne: '1010',
    refUsine: 'C1035',
    designation: 'LP SALIM ELO 47CL',
    puBrut: 3.7,
    codeEmballage: '100',
    emballageAccess: 'CASIER 24',
    uniteEmb: 24,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 24, // PrixEmballage1 = 24 DH
  },
  {
    codeInterne: '1011',
    refUsine: 'C1102',
    designation: 'LAIT DEMI-ECREME 200ML',
    puBrut: 2.25,
    codeEmballage: '251',
    emballageAccess: 'Casier Tetra',
    uniteEmb: 24,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 24, // PrixEmballage4 = 24 DH
  },
  {
    codeInterne: '1030',
    refUsine: 'C1005',
    designation: '1030 LAIT DE CROISSANCE  500ML',
    puBrut: 7.1,
    codeEmballage: '251',
    emballageAccess: 'Casier Tetra',
    uniteEmb: 24,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 24, // PrixEmballage4 = 24 DH
  },
  {
    codeInterne: '1022',
    refUsine: 'C1180',
    designation: 'CENTRALE JIBI *24',
    puBrut: 3.55,
    codeEmballage: '251',
    emballageAccess: 'Casier Tetra',
    uniteEmb: 24,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 24, // PrixEmballage4 = 24 DH
  },
  {
    codeInterne: '1050',
    refUsine: 'C1189',
    designation: 'SALIM 1/2L ENTIER',
    puBrut: 5.17,
    codeEmballage: '',
    emballageAccess: 'Pack',
    uniteEmb: 12,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0,
    consignation: 'aucun',
    consignationValue: 0,
  },
  {
    codeInterne: '0631',
    refUsine: 'C0631',
    designation: 'LAIT UHT ENTIER SALIM 1/2L',
    puBrut: 5.5,
    codeEmballage: '',
    emballageAccess: 'Pack',
    uniteEmb: 6,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0.8525,
    consignation: 'aucun',
    consignationValue: 0,
  },
  {
    codeInterne: '1003',
    refUsine: 'C1003',
    designation: 'DANONE ASSIL VANILLE 110G',
    puBrut: 1.8333,
    codeEmballage: '200',
    emballageAccess: 'D40 HAUT',
    uniteEmb: 96,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0.2649,
    consignation: 'consignation',
    consignationValue: 48,
  },
  {
    codeInterne: '1013',
    refUsine: 'C1013',
    designation: 'DANONE ASSIL BANANE 110G',
    puBrut: 1.8333,
    codeEmballage: '200',
    emballageAccess: 'D40 HAUT',
    uniteEmb: 96,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0.2649,
    consignation: 'consignation',
    consignationValue: 48,
  },
  {
    codeInterne: '1070',
    refUsine: 'C1267',
    designation: 'DANONE MAX 250G',
    puBrut: 3.47,
    codeEmballage: '200',
    emballageAccess: 'D40 HAUT',
    uniteEmb: 24,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 48, // PrixEmballage2 = 48 DH
  },
  {
    codeInterne: '1080',
    refUsine: 'C1223',
    designation: 'DANONE A BOIRE 170 G',
    puBrut: 3.05,
    codeEmballage: '200',
    emballageAccess: 'D40 HAUT',
    uniteEmb: 24,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 48, // PrixEmballage2 = 48 DH
  },
  {
    codeInterne: '1141',
    refUsine: 'C1463',
    designation: 'DANONE ASSIRI FRAISE 440G',
    puBrut: 5.2,
    codeEmballage: '250',
    emballageAccess: 'C.PLF',
    uniteEmb: 16,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 32, // PrixEmballage3 = 32 DH
  },
  {
    codeInterne: '1160',
    refUsine: 'C2001',
    designation: 'JAMILA GRENADINE 165G',
    puBrut: 2.2,
    codeEmballage: '100',
    emballageAccess: 'CASIER 24',
    uniteEmb: 24,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 24, // PrixEmballage1 = 24 DH
  },
  {
    codeInterne: '1230',
    refUsine: 'C1230',
    designation: 'ACTIVIA 110G',
    puBrut: 2.6,
    codeEmballage: '200',
    emballageAccess: 'D40 HAUT',
    uniteEmb: 24,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 48, // PrixEmballage2 = 48 DH
  },
  {
    codeInterne: '1270',
    refUsine: 'C1270',
    designation: 'BEURRE CL 2,5 Kg',
    puBrut: 220.0,
    codeEmballage: '',
    emballageAccess: 'Pack',
    uniteEmb: 4,
    tva: true,
    tauxTva: 0.14, // ضريبة الزبدة 14% (TVA14)
    tauxRemiseUnitaire: 0,
    consignation: 'aucun',
    consignationValue: 0,
  },
  {
    codeInterne: '1290',
    refUsine: 'C1290',
    designation: 'DANETTE CREME CHOC 80 G',
    puBrut: 2.2,
    codeEmballage: '250',
    emballageAccess: 'C.PLF',
    uniteEmb: 32,
    tva: true,
    tauxTva: 0.2,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 32, // PrixEmballage3 = 32 DH
  },
  {
    codeInterne: '1380',
    refUsine: 'C1380',
    designation: 'SALIM LBEN SACHET 440G',
    puBrut: 3.5,
    codeEmballage: '335',
    emballageAccess: 'C. A LAIT',
    uniteEmb: 24,
    tva: false,
    tauxTva: 0,
    tauxRemiseUnitaire: 0,
    consignation: 'consignation',
    consignationValue: 27, // PrixEmballage7 = 27 DH
  },
]
