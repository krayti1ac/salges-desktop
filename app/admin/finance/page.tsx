'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Building2,
  Wallet,
  Landmark,
  Receipt,
  ArrowLeftRight,
  MessageSquare,
  ArrowRight,
  Zap,
  Boxes,
  TrendingUp,
  FileText,
} from 'lucide-react'
import TourneeProfitabilityPanel from '@/components/admin/finance/TourneeProfitabilityPanel'
import { BalanceGeneralePanel } from '@/components/admin/comptabilite/BalanceGeneralePanel'

function FinanceHubContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const quickParam = searchParams.get('quick')
  const tabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<'hub' | 'profitability' | 'balance'>(
    tabParam === 'profitability' || tabParam === 'rentabilite' ? 'profitability' : tabParam === 'balance' ? 'balance' : 'hub'
  )

  useEffect(() => {
    if (tabParam === 'profitability' || tabParam === 'rentabilite') {
      setActiveTab('profitability')
    } else if (tabParam === 'balance') {
      setActiveTab('balance')
    } else if (tabParam === 'hub') {
      setActiveTab('hub')
    }
  }, [tabParam])

  // Redirection automatique si un paramètre quick= est passé (compatibilité ascendante)
  useEffect(() => {
    if (quickParam) {
      const mapping: Record<string, string> = {
        caisse: '/admin/finance/caisses',
        caisses: '/admin/finance/caisses',
        banque: '/admin/finance/banques',
        banques: '/admin/finance/banques',
        charges: '/admin/finance/charges',
        charge: '/admin/finance/charges',
        agences: '/admin/finance/agences',
        agence: '/admin/finance/agences',
        ops_banque: '/admin/finance/operations-bancaires',
        operations: '/admin/finance/operations-bancaires',
        remarques: '/admin/finance/remarques-visites',
        emballage: '/admin/finance/emballages',
        emballages: '/admin/finance/emballages',
        types_clients: '/admin/finance/types-clients',
        client_types: '/admin/finance/types-clients',
        profitability: '/admin/finance/profitability',
        rentabilite: '/admin/finance/profitability',
      }
      const target = mapping[quickParam.toLowerCase()]
      if (target) {
        router.replace(target)
      }
    }
  }, [quickParam, router])

  const HUB_MODULES = [
    {
      title: 'Rentabilité & Bénéfice Net par Tournée',
      desc: 'CA Net, COGS, Marge Brute, Change Net, Dépenses Route, Commissions et Bénéfice Net par vendeur, secteur et client',
      href: '/admin/finance/profitability',
      icon: TrendingUp,
      color: 'from-emerald-600 to-sky-700',
      badge: 'Rentabilité Nette',
    },
    {
      title: 'Agences & Dépôts',
      desc: 'Dépôts physiques de réception (DEPOT, Selouane...) et agences camions vendeurs',
      href: '/admin/finance/agences',
      icon: Building2,
      color: 'from-indigo-600 to-indigo-700',
      badge: 'Référentiel Réseau',
    },
    {
      title: 'Emballages & Consignations',
      desc: 'Casiers, palettes, prix de consignation usine et suivi des emballages',
      href: '/admin/finance/emballages',
      icon: Boxes,
      color: 'from-cyan-600 to-cyan-700',
      badge: 'Référentiel Emballages',
    },
    {
      title: 'Caisses & Tiroirs',
      desc: 'Comptes de caisse interne (5161...), caisse par défaut et fonds de roulement',
      href: '/admin/finance/caisses',
      icon: Wallet,
      color: 'from-emerald-600 to-emerald-700',
      badge: 'Trésorerie Espèces',
    },
    {
      title: 'Banques & Comptes',
      desc: 'Établissements bancaires (5141...), RIB, soldes et comptes de versement',
      href: '/admin/finance/banques',
      icon: Landmark,
      color: 'from-sky-600 to-sky-700',
      badge: 'Comptes Bancaires',
    },
    {
      title: 'Charges & Dépenses',
      desc: 'Rubriques de charges d’exploitation (60.../61...), gasoil, loyers et réparations',
      href: '/admin/finance/charges',
      icon: Receipt,
      color: 'from-amber-600 to-amber-700',
      badge: 'Plan Comptable',
    },
    {
      title: 'Opérations Bancaires',
      desc: 'Types de mouvements bancaires (Versements, Virements, Chèques, Effets)',
      href: '/admin/finance/operations-bancaires',
      icon: ArrowLeftRight,
      color: 'from-violet-600 to-violet-700',
      badge: 'Flux Bancaires',
    },
    {
      title: 'Remarques (Visites Mobile)',
      desc: 'Justifications de non-vente, anomalies frigos, réclamations clients et motifs avaries',
      href: '/admin/finance/remarques-visites',
      icon: MessageSquare,
      color: 'from-rose-600 to-rose-700',
      badge: 'Force de Vente',
    },
    {
      title: 'Types de Clients & Catégories Tarifaires',
      desc: 'Catégories commerciales (Détail, Demi-Gros, Gros, Superette...) et grilles tarifaires',
      href: '/admin/finance/types-clients',
      icon: Wallet,
      color: 'from-teal-600 to-teal-700',
      badge: 'Tarifs & Clients',
    },
  ]

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-4 sm:p-6 flex flex-col font-sans space-y-6">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#0284c7] to-indigo-700 text-white flex items-center justify-center shadow-sm">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Hub Créations Rapides &amp; Paramétrage Trésorerie
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                SALGES DESKTOP
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Accès direct aux modules de gestion séparés : Rentabilité Nette, Agences, Caisses, Banques, Charges et Opérations
            </p>
          </div>
        </div>

        {/* Section Tabs: Hub Trésorerie vs Rentabilité / الأرباح الصافية */}
        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 p-1 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'hub'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Hub Paramétrage &amp; Trésorerie
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profitability')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'profitability'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Rentabilité / الأرباح الصافية</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('balance')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'balance'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Balance Générale / الميزانية العامة</span>
          </button>
        </div>
      </div>

      {activeTab === 'profitability' ? (
        <TourneeProfitabilityPanel compact />
      ) : activeTab === 'balance' ? (
        <BalanceGeneralePanel />
      ) : (
      /* Grid of Dedicated Finance Screens */
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {HUB_MODULES.map((mod) => {
          const Icon = mod.icon
          return (
            <Link
              key={mod.href}
              href={mod.href}
              className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-2xs hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${mod.color} text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold tracking-tight px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono">
                    {mod.badge}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {mod.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                  {mod.desc}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <span>Ouvrir l&apos;écran</span>
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          )
        })}
      </div>
      )}
    </div>
  )
}

export default function AdminFinanceHubPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Chargement du Hub Finance...</div>}>
      <FinanceHubContent />
    </Suspense>
  )
}
