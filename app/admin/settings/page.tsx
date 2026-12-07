'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  Settings,
  ShoppingBag,
  Warehouse,
  ShoppingCart,
  Building2,
  Printer,
  BookOpen,
  Globe,
  Database,
  ArrowRight,
  Search,
  CheckCircle2,
  Sliders,
  Sparkles,
  Boxes,
  Building,
  ShieldCheck,
  Zap,
  RotateCcw,
  Snowflake,
} from 'lucide-react'
import {
  ALL_SYSTEM_PARAM_DEFS,
  getSavedSystemParams,
  saveSystemParams,
} from '@/lib/system-settings'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function SettingsHubPage() {
  const { isAr } = useLanguage()
  const [params, setParams] = useState<Record<string, boolean | string | number>>({})
  const [search, setSearch] = useState('')

  useEffect(() => {
    setParams(getSavedSystemParams())
  }, [])

  const handleToggle = (key: string) => {
    setParams((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      saveSystemParams(next)
      return next
    })
  }

  // Categories config cards
  const categories = [
    {
      id: 'ventes',
      title: 'Paramètres Ventes & POS',
      titleAr: 'المبيعات والتسعير ونقاط البيع',
      desc: 'Plafonds de crédit, choix des prix 1/2/3/4, PU en HT, reliquats sur BL, options caisse POS et application mobile.',
      href: '/admin/settings/ventes',
      icon: ShoppingBag,
      color: 'indigo',
      badge: 'Ventes',
      count: ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === 'ventes').length,
    },
    {
      id: 'retours',
      title: 'Politique & Contrôle des Retours',
      titleAr: 'سياسة وضوابط المرتجعات والاستثناء العام',
      desc: 'Ratio retour client, cumul mensuel client, plafond journalier vendeur, articles exclus (beurre) et dérogation globale Desktop/POS.',
      href: '/admin/settings/retours',
      icon: RotateCcw,
      color: 'rose',
      badge: 'Retours',
      count: 5,
    },
    {
      id: 'stock',
      title: 'Paramètres Stock & PMP',
      titleAr: 'المخزون والتكلفة PMP والتحويلات',
      desc: 'Méthodes de calcul du Coût Moyen Pondéré (PMP), valorisation au PMP des transferts inter-dépôts et réservation.',
      href: '/admin/settings/stock',
      icon: Warehouse,
      color: 'emerald',
      badge: 'Stock',
      count: ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === 'stock').length,
    },
    {
      id: 'achats',
      title: 'Paramètres Achats & Fournisseurs',
      titleAr: 'المشتريات والموردين والأسعار',
      desc: 'Suggestion automatique du dernier prix d achat, répercussion sur les PV1..4 et retours marchandises usine.',
      href: '/admin/settings/achats',
      icon: ShoppingCart,
      color: 'amber',
      badge: 'Achats',
      count: ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === 'achats').length,
    },
    {
      id: 'agences',
      title: 'Agences, Crédit & Sécurité',
      titleAr: 'الوكالات والائتمان والأمان',
      desc: 'Cloisonnement multi-agences, restriction de périmètre géographique GPS et verrous sur clôtures caisses.',
      href: '/admin/settings/agences',
      icon: Building2,
      color: 'purple',
      badge: 'Agences',
      count: ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === 'agences').length,
    },
    {
      id: 'impression',
      title: 'Impression & Modèles Documents',
      titleAr: 'الطباعة ونماذج الوثائق',
      desc: 'Bons de livraison standards ou pré-imprimés, tickets thermiques, feuilles d’agence et impression en Arabe.',
      href: '/admin/settings/impression',
      icon: Printer,
      color: 'blue',
      badge: 'Impression',
      count: ALL_SYSTEM_PARAM_DEFS.filter((d) => d.category === 'impression').length,
    },
    {
      id: 'compteurs',
      title: 'Compteurs & Séries Factures',
      titleAr: 'العدادات وترقيم الوثائق',
      desc: 'Séries chronologiques et compteurs annuels pour Factures, BL, Devis, Commandes et Bons de Réception.',
      href: '/admin/settings/compteurs',
      icon: BookOpen,
      color: 'cyan',
      badge: 'Compteurs',
      count: 7,
    },
    {
      id: 'telegram',
      title: 'Chaîne Telegram (Alertes Live)',
      titleAr: 'قناة تيليجرام للتنبيهات الفورية',
      desc: 'Notifications instantanées pour dépassements de crédit, annulations de BL et écarts de caisse en temps réel.',
      href: '/admin/settings/telegram',
      icon: Globe,
      color: 'sky',
      badge: 'Alertes',
      count: 4,
    },
    {
      id: 'sauvegarde',
      title: 'Sauvegarde & Système',
      titleAr: 'النسخ الاحتياطي واسترجاع البيانات',
      desc: 'Création d archives complètes, exportations de sécurité et points de restauration système instantanés.',
      href: '/admin/settings/sauvegarde',
      icon: Database,
      color: 'rose',
      badge: 'Système',
      count: 3,
    },
  ]

  // Quick auxiliary management links
  const auxiliaryLinks = [
    {
      title: 'Détails & En-têtes Société',
      titleAr: 'بيانات وترويسة الشركة الرسمية',
      desc: 'ICE, RC, IF, Patente, CNSS, coordonnées et logo.',
      href: '/admin/agencies/details',
      icon: Building,
    },
    {
      title: 'Référentiel des Emballages',
      titleAr: 'مرجع الصناديق والأغلفة وأنظمة TVA',
      desc: 'Casiers, palettes, prix consignation et régimes fiscaux.',
      href: '/admin/finance/emballages',
      icon: Boxes,
    },
    {
      title: 'Agences & Dépôts Physiques',
      titleAr: 'شبكة الوكالات والمستودعات',
      desc: 'Configuration des dépôts de réception et agences.',
      href: '/admin/finance/agences',
      icon: Building2,
    },
    {
      title: 'Parc Frigos MDF & WhatsApp Responsable',
      titleAr: 'حظيرة الثلاجات MDF ورقم واتساب المسؤول',
      desc: 'Suivi et traitement des contrôles frigos Danone et configuration du N° WhatsApp responsable.',
      href: '/admin/mdf',
      icon: Snowflake,
    },
  ]

  const searchResults = useMemo(() => {
    if (!search.trim()) return []
    const q = search.toLowerCase()
    return ALL_SYSTEM_PARAM_DEFS.filter(
      (d) =>
        d.label.toLowerCase().includes(q) ||
        d.labelAr.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.badge?.toLowerCase().includes(q) ||
        d.ycomKey?.toLowerCase().includes(q)
    )
  }, [search])

  const totalParamsCount = ALL_SYSTEM_PARAM_DEFS.length
  const totalEnabledCount = useMemo(() => {
    return ALL_SYSTEM_PARAM_DEFS.filter((d) => Boolean(params[d.key])).length
  }, [params])

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Executive Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl border border-indigo-900/50 p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Sliders className="w-3.5 h-3.5" />
              <span>SALGES DESKTOP • Configuration Complète</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight flex items-center gap-3">
              <span>Hub Paramètres (Paramétrage Système)</span>
            </h1>
            {isAr && (
              <p className="text-sm text-slate-300 font-arabic" dir="rtl">
                لوحة التحكم المركزية في جميع إعدادات وتهيئات النظام
              </p>
            )}
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Toutes les règles de gestion autrefois regroupées dans un écran unique ont été séparées en modules spécialisés pour une administration ergonomique et fluide.
            </p>
          </div>

          {/* Quick Stats Pill */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 shrink-0">
            <div className="text-center">
              <div className="text-2xl font-black text-white">{totalParamsCount}</div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Options</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-black text-emerald-400">{totalEnabledCount}</div>
              <div className="text-[10px] text-emerald-300 uppercase font-semibold">Activées</div>
            </div>
            <div className="text-center col-span-2 sm:col-span-1">
              <div className="text-2xl font-black text-indigo-300">{categories.length}</div>
              <div className="text-[10px] text-indigo-200 uppercase font-semibold">Écrans Spécialisés</div>
            </div>
          </div>
        </div>

        {/* Global Search Bar */}
        <div className="relative mt-6 max-w-2xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher instantanément une option parmi tous les modules (ex: PMP, GPS, BL, Téléphone, Crédit)..."
            className="w-full text-xs text-white pl-10 pr-4 py-3 rounded-xl border border-indigo-400/30 bg-slate-800/80 backdrop-blur-md outline-none focus:ring-2 focus:ring-indigo-400 placeholder-slate-400"
          />
        </div>
      </div>

      {/* Live Search Results (if searching) */}
      {search.trim() && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-indigo-200 dark:border-indigo-800 p-5 shadow-md space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>
              Résultats de recherche ({searchResults.length} option(s) trouvée(s))
            </span>
            <button
              onClick={() => setSearch('')}
              className="text-xs text-indigo-600 hover:underline"
            >
              Fermer la recherche
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {searchResults.map((def) => {
              const isEnabled = Boolean(params[def.key])
              return (
                <div
                  key={def.key}
                  onClick={() => handleToggle(def.key)}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 bg-slate-50 dark:bg-slate-900 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {def.label}
                      </span>
                      {def.badge && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700">
                          {def.badge}
                        </span>
                      )}
                    </div>
                    {isAr && (
                      <div className="text-[11px] text-slate-400 font-arabic" dir="rtl">
                        {def.labelAr}
                      </div>
                    )}
                  </div>

                  <div
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors shrink-0 ${
                      isEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        isEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Grid of Specialized Paramétrage Screens */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            Écrans Spécialisés de Paramétrage (Répartis par Domaine)
          </h2>
          <span className="text-xs text-slate-400">8 écrans thématiques</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const Icon = cat.icon
            return (
              <Link
                key={cat.id}
                href={cat.href}
                className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-600 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 group-hover:scale-105 transition-transform">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {cat.count} options
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 dark:text-white text-sm mt-3 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {isAr ? cat.titleAr : cat.title}
                  </h3>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                    {cat.desc}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform">
                  <span>Accéder à l écran</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Auxiliary Configurations Section */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
          <Zap className="w-4 h-4 text-amber-500" />
          Référentiels & Données de Base Liées
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {auxiliaryLinks.map((aux, i) => {
            const Icon = aux.icon
            return (
              <Link
                key={i}
                href={aux.href}
                className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs hover:shadow-md hover:border-slate-300 transition-all flex items-start gap-3.5"
              >
                <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                    {isAr ? aux.titleAr : aux.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {aux.desc}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
