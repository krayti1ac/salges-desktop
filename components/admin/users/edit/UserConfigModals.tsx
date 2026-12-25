'use client'

import React from 'react'
import { Save } from 'lucide-react'
import { formatUserClientTypeNom } from '@/lib/users/user-edit-utils'

import type { useUserEditController } from '@/hooks/useUserEditController'

export interface UserConfigModalsProps {
  controller: ReturnType<typeof useUserEditController>
}

function ModalChromeTitlebar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
      <span className="font-bold text-slate-800 text-xs tracking-wide">{title}</span>
      <div className="flex items-center space-x-1">
        <button
          type="button"
          onClick={onClose}
          className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
        >
          _
        </button>
        <button
          type="button"
          className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
        >
          □
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
        >
          ✕
        </button>
      </div>
    </div>
  )
}

export const UserConfigModals = React.memo(function UserConfigModals({
  controller,
}: UserConfigModalsProps) {
  const {
    selectedUser,
    isAr,
    liveFamilyOptions,
    showQuotaCommandesModal,
    closeQuotaCommandesModal: onCloseQuotaCommandesModal,
    quotaCmdsList,
    selectedCmdsFamily,
    setSelectedCmdsFamily: onSelectedCmdsFamilyChange,
    selectedCmdRowIdx,
    setSelectedCmdRowIdx: onSelectedCmdRowIdxChange,
    handleLoadAllCmdArticles: onLoadAllCmdArticles,
    handleLoadCmdFamily: onLoadCmdFamily,
    handleUpdateQuotaCommandeRow: onUpdateQuotaCommandeRow,
    handleSaveQuotaCommandes: onSaveQuotaCommandes,
    handleResetQuotaCommandes: onResetQuotaCommandes,
    showUsersQuotasModal,
    closeUsersQuotasModal: onCloseUsersQuotasModal,
    quotaArticles,
    selectedQuotaFamily,
    setSelectedQuotaFamily: onSelectedQuotaFamilyChange,
    selectedQuotaArticleIdx,
    setSelectedQuotaArticleIdx: onSelectedQuotaArticleIdxChange,
    handleLoadAllArticles: onLoadAllArticles,
    handleLoadFamily: onLoadFamily,
    handleSaveUsersQuotas: onSaveUsersQuotas,
    showUsersClientTypesModal,
    closeUsersClientTypesModal: onCloseUsersClientTypesModal,
    usersClientTypes,
    selectedClientTypeIdx,
    setSelectedClientTypeIdx: onSelectedClientTypeIdxChange,
    toggleClientTypeAuth: onToggleClientTypeAuth,
    handleSaveUsersClientTypes: onSaveUsersClientTypes,
    showUsersBanquesModal,
    closeUsersBanquesModal: onCloseUsersBanquesModal,
    usersBanques,
    toggleBanqueAuth: onToggleBanqueAuth,
    handleSaveUsersBanques: onSaveUsersBanques,
    showUsersCaissesModal,
    closeUsersCaissesModal: onCloseUsersCaissesModal,
    usersCaisses,
    selectedCaisseIdx,
    setSelectedCaisseIdx: onSelectedCaisseIdxChange,
    handleUpdateCaisseField: onUpdateCaisseField,
    handleSaveUsersCaisses: onSaveUsersCaisses,
  } = controller
  return (
    <>
      {/* 1. MODAL: Quota Commandes */}
      {showQuotaCommandesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[840px] h-[min(580px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            <ModalChromeTitlebar
              title={`Quota Commandes ==> ${selectedUser}`}
              onClose={onCloseQuotaCommandesModal}
            />

            <div className="p-3 bg-[#eef4f9] border-b border-[#cbd5e1] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLoadAllCmdArticles}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger tous les articles
              </button>
              <button
                type="button"
                onClick={onLoadCmdFamily}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger cette famille
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs font-semibold text-slate-700">Famille:</span>
                <select
                  value={selectedCmdsFamily}
                  onChange={(e) => onSelectedCmdsFamilyChange(e.target.value)}
                  className="w-48 h-7 px-2 border border-[#8faec7] bg-white rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0284c7]"
                >
                  <option value="">(Toutes les familles)</option>
                  {liveFamilyOptions.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-auto win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[260px]">
                        Article
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Quota
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Consommé
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[90px]">
                        Reste
                      </th>
                      <th className="px-3 py-1.5 text-left font-semibold min-w-[100px]">
                        Erreur
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotaCmdsList.length === 0 ? (
                      <tr className="bg-white">
                        <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] font-bold text-slate-500 text-sm">
                          *
                        </td>
                        <td
                          className="px-3 py-2 border-r border-[#cbd5e1] text-slate-400 italic"
                          colSpan={4}
                        >
                          Cliquez sur &quot;Charger tous les articles&quot; ou &quot;Charger cette
                          famille&quot; pour définir les quotas
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className="w-4 h-4 inline-block border border-slate-300 rounded-2xs bg-slate-100 shadow-2xs"></span>
                        </td>
                      </tr>
                    ) : (
                      quotaCmdsList.map((item, idx) => {
                        const isSelected = selectedCmdRowIdx === idx
                        return (
                          <tr
                            key={item.id}
                            onClick={() => onSelectedCmdRowIdxChange(idx)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#dcebfa] text-slate-900 font-medium'
                                : 'hover:bg-[#f0f7fd] text-slate-800'
                            }`}
                          >
                            <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-sky-800 text-[10px]">
                              {isSelected ? '▶' : ''}
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans font-bold">
                              {item.nom}
                            </td>
                            <td className="px-2 py-1 border-r border-[#cbd5e1] text-center">
                              <input
                                type="text"
                                value={item.quota}
                                onChange={(e) => onUpdateQuotaCommandeRow(idx, e.target.value)}
                                className="w-20 px-1 py-0.5 border border-slate-300 focus:border-[#0284c7] focus:bg-white rounded-xs text-xs font-mono text-center font-bold outline-none"
                              />
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] text-center font-mono font-bold text-slate-600">
                              {item.consomme}
                            </td>
                            <td className="px-3 py-1.5 border-r border-[#cbd5e1] text-center font-mono font-bold text-emerald-700">
                              {item.reste}
                            </td>
                            <td className="px-3 py-1.5 text-slate-400 font-mono text-[11px]">
                              {item.erreur || ''}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-28"></div>
                <button
                  type="button"
                  onClick={onSaveQuotaCommandes}
                  className="px-16 py-2 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white font-bold text-xs rounded-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer min-w-[240px]"
                >
                  <Save className="w-3.5 h-3.5 text-white" />
                  <span>Enregistrer</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onResetQuotaCommandes}
                    className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xs shadow-2xs transition cursor-pointer"
                  >
                    Réinitialiser
                  </button>
                  <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. MODAL: UsersQuotas (Articles Mobile) */}
      {showUsersQuotasModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[780px] h-[min(580px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            <ModalChromeTitlebar
              title={`UsersQuotas==>${selectedUser}`}
              onClose={onCloseUsersQuotasModal}
            />

            <div className="p-3 bg-[#eef4f9] border-b border-[#cbd5e1] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLoadAllArticles}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] text-slate-800 text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger tous les articles
              </button>
              <button
                type="button"
                onClick={onLoadFamily}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white text-xs font-semibold rounded-xs shadow-2xs transition cursor-pointer"
              >
                Charger cette famille
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs font-semibold text-slate-700">Famille:</span>
                <select
                  value={selectedQuotaFamily}
                  onChange={(e) => onSelectedQuotaFamilyChange(e.target.value)}
                  className="w-48 h-7 px-2 border border-[#8faec7] bg-white rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0284c7]"
                >
                  <option value="">(Toutes les familles)</option>
                  {liveFamilyOptions.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-auto win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[380px]">
                        Article
                      </th>
                      <th className="px-3 py-1.5 text-left font-semibold min-w-[120px]">
                        Erreur
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotaArticles.map((art, idx) => {
                      const isSelected = selectedQuotaArticleIdx === idx
                      return (
                        <tr
                          key={art.id}
                          onClick={() => onSelectedQuotaArticleIdxChange(idx)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#dcebfa] text-slate-900 font-bold'
                              : 'hover:bg-[#f0f7fd] text-slate-800 font-semibold'
                          }`}
                        >
                          <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-sky-800 text-[10px]">
                            {isSelected ? '▶' : ''}
                          </td>
                          <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans">
                            {art.nom}
                          </td>
                          <td className="px-3 py-1.5 text-slate-400 font-mono text-[11px]">
                            {art.erreur || ''}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-center pt-1 pb-1 relative">
                <button
                  type="button"
                  onClick={onSaveUsersQuotas}
                  className="px-10 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[160px] flex items-center justify-center gap-2"
                >
                  <Save className="w-3.5 h-3.5 text-slate-700" />
                  <span>Enregistrer</span>
                </button>
                <div className="absolute right-0 bottom-0 text-slate-400 text-[10px] select-none pr-1">
                  .:
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MODAL: UsersClientsTypes */}
      {showUsersClientTypesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[500px] h-[min(520px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            <ModalChromeTitlebar
              title="UsersClientsTypes"
              onClose={onCloseUsersClientTypesModal}
            />

            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs p-1.5 overflow-y-scroll win-scrollbar shadow-inner flex flex-col">
                {usersClientTypes.map((typeItem, idx) => {
                  const isSelected = selectedClientTypeIdx === idx
                  return (
                    <div
                      key={typeItem.id}
                      onClick={() => onSelectedClientTypeIdxChange(idx)}
                      className={`flex items-center gap-2.5 py-1 px-2 rounded-2xs cursor-pointer select-none transition ${
                        isSelected
                          ? 'bg-[#0078d7] text-white font-bold'
                          : 'hover:bg-[#f0f7fd] text-slate-800 font-semibold'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={typeItem.acces}
                        onChange={(e) => {
                          e.stopPropagation()
                          onToggleClientTypeAuth(typeItem.id)
                        }}
                        className={`w-4 h-4 rounded-xs cursor-pointer ${
                          isSelected
                            ? 'accent-white'
                            : 'border-slate-400 text-sky-600 focus:ring-0'
                        }`}
                      />
                      <span className={`text-xs ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                        {formatUserClientTypeNom(typeItem.nom, isAr)}
                      </span>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={onSaveUsersClientTypes}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL: UsersCaisses (Banques) */}
      {showUsersBanquesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[480px] h-[min(500px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            <ModalChromeTitlebar title="UsersCaisses" onClose={onCloseUsersBanquesModal} />

            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs p-3 overflow-y-scroll win-scrollbar shadow-inner flex flex-col gap-1.5">
                {usersBanques.map((banque) => (
                  <div
                    key={banque.id}
                    onClick={() => onToggleBanqueAuth(banque.id)}
                    className="flex items-center gap-2.5 py-1 px-1.5 hover:bg-[#f0f7fd] rounded-xs cursor-pointer select-none transition"
                  >
                    <input
                      type="checkbox"
                      checked={banque.acces}
                      onChange={(e) => {
                        e.stopPropagation()
                        onToggleBanqueAuth(banque.id)
                      }}
                      className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">{banque.nom}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={onSaveUsersBanques}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: UsersCaisses */}
      {showUsersCaissesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-2 sm:p-4">
          <div className="w-full max-w-[660px] h-[min(480px,90dvh)] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-none font-sans">
            <ModalChromeTitlebar title="UsersCaisses" onClose={onCloseUsersCaissesModal} />

            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-auto win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-800 sticky top-0 z-10 font-sans">
                    <tr>
                      <th className="w-20 border-r border-[#cbd5e1] px-2 py-1.5 text-center font-semibold">
                        Accès
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-left font-semibold min-w-[200px]">
                        Caisse
                      </th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1.5 text-center font-semibold min-w-[150px]">
                        Réception seulement
                      </th>
                      <th className="px-3 py-1.5 text-center font-semibold min-w-[150px]">
                        envoi seulement
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {usersCaisses.map((caisse, idx) => {
                      const isSelected = selectedCaisseIdx === idx
                      return (
                        <tr
                          key={caisse.id}
                          onClick={() => onSelectedCaisseIdxChange(idx)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#dcebfa] text-slate-900 font-medium'
                              : 'hover:bg-[#f0f7fd] text-slate-800'
                          }`}
                        >
                          <td className="w-20 border-r border-[#cbd5e1] p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.acces}
                              onChange={(e) => onUpdateCaisseField(idx, 'acces', e.target.checked)}
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-1.5 border-r border-[#cbd5e1] font-sans">
                            {caisse.nom}
                          </td>
                          <td className="border-r border-[#cbd5e1] p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.receptionSeulement}
                              onChange={(e) =>
                                onUpdateCaisseField(idx, 'receptionSeulement', e.target.checked)
                              }
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={caisse.envoiSeulement}
                              onChange={(e) =>
                                onUpdateCaisseField(idx, 'envoiSeulement', e.target.checked)
                              }
                              className="w-4 h-4 rounded-xs border-slate-400 text-sky-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-1 pb-1 relative">
                <div className="w-8"></div>
                <button
                  type="button"
                  onClick={onSaveUsersCaisses}
                  className="px-12 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[140px] flex items-center justify-center gap-1.5"
                >
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>OK</span>
                </button>
                <div className="text-slate-400 text-[10px] select-none pr-1">.:</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
})
