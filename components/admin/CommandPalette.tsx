'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  Command,
  Truck,
  Users,
  FileText,
  Boxes,
  Settings,
  Banknote,
  MapPin,
  ShieldCheck,
  Send,
  Tag,
  Zap,
  ArrowRight,
  Smartphone,
  Warehouse,
  Calculator,
  Radar,
  Activity,
  ClipboardList,
  TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { setSavedSmartRole, setSavedWorkspaceMode, type SmartRoleId } from '@/lib/smart-alerts'

export interface CommandPaletteItem {
  id: string
  category: 'Fenêtres & Menus' | 'Vendeurs & Agences' | 'Clients' | 'Factures BL & Articles' | 'Espaces Intelligents (Cockpits)'
  title: string
  subtitle: string
  keywords: string
  badge?: string
  href?: string
  roleSwitch?: SmartRoleId
  action?: () => void
  icon: React.ComponentType<{ className?: string }>
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectAgency?: (agency: string) => void
}

export default function CommandPalette({
  open,
  onOpenChange,
  onSelectAgency,
}: CommandPaletteProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items: CommandPaletteItem[] = useMemo(
    () => [
      // Role Cockpits
      {
        id: 'role-magasinier',
        category: 'Espaces Intelligents (Cockpits)',
        title: 'Cockpit Magasinier — Quai de Chargement & Déchargement',
        subtitle: 'Conversion Préventes -> Chargement, Auto-Réconciliation Écart Soir & Stock Change',
        keywords: 'magasinier entrepot chargement dechargement ecart stock change',
        badge: 'Rôle: Magasinier',
        roleSwitch: 'magasinier',
        href: '/admin',
        icon: Warehouse,
      },
      {
        id: 'role-comptable',
        category: 'Espaces Intelligents (Cockpits)',
        title: 'Guichet Clôture Vendeur (60s) — Comptable & Caissier',
        subtitle: 'Clôture vendeur unifiée + Radar Chèques & Crédits + Bon de Décharge A4',
        keywords: 'comptable caissier cloture guichet cheque impaye decharge',
        badge: 'Rôle: Comptable',
        roleSwitch: 'comptable',
        href: '/admin/comptabilite/cloture',
        icon: Calculator,
      },
      {
        id: 'role-superviseur',
        category: 'Espaces Intelligents (Cockpits)',
        title: 'Pilotage Commercial en Direct — Superviseur Commercial',
        subtitle: 'Carte de la flotte & motifs de non-achat + Indicateur Run-rate quotidien + Simulateur Promos',
        keywords: 'superviseur commercial gps carte visites objectifs run rate commissions',
        badge: 'Rôle: Superviseur',
        roleSwitch: 'superviseur',
        href: '/admin',
        icon: Radar,
      },
      {
        id: 'role-mobile',
        category: 'Espaces Intelligents (Cockpits)',
        title: 'Flux Base de Données Vendeurs Mobile — Consultations BL & Préventes',
        subtitle: 'Réception en temps réel des ventes et préventes des vendeurs via la base de données partagée Supabase',
        keywords: 'mobile vendeur sync database bl prevente',
        badge: 'DB Sync',
        href: '/admin/sales?mode=consultations',
        icon: Smartphone,
      },

      // Windows & Menus
      {
        id: 'win-pos-terminal',
        category: 'Fenêtres & Menus',
        title: 'Terminal Mobile POS — Vente Directe & Facturation',
        subtitle: 'POS > Terminal & Ventes POS (Vente Embarquée, Encaissement & Clôture Journée)',
        keywords: 'pos terminal vente mobile pda caisse نقطة البيع بيع متنقل',
        badge: 'POS',
        href: '/sales/new',
        icon: Smartphone,
      },
      {
        id: 'win-pos-demandes-chg',
        category: 'Fenêtres & Menus',
        title: 'Demandes & Validation de Chargement POS (J+1)',
        subtitle: 'POS > Chargement POS (Demandes Téléphones Vendeurs & Préparation Magasinier)',
        keywords: 'pos chargement demandes preparation magasinier طلبات تحضير الشحن الهاتف',
        badge: 'POS',
        href: '/admin/loading?tab=pos_requests',
        icon: Truck,
      },
      {
        id: 'win-pos-permissions',
        category: 'Fenêtres & Menus',
        title: 'Autorisations & Permissions Application Mobile POS',
        subtitle: 'POS > Permissions, Droits Terrain, Règlements & Restrictions par Vendeur',
        keywords: 'pos permissions mobile autorisations vendeurs صلاحيات اذونات تطبيق الموبايل',
        badge: 'POS',
        href: '/admin/vendeurs/mobile-permissions',
        icon: ShieldCheck,
      },
      {
        id: 'win-pos-sync-health',
        category: 'Fenêtres & Menus',
        title: 'Santé Synchronisation & Flotte POS (Sync Health)',
        subtitle: 'POS > Supervision Terminaux Vendeurs, Files Offline, Erreurs Sync & Versions App',
        keywords: 'pos sync health sante synchronisation flotte pda versions offline مراقبة صحة المزامنة اجهزة البائعين',
        badge: 'SYNC',
        href: '/admin/sync-health',
        icon: Activity,
      },
      {
        id: 'win-admin-fleet',
        category: 'Fenêtres & Menus',
        title: 'Tableau de Flotte & GPS Live (Desktop)',
        subtitle: 'Desktop > Flotte, Cartes de Suivi, Radar de Couverture Par Secteurs & Administration Véhicules',
        keywords: 'fleet flotte gps live carte vehicules tracage sectors couverture administration مراقبة مركبات خريطة تغطية قطاعات',
        badge: 'FLOTTE',
        href: '/admin/fleet',
        icon: Radar,
      },
      {
        id: 'win-pos-audit-log',
        category: 'Fenêtres & Menus',
        title: 'Journal d’Audit Terrain POS',
        subtitle: 'POS > Audit Terrain, Opérations Vendeurs, Écarts, Modif Prix & Remises',
        keywords: 'pos audit journal terrain historique ventes modifications prix remises offline مراجعة سجل التدقيق',
        badge: 'AUDIT',
        href: '/admin/audit-log',
        icon: ClipboardList,
      },
      {
        id: 'win-profitability',
        category: 'Fenêtres & Menus',
        title: 'Rentabilité & Bénéfice Net par Tournée (الأرباح الصافية)',
        subtitle: 'Finance > CA Net, COGS, Marge Brute, Change Net, Dépenses Route & Commissions par Vendeur/Secteur/Client',
        keywords: 'rentabilite benefice net marge cogs profit tournee camion vendeur secteur client ربح صافي ربحية هامش',
        badge: 'Finance',
        href: '/admin/finance/profitability',
        icon: TrendingUp,
      },
      {
        id: 'win-cloture',
        category: 'Fenêtres & Menus',
        title: 'Guichet Clôture Vendeur & Réconciliation Quai',
        subtitle: 'Comptabilité > Clôture Journalière Unifiée (Espèces, Chèques, Charges, Écart Stock)',
        keywords: 'cloture vendeur guichet caisse decharge qr تصفية البائع',
        badge: 'Nouveau',
        href: '/admin/comptabilite/cloture',
        icon: Banknote,
      },
      {
        id: 'win-minventaire',
        category: 'Fenêtres & Menus',
        title: 'Inventaire Physique & Recalcul Stock',
        subtitle: 'Outils > Inventaire (Par Référence, Code Barre, Désignation, Modifications)',
        keywords: 'inventaire stock recalcul جرد مخزون',
        badge: 'Outils',
        href: '/admin/inventory?mode=recalcule',
        icon: Boxes,
      },
      {
        id: 'win-tarifs',
        category: 'Fenêtres & Menus',
        title: 'Tarifs & Simulateur de Promotions Intelligentes',
        subtitle: 'Outils > Fiche de Tarifs Client, Remise Sur Valeur & Groupes Promo [Mobile]',
        keywords: 'tarifs promotions remise sur valeur groupepromo marge عروض اسعار خصم',
        badge: 'Outils',
        href: '/admin/tarifs?view=remise_valeur',
        icon: Tag,
      },
      {
        id: 'win-edituser',
        category: 'Fenêtres & Menus',
        title: 'Gestion Utilisateurs & Modèles de Rôles',
        subtitle: 'Gestion > Utilisateurs > Modifier (Vendeur Gros, Détail, Magasinier, Comptable)',
        keywords: 'utilisateurs permissions roles templates صلاحيات مستخدمين قوالب',
        badge: 'Gestion',
        href: '/admin/users/edit',
        icon: ShieldCheck,
      },
      {
        id: 'win-userpermissions',
        category: 'Fenêtres & Menus',
        title: 'Matrice des Autorisations & Permissions Menus',
        subtitle: 'Gestion > Utilisateurs > Autorisations (Menus Desktop + Permissions Mobile)',
        keywords: 'autorisations permissions menus roles صلاحيات القوائم',
        badge: 'Gestion',
        href: '/admin/permissions',
        icon: ShieldCheck,
      },
      {
        id: 'win-preparations',
        category: 'Fenêtres & Menus',
        title: 'Préparations de Chargement (Préventes -> Camions)',
        subtitle: 'Outils > Transferts de Stock > Validation des Préparations en 1 clic',
        keywords: 'preparations chargement preventes transferts camion تحضير الشحن',
        badge: 'Magasinier',
        href: '/admin/transfers?mode=preparations',
        icon: Truck,
      },
      {
        id: 'win-changes',
        category: 'Fenêtres & Menus',
        title: 'Changes & Retour Usine (Stock Périmé / Avarié)',
        subtitle: 'Outils > Changes > Portail Unifié Stock Change -> Bon de Retour Usine',
        keywords: 'changes perime casse retour usine شونج توالف مرتجع مصنع',
        badge: 'Magasinier',
        href: '/admin/exchanges?view=saisie',
        icon: Boxes,
      },
      {
        id: 'win-visites',
        category: 'Fenêtres & Menus',
        title: 'Suivi Visites & Carte GPS Live (Motifs de Non-Achat)',
        subtitle: 'Ventes > Visites > Suivi GPS des Camions & Alertes Refus Clients',
        keywords: 'visites gps carte maps motifs refus زيارات خريطة اسباب عدم الشراء',
        badge: 'Superviseur',
        href: '/admin/ventes/visites',
        icon: MapPin,
      },
      {
        id: 'win-objectifs',
        category: 'Fenêtres & Menus',
        title: 'Objectifs / Mois & Indicateur Run-Rate Quotidien',
        subtitle: 'Situations > Objectifs / Mois (Progression temps réel & cadence requise)',
        keywords: 'objectifs mois run rate progression اهداف الشهر',
        badge: 'Superviseur',
        href: '/admin/objectives',
        icon: Zap,
      },
      {
        id: 'win-commissions',
        category: 'Fenêtres & Menus',
        title: 'Commissions Vendeurs — Détecteur Erreur Marge / P.Min',
        subtitle: 'Gestion > Commission > Contrôle Marge & Prix Minimum avant sauvegarde',
        keywords: 'commissions marge prix minimum erreur عمولات هامش ربح',
        badge: 'Superviseur',
        href: '/admin/commissions',
        icon: Banknote,
      },
      {
        id: 'win-telegram',
        category: 'Fenêtres & Menus',
        title: 'Chaine Telegram — Centre d’Alertes Intelligentes en Temps Réel',
        subtitle: 'Outils > Chaine Telegram (Supp.Ticket, Chèque Impayé, Écart Stock, Remise)',
        keywords: 'telegram alertes notifications bot chaine تلغرام تنبيهات',
        badge: 'Admin',
        href: '/admin/settings?view=telegram',
        icon: Send,
      },

      // Sellers / Agencies
      {
        id: 'vend-105',
        category: 'Vendeurs & Agences',
        title: '105: SAID KENCHOUR — Secteur Beni Enssar / Nador',
        subtitle: 'Vendeur Mobile Actif · CA Jour: 18 450 DH · 19/24 Visites · Ouvrir Clôture ou Agence',
        keywords: '105 said kenchour beni enssar vendeur سعيد كنشور بني انصار',
        badge: 'Code 105',
        href: '/admin/comptabilite/cloture?seller=105',
        action: () => onSelectAgency?.('105:SAID KENCHOUR'),
        icon: Truck,
      },
      {
        id: 'vend-235',
        category: 'Vendeurs & Agences',
        title: '235: BACHAOU MOHAMED — Secteur Azghenghane / Segangan',
        subtitle: 'Vendeur Mobile Actif · CA Jour: 14 820 DH · 16/21 Visites · Ouvrir Clôture',
        keywords: '235 bachaou mohamed azghenghane segangan vendeur بشعو محمد ازغنغان',
        badge: 'Code 235',
        href: '/admin/comptabilite/cloture?seller=235',
        icon: Truck,
      },
      {
        id: 'vend-027',
        category: 'Vendeurs & Agences',
        title: '027: ABDELAILAH BOUKATCHA — Secteur Nador Centre',
        subtitle: 'Vendeur Gros/Détail · CA Jour: 22 190 DH · Ouvrir Clôture ou Basculer Agence',
        keywords: '027 abdelailah boukatcha nador vendeur بوكطشة',
        badge: 'Code 027',
        href: '/admin/comptabilite/cloture?seller=027',
        action: () => onSelectAgency?.('027:ABDELAILAH BOUKATCHA'),
        icon: Truck,
      },

      // Clients
      {
        id: 'cli-101',
        category: 'Clients',
        title: '101 — Épicerie Al Amal (Beni Enssar)',
        subtitle: 'Plafond Crédit: 5 000 DH · Solde: 1 200 DH · Tarif Détail',
        keywords: '101 epicerie al amal beni enssar client',
        badge: 'Client #101',
        href: '/admin/clients',
        icon: Users,
      },
      {
        id: 'cli-1330',
        category: 'Clients',
        title: '1330 — ZAKARIA EL BARKANI (Azghenghane)',
        subtitle: 'Plafond Crédit: 12 000 DH · Solde: 3 450 DH · Tarif Demi-Gros',
        keywords: '1330 zakaria el barkani azghenghane client',
        badge: 'Client #1330',
        href: '/admin/clients',
        icon: Users,
      },
      {
        id: 'cli-1402',
        category: 'Clients',
        title: '1402 — SUPERMARCHÉ RIF (Nador Centre)',
        subtitle: 'Plafond Crédit: 25 000 DH · Solde: 8 450 DH · Tarif Gros',
        keywords: '1402 supermarche rif nador client',
        badge: 'Client #1402',
        href: '/admin/clients',
        icon: Users,
      },

      // Invoices & Products
      {
        id: 'art-achats-stock-screen',
        category: 'Factures BL & Articles',
        title: 'Articles — Achats, Fournisseurs, Coûts & Stock',
        subtitle: 'Fournisseurs, Prix d’achat HT/TTC, Remises, Ristournes, Emballages, PMP & Stock Min',
        keywords: 'achats stock article fournisseur prix achat tva marge pmp stock min rupture الشراء المخزون المورد',
        badge: 'Achats & Stock',
        href: '/admin/products/achats-stock',
        icon: Boxes,
      },
      {
        id: 'art-1022',
        category: 'Factures BL & Articles',
        title: '1022 CENTRALE JIBI *24 (Commerce & Tarifs)',
        subtitle: 'PU Secteur / Grossiste / POS · Promotions · Code-barres · Arabe',
        keywords: '1022 centrale jibi 24 article produit commerce tarif حليبي سنترال',
        badge: 'Commerce',
        href: '/admin/products',
        icon: Boxes,
      },
      {
        id: 'art-1010',
        category: 'Factures BL & Articles',
        title: '1010 LP SALIM ELO 47CL (Réf: ART-1010)',
        subtitle: 'Colisage ×24 · PU Détail: 3,50 DH · PU Gros: 3,20 DH · Stock Dépôt: 2 880 u.',
        keywords: '1010 lp salim elo 47cl lait uht حليب سليم',
        badge: 'Colis ×24',
        href: '/admin/products',
        icon: Boxes,
      },
      {
        id: 'bl-9934',
        category: 'Factures BL & Articles',
        title: 'BL #9934 — Vente 105:SAID KENCHOUR -> Épicerie Al Amal',
        subtitle: 'Montant: 2 840,00 DH (ESPECE) · 17/10/2026 09:42 · 4 Articles',
        keywords: 'bl 9934 facture livraison فاتورة وصل تسليم',
        badge: '2 840 DH',
        href: '/admin/sales?mode=consultations',
        icon: FileText,
      },
    ],
    [onSelectAgency]
  )

  const filtered = useMemo(() => {
    if (!query.trim()) return items
    const q = query.toLowerCase().trim()
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        it.keywords.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
    )
  }, [items, query])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query, open])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40)
    } else {
      setQuery('')
    }
  }, [open])

  // Global keyboard listener for Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
      } else if (open && e.key === 'Escape') {
        e.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onOpenChange])

  const executeItem = (item: CommandPaletteItem) => {
    if (item.roleSwitch) {
      setSavedWorkspaceMode('smart')
      setSavedSmartRole(item.roleSwitch)
      toast.success(`Basculé vers l'espace intelligent : ${item.badge || item.title}`)
    }
    if (item.action) {
      item.action()
    }
    if (item.href) {
      router.push(item.href)
    }
    onOpenChange(false)
  }

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (filtered.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const current = filtered[selectedIndex]
      if (current) executeItem(current)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start justify-center pt-4 sm:pt-16 p-2 sm:p-4 animate-in fade-in duration-150"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-6rem)] rounded-xl border border-slate-300 bg-white shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleListKeyDown}
      >
        {/* Top Search Bar */}
        <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 bg-[#f8fafc]">
          <Search className="h-4 w-4 sm:h-5 sm:w-5 text-[#0284c7] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Recherche SALGES : client, vendeur (105), BL, article..."
            className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="sm:hidden px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-600"
          >
            ✕
          </button>
          <kbd className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-mono text-slate-500">
            ESC
          </kbd>
        </div>

        {/* Quick Filter Pills */}
        <div className="px-3 sm:px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap text-[11px]">
          <span className="text-slate-400 font-semibold mr-1 shrink-0">Accès rapide :</span>
          {[
            { label: '105: SAID KENCHOUR', q: '105' },
            { label: '235: BACHAOU', q: '235' },
            { label: 'Inventaire & Stock', q: 'Inventaire' },
            { label: 'Tarifs & Promos', q: 'Tarifs' },
            { label: 'Guichet Clôture', q: 'Clôture' },
            { label: 'Rentabilité Nette', q: 'Rentabilité' },
            { label: '1022 JIBI *24', q: '1022' },
            { label: 'Telegram Alerts', q: 'Telegram' },
          ].map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={() => setQuery(pill.q)}
              className="shrink-0 px-2 py-0.5 rounded-full border border-slate-200 bg-white hover:border-sky-400 hover:text-sky-700 text-slate-600 transition cursor-pointer"
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div className="flex-1 min-h-0 max-h-[65dvh] sm:max-h-[420px] overflow-y-auto divide-y divide-slate-100 p-1.5 sm:p-2">
          {filtered.length === 0 ? (
            <div className="py-10 sm:py-12 px-3 text-center text-xs text-slate-400">
              Aucun résultat pour &ldquo;{query}&rdquo; — essayez un code vendeur (105) ou un nom d&apos;écran (Tarifs, Inventaire)
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon
              const isSelected = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => {
                    setSelectedIndex(idx)
                    if (item.href) router.prefetch(item.href)
                  }}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between gap-2 sm:gap-3 rounded-lg px-2.5 sm:px-3 py-2.5 text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#e0f2fe] text-[#0369a1]'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isSelected
                          ? 'bg-[#0284c7] text-white border-[#0284c7]'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <span className="text-xs font-bold truncate">{item.title}</span>
                        <span className="hidden sm:inline text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 font-medium shrink-0">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {item.badge && (
                      <span
                        className={`hidden xs:inline-block sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-[#0284c7] text-white'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    <ArrowRight
                      className={`h-3.5 w-3.5 ${
                        isSelected ? 'text-[#0284c7]' : 'text-slate-300'
                      }`}
                    />
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="hidden sm:flex px-4 py-2 bg-[#f8fafc] border-t border-slate-200 items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <strong className="font-mono text-slate-700">↑↓</strong> Naviguer
            </span>
            <span>
              <strong className="font-mono text-slate-700">Enter</strong> Ouvrir
            </span>
            <span>
              <strong className="font-mono text-slate-700">Ctrl+K</strong> Recherche rapide
            </span>
          </div>
          <div className="flex items-center gap-1 text-sky-700 font-semibold">
            <Command className="h-3.5 w-3.5" />
            <span>SALGES Smart Command Palette</span>
          </div>
        </div>
      </div>
    </div>
  )
}
