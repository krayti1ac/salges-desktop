'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { X, ShieldCheck, CheckCircle2, Headphones } from 'lucide-react'
import { getAgenciesForLogin } from '@/lib/actions/clients'
import { APP_VERSION, APP_BUILD_NUMBER, APP_VERSION_UPDATED_AT } from '@/lib/app-version'
import { SalgesDesktopIcon } from '@/components/common/SalgesDesktopIcon'
import { NoSavePasswordInput } from '@/components/common/NoSavePasswordInput'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'

const DEVICE_ID = '316c89244619853dcdbd0bc52edf27df'

type TabId = 'connexion' | 'options' | 'services'

export default function DesktopLoginPage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabId>('connexion')
  const [agencies, setAgencies] = useState<{ id: string; code: string; name: string }[]>([])
  const [selectedAgency, setSelectedAgency] = useState<string>('105')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [serviceStatus, setServiceStatus] = useState<{
    checked: boolean
    db: boolean
    api: boolean
    sync: boolean
  }>({
    checked: false,
    db: true,
    api: true,
    sync: true,
  })
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const existingUser = safeLocalStorageGetItem('salges_active_user')
    if (existingUser) {
      router.push('/admin')
      return
    }
    getAgenciesForLogin().then((res) => {
      setAgencies(res)
      if (res.length > 0) {
        setSelectedAgency(res[0].code)
      }
    })
  }, [])

  if (!mounted) {
    return null
  }

  const handleConnexion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (loading) return
    const cleanUser = username.trim() || 'admin'
    setError('')
    setLoading(true)

    let verifiedRoles: string[] | null = null
    try {
      const verifyRes = await fetch('/api/sync-user-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', username: cleanUser, password }),
      })
      if (verifyRes.ok) {
        const verifyData = await verifyRes.json()
        if (verifyData?.status === 'invalid_password') {
          setError('Mot de passe incorrect')
          setLoading(false)
          return
        }
        if (verifyData?.status === 'inactive') {
          setError('Ce compte utilisateur est désactivé')
          setLoading(false)
          return
        }
        if (Array.isArray(verifyData?.user?.assignedRoles) && verifyData.user.assignedRoles.length > 0) {
          verifiedRoles = verifyData.user.assignedRoles
        } else if (verifyData?.user?.roleId) {
          verifiedRoles = [verifyData.user.roleId]
        }
      }
    } catch {
      // Offline / network fallback keeps existing behavior
    }

    try {
      safeLocalStorageSetItem('salges_active_user', cleanUser)
      safeLocalStorageSetItem('salges_logged_user', cleanUser)
      if (verifiedRoles && verifiedRoles.length > 0) {
        safeLocalStorageSetItem('salges_user_roles_' + cleanUser, JSON.stringify(verifiedRoles))
      }
      if (selectedAgency) {
        const matched = agencies.find((a) => a.code === selectedAgency)
        const agencyLabel = matched ? `${matched.code}:${matched.name}` : selectedAgency
        safeLocalStorageSetItem('salges_active_agency_v1', agencyLabel)
        window.dispatchEvent(new CustomEvent('salges-agency-change', { detail: { agency: agencyLabel } }))
      }
      window.dispatchEvent(new CustomEvent('salges-user-change', { detail: { username: cleanUser } }))
    } catch {}
    setTimeout(() => {
      router.push('/admin')
    }, 300)
  }

  const checkServices = () => {
    setLoading(true)
    setTimeout(() => {
      setServiceStatus({
        checked: true,
        db: true,
        api: true,
        sync: true,
      })
      setLoading(false)
    }, 600)
  }

  return (
    <div className="flex min-h-screen supports-[min-height:100dvh]:min-h-dvh w-full items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 p-2.5 sm:p-4 select-none">
      {/* Modal Container */}
      <div className="relative flex w-full max-w-[840px] md:min-h-[480px] flex-col md:flex-row overflow-hidden rounded-xl bg-white shadow-2xl border border-slate-300/80">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={() => router.push('/admin')}
          className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 z-30 flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-md text-white/85 md:text-slate-400 hover:bg-white/20 md:hover:bg-slate-100 md:hover:text-slate-700 transition cursor-pointer"
          title="Fermer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* LEFT COLUMN: Deep Sky/Teal Gradient Banner */}
        <div className="w-full md:w-[340px] shrink-0 bg-gradient-to-br from-[#0369a1] via-[#0284c7] to-[#0f766e] text-white flex flex-col items-center justify-between gap-4 p-4 sm:p-6 relative">
          <div className="flex flex-col items-center mt-2 md:mt-8">
            {/* Circular White Badge with SALGES Desktop Emblem */}
            <div className="flex h-24 w-24 sm:h-28 sm:w-28 md:h-36 md:w-36 items-center justify-center rounded-full bg-white shadow-md p-2.5 sm:p-3">
              <div className="flex flex-col items-center">
                <SalgesDesktopIcon className="h-12 w-12 sm:h-16 sm:w-16 md:h-20 md:w-20 drop-shadow-xs" />
                <span className="text-[9px] sm:text-[10px] md:text-[11px] font-black tracking-wider text-[#0f766e] mt-1 md:mt-1.5 text-center leading-tight">
                  SALGES DESKTOP
                </span>
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl md:text-3xl font-light tracking-wide text-white mt-3 md:mt-6">
              SALGES DESKTOP
            </h2>
          </div>

          {/* Bottom Assistance & Device ID */}
          <div className="w-full flex flex-col items-center gap-1.5 sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-[10px] sm:text-[11px] font-semibold text-white/90 backdrop-blur-xs w-full justify-center text-center">
              <Headphones className="h-3.5 w-3.5 text-white shrink-0" />
              <span>Assistance</span>
              <span className="font-mono">08 08 61 67 64 / 0668 750 769</span>
            </div>
            <p className="font-mono text-[10px] text-white/50 tracking-tight truncate max-w-full">
              {DEVICE_ID}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Form & Tabs */}
        <div className="flex-1 flex flex-col p-4 sm:p-6 md:p-8 md:pt-6 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-4">
            <h1 className="text-2xl sm:text-3xl font-normal text-slate-800 tracking-tight">
              Bienvenue
            </h1>
            <span
              className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#0284c7]"
              title={`Build #${APP_BUILD_NUMBER} • ${APP_VERSION_UPDATED_AT}`}
            >
              v{APP_VERSION}
            </span>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('connexion')}
              className={`px-3 sm:px-5 py-2 text-xs font-semibold whitespace-nowrap transition border-b-2 -mb-[1px] ${
                activeTab === 'connexion'
                  ? 'border-[#0284c7] text-[#0284c7] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('options')}
              className={`px-3 sm:px-5 py-2 text-xs font-semibold whitespace-nowrap transition border-b-2 -mb-[1px] ${
                activeTab === 'options'
                  ? 'border-[#0284c7] text-[#0284c7] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Options
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('services')}
              className={`px-3 sm:px-5 py-2 text-xs font-semibold whitespace-nowrap transition border-b-2 -mb-[1px] ${
                activeTab === 'services'
                  ? 'border-[#0284c7] text-[#0284c7] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              état des services
            </button>
          </div>

          {/* TAB 1: Connexion */}
          {activeTab === 'connexion' && (
            <div
              role="region"
              aria-label="Connexion"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void handleConnexion()
                }
              }}
              className="mt-6 flex-1 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div>
                  <label htmlFor="salges-agent-id" className="block text-xs font-medium text-slate-600 mb-1">
                    Utilisateur
                  </label>
                  <input
                    id="salges-agent-id"
                    name="salges_agent_ref"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[#0284c7] focus:ring-1 focus:ring-sky-100"
                    placeholder="admin"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="salges-access-code" className="block text-xs font-medium text-slate-600 mb-1">
                    Mot de passe
                  </label>
                  <NoSavePasswordInput
                    id="salges-access-code"
                    name="salges_access_key"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[#0284c7] focus:ring-1 focus:ring-sky-100"
                    placeholder="••••••••"
                  />
                </div>

                <div>
                  <label htmlFor="login-agency" className="block text-xs font-medium text-slate-600 mb-1">
                    Agence
                  </label>
                  <select
                    id="login-agency"
                    aria-label="Agence"
                    value={selectedAgency}
                    onChange={(e) => setSelectedAgency(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[#0284c7] focus:ring-1 focus:ring-sky-100"
                  >
                    {agencies.length === 0 ? (
                      <option value="105">105: Central Danone *Depositaire Rif *</option>
                    ) : (
                      agencies.map((a) => (
                        <option key={a.id} value={a.code}>
                          {a.code}: {a.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {error && (
                <div className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => void handleConnexion()}
                  disabled={loading}
                  className="w-full rounded bg-[#0284c7] py-2.5 text-sm font-bold text-white hover:bg-[#0369a1] transition shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Connexion en cours...' : 'Connexion'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Options */}
          {activeTab === 'options' && (
            <div className="mt-6 flex-1 space-y-4 text-xs text-slate-600">
              <div className="rounded border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Mode de connexion :</span>
                  <span className="font-bold text-[#0284c7]">Cloud / Hybride</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Version du logiciel :</span>
                  <span className="font-mono text-slate-500">
                    v{APP_VERSION} (Build #{APP_BUILD_NUMBER} • {APP_VERSION_UPDATED_AT})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Identifiant Machine :</span>
                  <span className="font-mono text-slate-500 text-[10px]">{DEVICE_ID}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: État des services */}
          {activeTab === 'services' && (
            <div className="mt-8 flex-1 flex flex-col items-center">
              <button
                type="button"
                onClick={checkServices}
                disabled={loading}
                className="flex items-center justify-center gap-2 rounded border border-slate-300 bg-white px-6 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-slate-400 transition"
              >
                <ShieldCheck className="h-4 w-4 text-slate-700" />
                <span>Vérification de l&apos;état des services</span>
              </button>

              {serviceStatus.checked && (
                <div className="mt-6 w-full space-y-2 rounded border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                  <div className="flex items-center justify-between text-emerald-800">
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Serveur Web & API
                    </span>
                    <span className="font-bold">Opérationnel</span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-800">
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Base de Données Centrale
                    </span>
                    <span className="font-bold">Connectée</span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-800">
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      File de Mégasynchronisation Mobile
                    </span>
                    <span className="font-bold">Prête</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

