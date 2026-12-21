'use client'

import React from 'react'
import Link from 'next/link'
import { KeyRound, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { NoSavePasswordInput } from '@/components/common/NoSavePasswordInput'
import {
  summarizeRolePermissions,
  ROLE_COLOR_STYLES,
  type SalgesRoleDefinition,
} from '@/lib/salges-roles-engine'

interface RoleAssignmentCardProps {
  roleDef: SalgesRoleDefinition
  isAssigned: boolean
  isAr: boolean
  onAssignSingle: (roleId: string) => void
  onToggleRole: (roleId: string) => void
}

const RoleAssignmentCard = React.memo(function RoleAssignmentCard({
  roleDef,
  isAssigned,
  isAr,
  onAssignSingle,
  onToggleRole,
}: RoleAssignmentCardProps) {
  const styles = ROLE_COLOR_STYLES[roleDef.color] || ROLE_COLOR_STYLES.sky
  const sum = summarizeRolePermissions(roleDef)

  return (
    <div
      onClick={() => onAssignSingle(roleDef.id)}
      className={`flex flex-col justify-between gap-1.5 rounded-lg border px-3 py-2 text-left transition cursor-pointer shadow-2xs ${
        isAssigned ? styles.activeCard : styles.idleCard
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11.5px] font-extrabold leading-tight truncate">
            {isAr ? roleDef.nameAr || roleDef.name : roleDef.name}
          </div>
          <div
            className={`text-[10px] mt-0.5 truncate ${
              isAssigned ? 'text-white/90' : 'text-slate-500'
            }`}
          >
            {isAr ? roleDef.subtitleAr || roleDef.subtitle : roleDef.subtitle}
          </div>
        </div>
        <input
          type="checkbox"
          checked={isAssigned}
          title={isAr ? 'تفعيل / إلغاء دمج هذا الدور' : 'Ajouter / Retirer ce rôle'}
          onChange={() => onToggleRole(roleDef.id)}
          onClick={(e) => e.stopPropagation()}
          className="h-4 w-4 rounded border-white/60 accent-sky-500 cursor-pointer shrink-0 mt-0.5"
        />
      </div>
      <div
        className={`pt-1 border-t flex items-center justify-between text-[9.5px] font-bold ${
          isAssigned ? 'border-white/25 text-white/95' : 'border-slate-100 text-slate-600'
        }`}
      >
        <span>👁️ {sum.viewScreens}</span>
        <span>✏️ {sum.editScreens}</span>
        <span>🗑️ {sum.deleteScreens}</span>
      </div>
    </div>
  )
})

import type { useUserEditController } from '@/hooks/useUserEditController'

export interface UserProfileAndRolesTabProps {
  controller: ReturnType<typeof useUserEditController>
}

export const UserProfileAndRolesTab = React.memo(function UserProfileAndRolesTab({
  controller,
}: UserProfileAndRolesTabProps) {
  const {
    isAr,
    selectedUser,
    definedRoles,
    assignedRoles,
    handleAssignSingleRole: onAssignSingleRole,
    handleToggleAssignedRole: onToggleAssignedRole,
    username,
    setUsername: onUsernameChange,
    password,
    setPassword: onPasswordChange,
    confirmPassword,
    setConfirmPassword: onConfirmPasswordChange,
    hasSavedPassword,
    clientTypeDefault,
    setClientTypeDefault: onClientTypeDefaultChange,
    liveClientTypes,
    liveClientTypeOptions,
    agencyCmds,
    setAgencyCmds: onAgencyCmdsChange,
    liveAgenciesOptions,
    transferLimit,
    setTransferLimit: onTransferLimitChange,
    quotaChangeLimit,
    setQuotaChangeLimit: onQuotaChangeLimitChange,
    posType,
    setPosType: onPosTypeChange,
    rfid,
    setRfid: onRfidChange,
    prixType,
    setPrixType: onPrixTypeChange,
  } = controller
  return (
    <div className="p-4 bg-[#f8fafc] space-y-4 text-xs">
      {/* Dynamic SALGES Roles Assignment Card */}
      <div className="rounded-lg border border-sky-200 bg-gradient-to-r from-sky-50 via-indigo-50/40 to-white p-3.5 space-y-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-sky-950">
              🛡️{' '}
              {isAr
                ? 'الأدوار الممنوحة للمستعمل (Rôles SALGES)'
                : 'Attribution des Rôles SALGES à l’Utilisateur'}
            </span>
            <span className="text-[11px] text-slate-500 hidden md:inline">
              {isAr
                ? 'انقر لتعيين الدور، أو فعّل أكثر من دور لدمج شاشاته وصلاحيات (الولوج / التعديل / الحذف)'
                : 'Cliquez pour attribuer un rôle, ou cochez plusieurs rôles pour cumuler leurs écrans et droits (Accès / Modif / Supp)'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/roles"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-white hover:bg-sky-100 border border-sky-300 px-2.5 py-1 rounded-md transition"
            >
              <Shield className="h-3 w-3" />
              <span>{isAr ? 'تعريف وتعديل الأدوار ↗' : 'Définir / Modifier les Rôles ↗'}</span>
            </Link>
            <span className="text-[10.5px] font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
              {isAr ? 'المستعمل :' : 'Utilisateur :'}{' '}
              <strong className="text-sky-700">{selectedUser}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {definedRoles.map((roleDef) => (
            <RoleAssignmentCard
              key={roleDef.id}
              roleDef={roleDef}
              isAssigned={assignedRoles.includes(roleDef.id)}
              isAr={isAr}
              onAssignSingle={onAssignSingleRole}
              onToggleRole={onToggleAssignedRole}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Card 1: Identité & Connexion */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <KeyRound className="h-3.5 w-3.5 text-sky-600" />
              <span>Identité &amp; Connexion</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-extrabold uppercase">
              {posType}
            </span>
          </div>

          <div className="p-3.5 space-y-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-700">
                Utilisateur (Code / Login) :
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => onUsernameChange(e.target.value)}
                className="w-full bg-white border border-sky-400 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Mot de Passe :
                  </label>
                  {hasSavedPassword && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                      Actif
                    </span>
                  )}
                </div>
                <NoSavePasswordInput
                  name="salges_edit_key_a"
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  placeholder={hasSavedPassword ? '•••• (modifier)' : 'Nouveau mot de passe'}
                  className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Vérification :</label>
                <NoSavePasswordInput
                  name="salges_edit_key_b"
                  value={confirmPassword}
                  onChange={(e) => onConfirmPasswordChange(e.target.value)}
                  placeholder="Confirmer"
                  className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-700">
                  Client Type par défaut :
                </label>
                <Link
                  href="/admin/finance/types-clients"
                  className="text-[10px] font-semibold text-sky-700 hover:underline"
                >
                  Gérer ↗
                </Link>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={clientTypeDefault}
                  onChange={(e) => onClientTypeDefaultChange(e.target.value)}
                  className="flex-1 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">(Tous types)</option>
                  {liveClientTypeOptions.map((ct) => {
                    const found = liveClientTypes.find((t) => (t.code || t.nom) === ct)
                    return (
                      <option key={ct} value={ct}>
                        {found ? found.nom : ct}
                      </option>
                    )
                  })}
                  {clientTypeDefault && !liveClientTypeOptions.includes(clientTypeDefault) && (
                    <option value={clientTypeDefault}>{clientTypeDefault}</option>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    toast.success(`Type client par défaut: ${clientTypeDefault || 'Tous types'}`)
                  }
                  className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-md text-[11px] font-bold cursor-pointer"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => onClientTypeDefaultChange('')}
                  title="Réinitialiser à Tous types"
                  className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-md text-[11px] font-bold cursor-pointer"
                >
                  *
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-700">Agence CMDS :</label>
              <select
                value={agencyCmds}
                onChange={(e) => onAgencyCmdsChange(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="">(Sélectionner)</option>
                {liveAgenciesOptions.map((ag: string) => (
                  <option key={ag} value={ag}>
                    {ag}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Card 2: Plafonds, Quotas & Terminal POS */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 font-bold text-slate-800">
            Plafonds, Quotas &amp; Terminal POS
          </div>

          <div className="p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block">
                  Plafond (Transfert Stock) :
                </label>
                <span className="text-[10px] text-slate-400">-1 = Illimité</span>
              </div>
              <input
                type="text"
                value={transferLimit}
                onChange={(e) => onTransferLimitChange(e.target.value)}
                className="w-32 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-right text-slate-800 font-mono font-semibold"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-amber-800">
                Quota Change (DH/Jour) :
              </label>
              <input
                type="text"
                value={quotaChangeLimit}
                onChange={(e) => onQuotaChangeLimitChange(e.target.value)}
                className="w-32 bg-amber-50/80 border border-amber-300 rounded-md px-2.5 py-1.5 text-xs text-right text-amber-950 font-mono font-bold"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Type POS :</label>
                <select
                  value={posType}
                  onChange={(e) => onPosTypeChange(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="VENDEUR">VENDEUR</option>
                  <option value="MAGASINIER">MAGASINIER</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Badge RFID :</label>
                <NoSavePasswordInput
                  name="salges_rfid_code"
                  value={rfid}
                  onChange={(e) => onRfidChange(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block">
                  Tarif par défaut (PrixType) :
                </label>
                <span className="text-[10px] text-slate-400">-1 = Vide / Selon fiche client</span>
              </div>
              <select
                value={prixType}
                onChange={(e) => onPrixTypeChange(e.target.value)}
                className="w-44 bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="-1">-1 : Par défaut (Vide)</option>
                <option value="1">1 : Tarif 1</option>
                <option value="2">2 : Tarif 2</option>
                <option value="3">3 : Tarif 3</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})
