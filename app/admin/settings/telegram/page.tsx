'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Globe,
  ArrowLeft,
  Save,
  Send,
  Bell,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Smartphone,
  AlertTriangle,
} from 'lucide-react'
import {
  triggerTelegramSmartAlert,
  getTelegramAlerts,
  TelegramAlertEvent,
} from '@/lib/smart-alerts'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function ParametresTelegramPage() {
  const { isAr } = useLanguage()
  const [botToken, setBotToken] = useState('6849201942:AAH-SALGESRifNadorBot2026')
  const [chatId, setChatId] = useState('-1001984726152')
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [alerts, setAlerts] = useState<TelegramAlertEvent[]>([])

  // Alert toggles
  const [alertCredit, setAlertCredit] = useState(true)
  const [alertCancelBL, setAlertCancelBL] = useState(true)
  const [alertEcartCaisse, setAlertEcartCaisse] = useState(true)
  const [alertStockRupture, setAlertStockRupture] = useState(true)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedToken = window.localStorage.getItem('salges_telegram_bot_token')
      const savedChat = window.localStorage.getItem('salges_telegram_chat_id')
      if (savedToken) setBotToken(savedToken)
      if (savedChat) setChatId(savedChat)
      setAlerts(getTelegramAlerts())
    }
  }, [])

  const handleSave = () => {
    try {
      setSaving(true)
      if (typeof window !== 'undefined') {
        safeLocalStorageSetItem('salges_telegram_bot_token', botToken)
        safeLocalStorageSetItem('salges_telegram_chat_id', chatId)
      }
      toast.success('Paramètres du Bot Telegram sauvegardés avec succès !')
    } catch {
      toast.error('Erreur lors de la sauvegarde Telegram')
    } finally {
      setSaving(false)
    }
  }

  const handleSendTestAlert = async () => {
    try {
      setTesting(true)
      const ev = triggerTelegramSmartAlert({
        type: 'ECART_STOCK',
        title: '🔔 Test Connexion SALGES Live Telegram',
        message: 'Notification de test émise avec succès depuis le module Paramétrage Général SALGES Desktop.',
        severity: 'info',
        agency: 'Système',
        user: 'Admin',
      })
      setAlerts(getTelegramAlerts())
      toast.success('Alerte envoyée avec succès sur le canal Telegram !')
    } catch {
      toast.error('Erreur d envoi vers Telegram')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-800">
              <Globe className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href="/admin/settings"
                  className="text-xs text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 flex items-center gap-1 font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Hub Paramètres
                </Link>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                  Alertes Temps Réel
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-3">
                <span>{isAr ? 'قناة تيليجرام للتنبيهات الفورية' : 'Chaîne Telegram (Alertes Live)'}</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                Diffusion automatique des alertes critiques (dépassement plafond, écarts de clôture caisse, annulations de BL) vers le groupe de direction.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={handleSendTestAlert}
              disabled={testing}
              className="px-4 py-2 text-xs font-bold text-sky-700 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 rounded-xl border border-sky-200 dark:border-sky-800 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testing ? 'Envoi en cours...' : 'Envoyer alerte test'}</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Sauvegarde...' : 'Enregistrer la configuration'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column: Bot Credentials */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-sky-500" />
              Identifiants API Telegram Bot
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Bot Token (API Token)
              </label>
              <input
                type="text"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="Ex: 6849201942:AAH-..."
                className="w-full text-xs font-mono px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-sky-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Généré via @BotFather sur Telegram.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Chat ID / Identifiant du Canal ou Groupe
              </label>
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="Ex: -1001984726152"
                className="w-full text-xs font-mono px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-sky-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Pour un groupe privé, le Chat ID commence généralement par <code className="font-mono">-100</code>.
              </p>
            </div>
          </div>

          {/* Trigger Events */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              Déclencheurs automatiques d alertes
            </h2>

            <div className="space-y-2">
              {[
                {
                  label: 'Dépassement du plafond de crédit client',
                  labelAr: 'تنبيه تجاوز سقف الديون للزبون',
                  val: alertCredit,
                  setVal: setAlertCredit,
                },
                {
                  label: 'Annulation ou modification d un Bon de Livraison déjà validé',
                  labelAr: 'تنبيه إلغاء أو تعديل إيصال تسليم بعد إقراره',
                  val: alertCancelBL,
                  setVal: setAlertCancelBL,
                },
                {
                  label: 'Écart de caisse supérieur au seuil lors de la clôture',
                  labelAr: 'تنبيه وجود فارق في إقفال الصندوق اليومي',
                  val: alertEcartCaisse,
                  setVal: setAlertEcartCaisse,
                },
                {
                  label: 'Rupture de stock critique en magasin / dépôt',
                  labelAr: 'تنبيه نفاد سلعة حيوية من المستودع',
                  val: alertStockRupture,
                  setVal: setAlertStockRupture,
                },
              ].map((ev, i) => (
                <label
                  key={i}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {isAr ? ev.labelAr : ev.label}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={ev.val}
                    onChange={(e) => ev.setVal(e.target.checked)}
                    className="w-4 h-4 rounded text-sky-600"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Alert History */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Journal des Alertes
            </span>
            <span className="text-xs text-slate-400 font-normal">({alerts.length})</span>
          </h2>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {alerts.slice(0, 10).map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 bg-slate-50/60 dark:bg-slate-900/40 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span>{a.title}</span>
                  <span className="text-[10px] text-slate-400 font-normal font-mono">
                    {new Date(a.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {a.message}
                </p>
                <div className="flex items-center justify-between pt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Transmis sur Telegram</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}

            {alerts.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400">
                Aucune alerte récente enregistrée.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

