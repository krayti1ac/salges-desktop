'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  BookOpen,
  ArrowLeft,
  Save,
  RotateCcw,
  Hash,
  FileText,
  Calendar,
  Sparkles,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react'
import { getDocumentCounters, saveDocumentCounters } from '@/lib/actions/admin'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function ParametresCompteursPage() {
  const { isAr } = useLanguage()
  const [year, setYear] = useState<number>(2026)
  const [factureCounter, setFactureCounter] = useState<number>(1)
  const [blCounter, setBlCounter] = useState<number>(9934)
  const [devisCounter, setDevisCounter] = useState<number>(12)
  const [bcmdCounter, setBcmdCounter] = useState<number>(1580)
  const [receptionCounter, setReceptionCounter] = useState<number>(4580)
  const [transfertCounter, setTransfertCounter] = useState<number>(312)
  const [avoirCounter, setAvoirCounter] = useState<number>(85)

  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  const loadCounters = async (yr: number) => {
    try {
      setLoading(true)
      const data = await getDocumentCounters(yr)
      if (data) {
        setFactureCounter(data.facture_counter || 1)
        setBlCounter(data.bl_counter || 9934)
        setDevisCounter(data.devis_counter || 0)
      }
    } catch {
      toast.error('Erreur de chargement des compteurs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCounters(year)
  }, [year])

  const handleSave = async () => {
    try {
      setSaving(true)
      await saveDocumentCounters({
        year,
        facture_counter: factureCounter,
        bl_counter: blCounter,
        devis_counter: devisCounter,
      })
      toast.success(`Compteurs pour l'exercice ${year} enregistrés avec succès !`)
    } catch {
      toast.error('Erreur lors de la sauvegarde des compteurs')
    } finally {
      setSaving(false)
    }
  }

  const items = [
    {
      label: 'Factures Clients',
      labelAr: 'فواتير المبيعات',
      prefix: 'FC',
      counter: factureCounter,
      setCounter: setFactureCounter,
      description: 'Numéro séquentiel incrémenté lors de chaque facturation client validée.',
    },
    {
      label: 'Bons de Livraison (BL)',
      labelAr: 'إيصالات التسليم',
      prefix: 'BL',
      counter: blCounter,
      setCounter: setBlCounter,
      description: 'Numérotation continue des livraisons physiques directes et agences.',
    },
    {
      label: 'Devis & Proformas',
      labelAr: 'عروض الأسعار والبروفورما',
      prefix: 'DEV',
      counter: devisCounter,
      setCounter: setDevisCounter,
      description: 'Compteur des propositions commerciales remises aux clients.',
    },
    {
      label: 'Bons de Commande (BCMD)',
      labelAr: 'طلبيات الزبائن',
      prefix: 'CMD',
      counter: bcmdCounter,
      setCounter: setBcmdCounter,
      description: 'Compteur des pré-commandes prises par les vendeurs ou via mobile.',
    },
    {
      label: 'Bons de Réception Achats',
      labelAr: 'إيصالات استلام المشتريات من المصنع',
      prefix: 'BR',
      counter: receptionCounter,
      setCounter: setReceptionCounter,
      description: 'Numéro des réceptions usine (Danone / Centrale Laitière / Fournisseurs).',
    },
    {
      label: 'Bons de Transfert Dépôts',
      labelAr: 'إيصالات التحويل بين المستودعات والشاحنات',
      prefix: 'TRF',
      counter: transfertCounter,
      setCounter: setTransfertCounter,
      description: 'Numéro de suivi des transferts inter-agences et chargements camions.',
    },
    {
      label: 'Avoirs & Retours',
      labelAr: 'الوصولات الدائنة والإرجاع',
      prefix: 'AV',
      counter: avoirCounter,
      setCounter: setAvoirCounter,
      description: 'Numérotation des avoirs financiers et retours de marchandises.',
    },
  ]

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href="/admin/settings"
                  className="text-xs text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Hub Paramètres
                </Link>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Numérotation
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-3">
                <span>{isAr ? 'العدادات وترقيم الوثائق' : 'Compteurs & Séries des Documents'}</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                Définition des séries et compteurs séquentiels par exercice pour les Factures, Bons de Livraison, Devis, Commandes et Réceptions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Year Selector */}
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-700/60 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Exercice :</span>
              <select
                value={year}
                onChange={(e) => setYear(parseInt(e.target.value, 10))}
                className="bg-transparent font-bold text-sm text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
                <option value={2028}>2028</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer les compteurs'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compteurs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item, idx) => {
          const nextNumber = `${item.prefix}-${year}-${String(item.counter + 1).padStart(4, '0')}`
          return (
            <div
              key={idx}
              className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      {isAr ? item.labelAr : item.label}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                    {item.prefix}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  {item.description}
                </p>

                {/* Counter Input */}
                <div className="mt-4 space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Dernier numéro utilisé :
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      value={item.counter}
                      onChange={(e) => item.setCounter(parseInt(e.target.value, 10) || 0)}
                      className="w-full pl-9 pr-3 py-2 text-sm font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Next Number Preview */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
                <span className="text-slate-400">Prochain numéro :</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {nextNumber}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

