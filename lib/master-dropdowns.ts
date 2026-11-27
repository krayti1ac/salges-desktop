/**
 * SALGES ERP - Unified Master Dropdowns & Dynamic Resolvers
 * --------------------------------------------------------
 * المعيار الموحد لجميع القوائم المنسدلة في النظام:
 * 1. استقاء البيانات مباشرة من جداول المراجع المشتركة المتزامنة مع ملفات الخادم القرصية.
 * 2. التعرف الديناميكي (Dynamic Resolution) على الأسماء حتى عند تعديلها في شاشات التهيئة
 *    دون ترك أي قيمة قديمة أو التسبب في كسر الوثائق السابقة.
 * 3. حماية العمليات المحاسبية التاريخية: الأسعار والكميات التاريخية لا تمس،
 *    بينما أسماء المراجع تعرض بآخر تحديث لها في الواجهات.
 * 4. منع خطأ QuotaExceededError نهائياً في التخزين عبر SafeStorage.
 */

// 1. الوكالات والمستودعات (Agences & Dépôts)
export {
  getReceptionAgencies,
  getPurchaseAgencies,
  getOtherAgencies,
  getAllReceptionDepots,
  getTruckAgencies,
  getAllSystemAgencies,
  isAgencyForPurchases,
  isReceptionDepot,
  isChangeDepot,
  resolveDisplayAgency,
  saveAgenciesTableAsync,
  type AgenceRecord,
  type AgenceRoleType,
  isAgencyForSales,
  getSalesTourneeAgencies,
  getSalesTourneeAgencyNames,
  getTourneesFromAgencies,
  resolveDisplayTournee,
  type TourneeItemFromAgency,
} from '@/lib/user-agencies'

// 2. الموردون (Fournisseurs)
export {
  getPurchaseSuppliers,
  getSuppliersList,
  resolveDisplaySupplier,
  saveSuppliersListAsync,
  type SupplierRecord,
} from '@/lib/user-suppliers'

// 3. البائعون والمندوبون (Vendeurs - Source Unique : Table Utilisateur)
export {
  getVendeursList,
  getReceptionVendeurs,
  resolveDisplayVendeur,
  saveVendeursListAsync,
  type VendeurRecord,
  // Rétrocompatibilité totale : Les chauffeurs sont des vendeurs issus de la table utilisateur
  getReceptionChauffeurs,
  getChauffeursList,
  resolveDisplayChauffeur,
  type ChauffeurRecord,
} from '@/lib/user-chauffeurs'

// 4. الأغلفة والصناديق (Emballages T02)
export {
  getVisibleEmballages,
  getAllActivePackaging,
  getEmballagesTable,
  getEmballageByCode,
  getEmballageBySlot,
  getDefaultEmballageAbbreviation,
  getEmballageAbbreviation,
  findEmballageRecord,
  resolveEmballageDisplayAbbreviation,
  getConsigneEmballageSlots,
  computeEmballagePricing,
  getAvailableTvaRates,
  addCustomTvaRate,
  saveEmballagesTable,
  type EmballageRecord,
  type EmballageType,
  type EmballageTvaRegime,
  type ConsigneSlotKey,
  type FGeneralEmballageKey,
  type ConsigneSlotMeta,
} from '@/lib/user-emballages'

// 5. الأبناك والحسابات البنكية (Banques T06)
export {
  getActiveBanks,
  getBanksList,
  resolveDisplayBank,
  saveBanksListAsync,
  type BankRecord,
} from '@/lib/user-banks'

// 6. الصناديق والخزينة (Caisses)
export {
  getActiveCaisses,
  getCaissesList,
  resolveDisplayCaisse,
  saveCaissesListAsync,
  type CaisseRecord,
} from '@/lib/user-caisses'

// 7. قطاعات التوزيع (Secteurs T08)
export {
  getActiveSectors,
  getSectorsList,
  resolveDisplaySector,
  saveSectorsListAsync,
  type SectorRecord,
} from '@/lib/user-sectors'

// 8. الزبناء (Clients T07)
export {
  getActiveClients,
  getClientsList,
  resolveDisplayClient,
  saveClientsListAsync,
  type ClientRecord,
} from '@/lib/user-clients'

// 9. محرك التخزين الآمن المقاوم لامتلاء سعة المتصفح
export {
  safeLocalStorageSetItem,
  safeLocalStorageGetItem,
  safeLocalStorageRemoveItem,
} from '@/lib/safe-storage'

// 10. خدمة النسخ الاحتياطي الفوري والشامل لبيانات النظام
export {
  downloadSalgesBackup,
  restoreSalgesBackup,
} from '@/lib/salges-backup-service'

// 11. المصاريف، العمليات البنكية وطرق الأداء، الملاحظات والأعطاب، وأنواع الزبناء
export {
  getChargesList,
  getActiveCharges,
  saveChargesListAsync,
  type ChargeRecord,
} from '@/lib/user-charges'

export {
  getOpsBanqueList,
  getPaymentModesList,
  saveOpsBanqueAndModesAsync,
} from '@/lib/user-ops-banque'

export {
  getRemarquesList,
  getMotifsAvariesList,
  saveRemarquesAndAvariesAsync,
} from '@/lib/user-remarques'

export {
  getClientTypesList,
  getActiveClientTypes,
  saveClientTypesListAsync,
  resolveDisplayClientType,
  type ClientTypeRecord,
} from '@/lib/user-client-types'

