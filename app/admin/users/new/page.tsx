'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { RefreshCw, Check, UserPlus, AlertTriangle, CheckCircle2 } from 'lucide-react'
import {
  getAllSystemAgencies,
  getStaticSystemAgencies,
  getAllSystemUsers,
  saveUserAuthorizedAgencies,
  type SystemUser,
} from '@/lib/user-agencies'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useEffect } from 'react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { NoSavePasswordInput } from '@/components/common/NoSavePasswordInput'

const formatAgencyItem = (ag: string) => {
  const parts = ag.split(':')
  const code = parts[0]?.trim() || ag
  const name = parts[1]?.trim() || ag
  return { code, name, label: ag }
}


export default function NewUserDesktopPage() {
  const router = useRouter()
  const { isAr } = useLanguage()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isPosUser, setIsPosUser] = useState(false)
  const [rfid, setRfid] = useState('')
  const [posType, setPosType] = useState('VENDEUR')
  const [agenciesList, setAgenciesList] = useState(() => getStaticSystemAgencies().map(formatAgencyItem))
  useEffect(() => {
    const handleSync = () => setAgenciesList(getAllSystemAgencies().map(formatAgencyItem))
    handleSync()
    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const [authorizedAgencies, setAuthorizedAgencies] = useState<Record<string, boolean>>({
    '105': true,
  })
  const [saving, setSaving] = useState(false)

  const toggleAgency = (code: string) => {
    setAuthorizedAgencies((prev) => ({
      ...prev,
      [code]: !prev[code],
    }))
  }

  const cleanUsername = username.trim()
  const cleanUsernameLower = cleanUsername.toLowerCase()
  const selectedAgCodes = Object.keys(authorizedAgencies).filter((c) => authorizedAgencies[c])

  const existingUsers = getAllSystemUsers()

  const globalDuplicate = cleanUsernameLower
    ? existingUsers.find((u) => u.username.toLowerCase() === cleanUsernameLower)
    : null

  const companyDuplicate = cleanUsernameLower
    ? existingUsers.find((u) => {
        if (u.username.toLowerCase() !== cleanUsernameLower) return false
        const uAg = u.defaultAgency || ''
        return selectedAgCodes.some((code) => uAg.startsWith(code) || uAg.includes(code))
      })
    : null

  const handleAdd = async () => {
    if (!cleanUsername) {
      toast.error('Le nom d\'utilisateur est obligatoire')
      return
    }
    if (companyDuplicate) {
      toast.error(`Erreur doublon : cet utilisateur existe déjà pour cette société (${companyDuplicate.defaultAgency || 'Agence'}) !`)
      return
    }
    if (globalDuplicate) {
      toast.error(`Erreur doublon : le nom d'utilisateur "${cleanUsername}" est déjà utilisé dans le système !`)
      return
    }
    if (selectedAgCodes.length === 0) {
      toast.error('Veuillez autoriser au moins une agence SALGES pour cet utilisateur.')
      return
    }
    const cleanPass = password.trim()
    const cleanConfirm = confirmPassword.trim()
    if ((cleanPass || cleanConfirm) && cleanPass !== cleanConfirm) {
      toast.error('Les mots de passe ne correspondent pas')
      return
    }

    setSaving(true)
    const normalizedType = String(posType || 'VENDEUR').trim().toUpperCase()
    const resolvedRole: SystemUser['role'] =
      isAdmin || normalizedType === 'ADMIN'
        ? 'admin'
        : normalizedType === 'VENDEUR'
          ? 'seller'
          : 'operator'
    const selectedLabels = agenciesList
      .filter((a) => authorizedAgencies[a.code])
      .map((a) => a.label)
    const primaryAgency = selectedLabels[0] || agenciesList[0]?.label || ''

    const newUser: SystemUser = {
      username: cleanUsername,
      fullName: cleanUsername,
      type: isAdmin ? 'ADMIN' : normalizedType,
      defaultAgency: primaryAgency,
      role: resolvedRole,
      sellerCode: resolvedRole === 'seller' ? cleanUsername : undefined,
      active: true,
    }

    const agMap: Record<string, boolean> = {}
    agenciesList.forEach((a) => {
      const allowed = Boolean(authorizedAgencies[a.code])
      agMap[a.label] = allowed
      agMap[a.code] = allowed
    })

    try {
      const credRes = await fetch('/api/sync-user-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUsername,
          fullName: cleanUsername,
          sellerCode: resolvedRole === 'seller' ? cleanUsername : undefined,
          role: resolvedRole,
          type: isAdmin ? 'ADMIN' : normalizedType,
          defaultAgency: primaryAgency,
          authorizedAgencies: agMap,
          rfid: rfid.trim() || undefined,
          password: cleanPass || undefined,
          active: true,
          updatedBy: 'desktop-new',
        }),
      })
      if (!credRes.ok) {
        toast.error("Erreur lors de l'enregistrement des identifiants sur le serveur")
        setSaving(false)
        return
      }
    } catch {
      toast.error("Erreur réseau lors de l'enregistrement des identifiants")
      setSaving(false)
      return
    }

    try {
      const saved = safeLocalStorageGetItem('salges_users_list')
      const parsed = saved ? JSON.parse(saved) : []
      const list = Array.isArray(parsed) ? [...parsed] : []
      list.push(newUser)
      safeLocalStorageSetItem('salges_users_list', JSON.stringify(list))

      saveUserAuthorizedAgencies(cleanUsername, agMap)

      window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: list }))
      window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: list }))
      window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: list }))
      window.dispatchEvent(new Event('storage'))
    } catch {}

    setSaving(false)
    toast.success(`Utilisateur "${cleanUsername}" ajouté avec succès !`)
    router.push('/admin/users')
  }

  return (
    <div className="w-full flex justify-center items-start pt-2 font-sans select-none">
      {/* Desktop Modal Window Frame */}
      <div className="w-full max-w-2xl mx-auto my-2 rounded-md border border-slate-400 bg-[#9ab5ce] shadow-md overflow-hidden">
        {/* Title Bar */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">SALGES — Utilisateur</span>
            <button
              type="button"
              onClick={() => router.push('/admin/users/edit')}
              className="px-2 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-[#0284c7] text-[10px] font-bold transition cursor-pointer"
            >
              ⚡ Centre Unifié (Modifier & Permissions)
            </button>
          </div>
          <div data-legacy-window-bar="true" className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
            <span
              onClick={() => router.push('/admin/users/edit')}
              className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
            >
              ✕
            </span>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 flex flex-col gap-3.5 text-slate-900">
          {/* Utilisateur */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-800">Utilisateur :</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ex: 088 ou said"
              className={`w-full bg-white border rounded px-2.5 py-1 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 ${
                companyDuplicate || globalDuplicate
                  ? 'border-red-500 bg-red-50 text-red-900 focus:ring-red-500'
                  : cleanUsername
                  ? 'border-emerald-500 bg-emerald-50/30 text-slate-900 focus:ring-emerald-500'
                  : 'border-slate-400 focus:ring-sky-600'
              }`}
            />
            {companyDuplicate && (
              <div className="mt-1 flex items-start gap-1.5 rounded bg-red-100/90 border border-red-300 p-2 text-[11px] text-red-800">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    ⛔ Cet utilisateur existe déjà pour la même société ({companyDuplicate.defaultAgency || 'Agence'}) !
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
                    ⛔ Ce nom d'utilisateur "{cleanUsername}" est déjà utilisé dans le système !
                  </p>
                  <p className="text-[10px] text-red-700 mt-0.5">
                    {isAr
                      ? 'اسم المستخدم هذا محجوز مسبقاً. يرجى اختيار اسم آخر.'
                      : "Ce nom d'utilisateur est déjà réservé. Veuillez en choisir un autre."}
                  </p>
                </div>
              </div>
            )}
            {!globalDuplicate && cleanUsername && (
              <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>✓ Nom d'utilisateur disponible pour cette société</span>
              </div>
            )}
          </div>

          {/* Mot de Passe */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-800">Mot de Passe :</label>
            <NoSavePasswordInput
              name="salges_new_key_a"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white border border-slate-400 rounded px-2.5 py-1 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
            />
          </div>

          {/* Verification Mot de Passe */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-800">Vérification de mot de passe :</label>
            <NoSavePasswordInput
              name="salges_new_key_b"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-white border border-slate-400 rounded px-2.5 py-1 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
            />
          </div>

          {/* Utilisateur Admin Checkbox */}
          <div className="flex items-center gap-2 pt-0.5">
            <input
              type="checkbox"
              id="userAdmin"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600 focus:ring-sky-500"
            />
            <label htmlFor="userAdmin" className="text-xs font-semibold text-slate-800 cursor-pointer">
              Utilisateur Admin
            </label>
          </div>

          {/* Table: Autoriser | Agence */}
          <div className="border border-slate-400 rounded bg-white overflow-hidden shadow-2xs">
            <div className="max-h-36 overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#f0f4f8] sticky top-0 border-b border-slate-300">
                  <tr>
                    <th className="w-20 py-1.5 px-2 text-center font-semibold text-slate-700 border-r border-slate-300">
                      Autoriser
                    </th>
                    <th className="py-1.5 px-3 text-left font-semibold text-slate-700">
                      Agence
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {agenciesList.map((agency) => {
                    const isChecked = Boolean(authorizedAgencies[agency.code])
                    return (
                      <tr
                        key={agency.code}
                        onClick={() => toggleAgency(agency.code)}
                        className="hover:bg-sky-50 cursor-pointer transition"
                      >
                        <td className="py-1 px-2 text-center border-r border-slate-200">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleAgency(agency.code)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-3 w-3 rounded border-slate-300 text-sky-600"
                          />
                        </td>
                        <td className="py-1 px-3 text-slate-800 text-[11px] font-mono">
                          {agency.label}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Utilisateur POS Checkbox */}
          <div className="flex items-center gap-2 pt-0.5">
            <input
              type="checkbox"
              id="userPos"
              checked={isPosUser}
              onChange={(e) => setIsPosUser(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-400 text-sky-600 focus:ring-sky-500"
            />
            <label htmlFor="userPos" className="text-xs font-semibold text-slate-800 cursor-pointer">
              Utilisateur POS
            </label>
          </div>

          {/* POS Fieldset Groupbox */}
          <fieldset className="border border-white/70 rounded p-3 relative mt-1">
            <legend className="text-xs font-bold text-slate-800 px-1">POS</legend>
            <div className="space-y-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-800">RFID :</label>
                <input
                  type="text"
                  value={rfid}
                  onChange={(e) => setRfid(e.target.value)}
                  placeholder="Code badge RFID"
                  className="w-full bg-white border border-slate-400 rounded px-2.5 py-1 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-800">Type :</label>
                <select
                  value={posType}
                  onChange={(e) => setPosType(e.target.value)}
                  className="w-full bg-white border border-slate-400 rounded px-2.5 py-1 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="MAGASINIER">MAGASINIER</option>
                  <option value="SUPERVISEUR">SUPERVISEUR</option>
                  <option value="VENDEUR">VENDEUR</option>
                </select>
              </div>
            </div>
          </fieldset>

          {/* Bottom Action Button */}
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={saving || Boolean(companyDuplicate || globalDuplicate || !cleanUsername)}
              className="min-w-[140px] px-6 py-2 border border-slate-400 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-900 rounded shadow-xs text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>En cours...</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5 text-slate-600" />
                  <span>Ajouter</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

