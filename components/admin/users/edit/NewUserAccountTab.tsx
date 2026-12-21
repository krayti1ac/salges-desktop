'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, UserPlus } from 'lucide-react'
import { NoSavePasswordInput } from '@/components/common/NoSavePasswordInput'

import type { useUserEditController } from '@/hooks/useUserEditController'

export interface NewUserAccountTabProps {
  controller: ReturnType<typeof useUserEditController>
}

export const NewUserAccountTab = React.memo(function NewUserAccountTab({
  controller,
}: NewUserAccountTabProps) {
  const {
    isAr,
    newUsername,
    setNewUsername: onNewUsernameChange,
    cleanNewUsername,
    globalDuplicate,
    companyDuplicate,
    definedRoles,
    newAssignedRoleId,
    handleNewRoleSelect: onNewRoleSelect,
    newPassword,
    setNewPassword: onNewPasswordChange,
    newConfirmPassword,
    setNewConfirmPassword: onNewConfirmPasswordChange,
    newIsAdmin,
    setNewIsAdmin: onNewIsAdminChange,
    newIsPosUser,
    setNewIsPosUser: onNewIsPosUserChange,
    newRfid,
    setNewRfid: onNewRfidChange,
    systemAgencies,
    newAuthorizedAgencies,
    selectedNewAgenciesList,
    toggleNewAgency: onToggleNewAgency,
    handleCreateNewUser: onCreateNewUser,
  } = controller
  return (
    <div className="p-6 bg-[#f8fafc] flex justify-center">
      <div className="w-full max-w-lg rounded-md border border-slate-300 bg-[#e2ecf5] p-5 shadow-xs space-y-3.5 text-xs">
        <div className="flex items-center justify-between border-b border-slate-300 pb-2">
          <span className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
            ➕ Création Rapide d&apos;un Nouveau Compte Utilisateur / Vendeur
          </span>
          <span className="text-[11px] text-sky-700 font-semibold">SALGES Identity</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-800">Utilisateur (Code / Login) :</label>
              {companyDuplicate && (
                <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded border border-red-300">
                  Doublon Société !
                </span>
              )}
              {!companyDuplicate && globalDuplicate && (
                <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded border border-red-300">
                  Nom déjà pris !
                </span>
              )}
              {!globalDuplicate && cleanNewUsername && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
                  Disponible ✓
                </span>
              )}
            </div>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => onNewUsernameChange(e.target.value)}
              placeholder="Ex: 088 ou said_nador"
              className={`w-full bg-white border rounded px-2.5 py-1.5 text-xs font-semibold ${
                companyDuplicate || globalDuplicate
                  ? 'border-red-500 bg-red-50 text-red-900 focus:ring-1 focus:ring-red-500'
                  : cleanNewUsername
                  ? 'border-emerald-500 bg-emerald-50/40 text-slate-900 focus:ring-1 focus:ring-emerald-500'
                  : 'border-slate-400 text-slate-900'
              }`}
            />

            {/* Duplicate warning banners */}
            {companyDuplicate && (
              <div className="mt-1 flex items-start gap-1.5 rounded bg-red-100/90 border border-red-300 p-2 text-[11px] text-red-800">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    ⛔ Ce nom existe déjà pour la même société (
                    {companyDuplicate.defaultAgency || selectedNewAgenciesList[0] || 'Société'}) !
                  </p>
                  <p className="text-[10px] text-red-700 mt-0.5">
                    {isAr
                      ? 'تنبيه: هذا الاسم مسجل مسبقاً لنفس الشركة. يُمنع التكرار لتفادي تعارض صلاحيات وحسابات البائعين.'
                      : "Attention : ce nom est déjà enregistré pour cette société. Les doublons sont interdits afin d'éviter tout conflit de permissions et de comptes vendeurs."}
                  </p>
                </div>
              </div>
            )}

            {!companyDuplicate && globalDuplicate && (
              <div className="mt-1 flex items-start gap-1.5 rounded bg-red-100/90 border border-red-300 p-2 text-[11px] text-red-800">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    ⛔ Le nom d&apos;utilisateur &quot;{cleanNewUsername}&quot; est déjà utilisé
                    dans le système !
                  </p>
                  <p className="text-[10px] text-red-700 mt-0.5">
                    {isAr
                      ? 'اسم المستخدم هذا محجوز مسبقاً. يرجى اختيار اسم آخر.'
                      : "Ce nom d'utilisateur est déjà réservé. Veuillez en choisir un autre."}
                  </p>
                </div>
              </div>
            )}

            {!globalDuplicate && cleanNewUsername && (
              <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>✓ Nom d&apos;utilisateur disponible pour cette société</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-800">
                {isAr ? 'الدور الممنوح (Rôle SALGES) :' : 'Rôle SALGES Attribué :'}
              </label>
              <Link
                href="/admin/roles"
                className="text-[10px] font-bold text-sky-700 hover:underline"
              >
                {isAr ? 'تعريف الأدوار ↗' : 'Gérer rôles ↗'}
              </Link>
            </div>
            <select
              value={newAssignedRoleId}
              onChange={(e) => onNewRoleSelect(e.target.value)}
              className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs font-semibold"
            >
              {definedRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {isAr ? r.nameAr || r.name : r.name} —{' '}
                  {isAr ? r.subtitleAr || r.subtitle : r.subtitle}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-slate-800">Mot de Passe :</label>
            <NoSavePasswordInput
              name="salges_create_key_a"
              value={newPassword}
              onChange={(e) => onNewPasswordChange(e.target.value)}
              placeholder="••••••"
              className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-slate-800">Vérification Mot de Passe :</label>
            <NoSavePasswordInput
              name="salges_create_key_b"
              value={newConfirmPassword}
              onChange={(e) => onNewConfirmPasswordChange(e.target.value)}
              placeholder="••••••"
              className="w-full bg-white border border-slate-400 rounded px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-6 pt-1">
          <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={newIsAdmin}
              onChange={(e) => onNewIsAdminChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600"
            />
            <span>Utilisateur Admin</span>
          </label>
          <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={newIsPosUser}
              onChange={(e) => onNewIsPosUserChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600"
            />
            <span>Utilisateur POS / Mobile</span>
          </label>
          <div className="flex items-center gap-1.5 flex-1">
            <span className="font-semibold text-slate-800">Badge RFID :</span>
            <input
              type="text"
              value={newRfid}
              onChange={(e) => onNewRfidChange(e.target.value)}
              placeholder="Optionnel"
              className="flex-1 bg-white border border-slate-400 rounded px-2 py-1 text-xs"
            />
          </div>
        </div>

        {/* Table of Agencies for the new user */}
        <div className="border border-slate-400 rounded bg-white overflow-hidden">
          <div className="bg-[#f0f4f8] px-3 py-1.5 text-[11px] font-semibold text-slate-700 border-b border-slate-300 flex justify-between items-center">
            <span>Autoriser Agence SALGES ({selectedNewAgenciesList.length} cochée(s)) :</span>
            {selectedNewAgenciesList.length === 0 ? (
              <span className="text-red-600 font-bold text-[10px]">
                ⚠️ Au moins une agence requise
              </span>
            ) : (
              <span className="text-emerald-700 font-bold text-[10px]">
                ✓ Agence principale: {selectedNewAgenciesList[0]?.split(':')[0]}
              </span>
            )}
          </div>
          <div className="max-h-36 overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f0f4f8] sticky top-0 border-b border-slate-300">
                <tr>
                  <th className="w-20 py-1.5 px-2 text-center font-semibold border-r border-slate-300">
                    Autoriser
                  </th>
                  <th className="py-1.5 px-3 text-left font-semibold">Agence SALGES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {systemAgencies.map((ag: string) => (
                  <tr
                    key={ag}
                    onClick={() => onToggleNewAgency(ag)}
                    className="hover:bg-sky-50 cursor-pointer"
                  >
                    <td className="py-1 px-2 text-center border-r border-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(newAuthorizedAgencies[ag])}
                        onChange={() => onToggleNewAgency(ag)}
                        onClick={(e) => e.stopPropagation()}
                        className="h-3 w-3 rounded border-slate-300 text-sky-600"
                      />
                    </td>
                    <td className="py-1 px-3 font-mono text-[11px]">{ag}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCreateNewUser}
            disabled={Boolean(companyDuplicate || globalDuplicate || !cleanNewUsername)}
            className={`px-6 py-2 rounded font-bold text-xs flex items-center gap-2 shadow-xs transition ${
              companyDuplicate || globalDuplicate || !cleanNewUsername
                ? 'bg-slate-400 text-slate-200 cursor-not-allowed opacity-70'
                : 'bg-[#0284c7] hover:bg-[#0369a1] text-white cursor-pointer active:scale-95'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Créer &amp; Configurer ses Permissions</span>
          </button>
        </div>
      </div>
    </div>
  )
})
