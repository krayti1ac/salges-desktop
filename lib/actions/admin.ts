/**
 * Explicit named barrel re-exporting all SALGES Desktop Admin Server Actions.
 *
 * Next.js 16 / Turbopack rule: Each domain module under `./admin/*-actions.ts`
 * carries its own top-level `'use server'` directive. This barrel intentionally
 * omits `'use server'` and uses explicit named re-exports (never `export *`).
 */

export type { SystemConfigRow, DocumentCounterRow } from './admin/shared-helpers'

export {
  getAdminDashboardStats,
  getSellersOverview,
  getRecentSales,
  getActiveTruckCount,
  getExpenseStats,
  getAdvancedReports,
} from './admin/dashboard-reports-actions'

export {
  getDepotInventory,
  getTruckInventoryForSeller,
  getStockMovements,
  receiveFactoryShipment,
  processTruckLoading,
  processTruckUnloading,
  adjustInventory,
  getTruckLoadingHistory,
  getSellerTodaySales,
  getAdminSales,
  getProductsForSelect,
  getProductsForAdmin,
  saveProduct,
  deleteProduct,
} from './admin/inventory-sales-actions'

export {
  getSellersForSelect,
  getSellersForAdmin,
  getSellerById,
  createSeller,
  updateSeller,
  getPdaPermissions,
  updatePdaPermissions,
  getUsersForAdmin,
} from './admin/users-sellers-actions'

export {
  validateSellerDailyCloture,
  getClientsForAdmin,
  getClientFinancialStatement,
  recordClientPayment,
  getChequesPortfolio,
  updateChequeStatus,
  getSellerCommissions,
  getCommissionModels,
  saveSellerCommission,
  deleteSellerCommission,
  copyCommissionsFromModel,
  getTreasuryMovements,
  getExpensesForAdmin,
  approveExpense,
  recordExpense,
} from './admin/clients-finance-actions'

export {
  getAdminPreOrders,
  updatePreOrderStatus,
  updatePreOrderItems,
  assignPreOrderTruck,
  createPreparationOrder,
  getAdminExchanges,
  getAdminReturns,
  createReturnFromDamaged,
  getAdminTransfers,
  approveTransfer,
} from './admin/orders-logistics-actions'

export {
  getAgenciesForSelect,
  getSectorsForAdmin,
  getAdminSectors,
  createSector,
  updateSector,
  deleteSector,
  moveClientsToSector,
  getAgenciesForAdmin,
  getAgencyById,
  updateAgency,
} from './admin/sectors-agencies-actions'

export {
  getAdminTarifs,
  updateTarifMaxDiscount,
  updateProductPrice,
  getObjectives,
  saveObjective,
  getObjectiveSummaries,
  getSystemConfig,
  saveSystemConfig,
  getDocumentCounters,
  saveDocumentCounters,
  getTarifRules,
  saveTarifRules,
  getAffectations,
  saveAffectations,
  saveQuickCreationList,
} from './admin/tarifs-settings-actions'
