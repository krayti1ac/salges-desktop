"use client"

import React, { useState, useEffect } from "react"
import { salgesConfirm } from "@/lib/ui-dialogs"
import {
  Gift,
  Sparkles,
  Plus,
  RefreshCw,
  Search,
  Package,
  TrendingUp,
  Save,
  Trash2,
  Edit2,
} from "lucide-react"
import { toast } from "sonner"
import {
  getPromotions,
  savePromotions,
  togglePromotion,
  type PromotionRule,
  type PromoType,
} from "@/lib/actions/promotions"
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/context/LanguageContext"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"

export default function PromotionsAdminPage() {
  const { isAr } = useLanguage()
  const [promotions, setPromotions] = useState<PromotionRule[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [editingPromo, setEditingPromo] = useState<PromotionRule | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const loadPromotions = async () => {
    setLoading(true)
    try {
      const data = await getPromotions()
      setPromotions(data)
    } catch {
      toast.error("Impossible de charger les promotions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPromotions()
  }, [])

  const handleToggle = async (promo: PromotionRule) => {
    const updatedStatus = !promo.isActive
    try {
      const res = await togglePromotion(promo.id, updatedStatus)
      if (res.success) {
        setPromotions((prev) => {
          const next = prev.map((p) => (p.id === promo.id ? { ...p, isActive: updatedStatus } : p))
          try {
            window.dispatchEvent(new CustomEvent('salges_promotions_updated', { detail: next }))
            window.dispatchEvent(new Event('storage'))
          } catch {}
          return next
        })
        toast.success(
          updatedStatus
            ? `Promotion "${promo.titleFr}" activée ✓`
            : `Promotion "${promo.titleFr}" désactivée`
        )
      } else {
        toast.error(res.error || "Erreur de mise à jour")
      }
    } catch {
      toast.error("Erreur de connexion")
    }
  }

  const handleOpenEdit = (promo: PromotionRule) => {
    setEditingPromo({ ...promo })
    setIsNew(false)
  }

  const handleOpenNew = () => {
    setEditingPromo({
      id: `promo-custom-${Date.now()}`,
      titleAr: "",
      titleFr: "",
      description: "",
      promoType: "buy_x_get_y",
      isActive: true,
      triggerProductCodes: [],
      minQuantity: 10,
      rewardProductCode: "1160",
      rewardDesignation: "JAMILA GRENADINE 165G",
      rewardQtyPerTier: 1,
      maxFreePerSale: 10,
    })
    setIsNew(true)
  }

  const handleSaveModal = async () => {
    if (!editingPromo) return
    if (!editingPromo.titleFr || !editingPromo.titleAr) {
      toast.error("Veuillez renseigner les titres en Arabe et en Français")
      return
    }
    if (!editingPromo.rewardProductCode || editingPromo.minQuantity <= 0) {
      toast.error("Veuillez renseigner un seuil valide et un article gratuit")
      return
    }

    setIsSaving(true)
    try {
      let updatedList: PromotionRule[]
      if (isNew) {
        updatedList = [editingPromo, ...promotions]
      } else {
        updatedList = promotions.map((p) => (p.id === editingPromo.id ? editingPromo : p))
      }

      const res = await savePromotions(updatedList)
      if (res.success) {
        setPromotions(updatedList)
        setEditingPromo(null)
        try {
          window.dispatchEvent(new CustomEvent('salges_promotions_updated', { detail: updatedList }))
          window.dispatchEvent(new Event('storage'))
        } catch {}
        toast.success(isNew ? "Nouvelle promotion créée avec succès !" : "Promotion modifiée avec succès !")
      } else {
        toast.error(res.error || "Erreur lors de l'enregistrement")
      }
    } catch {
      toast.error("Erreur inattendue")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await salgesConfirm("Êtes-vous sûr de vouloir supprimer cette promotion ?", { variant: 'danger' }))) return
    const updated = promotions.filter((p) => p.id !== id)
    try {
      const res = await savePromotions(updated)
      if (res.success) {
        setPromotions(updated)
        try {
          window.dispatchEvent(new CustomEvent('salges_promotions_updated', { detail: updated }))
          window.dispatchEvent(new Event('storage'))
        } catch {}
        toast.success("Promotion supprimée")
      } else {
        toast.error(res.error || "Erreur de suppression")
      }
    } catch {
      toast.error("Erreur de suppression")
    }
  }

  const filtered = promotions.filter((p) => {
    const q = searchQuery.toLowerCase()
    return (
      p.titleFr.toLowerCase().includes(q) ||
      p.titleAr.includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.rewardDesignation.toLowerCase().includes(q)
    )
  })

  const activeCount = promotions.filter((p) => p.isActive).length

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
            <Gift className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-zinc-900 dark:text-zinc-100">
                Moteur de Gratuités & Promotions Danone
              </h1>
              <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full border border-amber-300">
                Centrale Danone
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {isAr
                ? "محرك العروض الترويجية والكميات المجانية (10+1 / 24+2) المطبقة تلقائياً على شاحنات البيع والتذاكر"
                : "Configuration des offres promotionnelles et gratuités (10+1 / 24+2) appliquées automatiquement aux camions et tickets"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={loadPromotions}
            disabled={loading}
            className="gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Actualiser</span>
          </Button>
          <Button
            size="sm"
            onClick={handleOpenNew}
            className="gap-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إضافة عرض (Nouvelle Promotion)" : "Nouvelle Promotion"}</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500 font-medium">Promotions Actives Aujourd&apos;hui</p>
            <p className="text-2xl font-black text-amber-600 mt-1">{activeCount} / {promotions.length}</p>
            <p className="text-[11px] text-zinc-400">Synchronisées sur Mobile Vendeurs</p>
          </div>
          <Sparkles className="h-8 w-8 text-amber-400 opacity-60" />
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500 font-medium">Type d&apos;offre dominant</p>
            <p className="text-lg font-bold text-zinc-800 dark:text-zinc-200 mt-1">Palier Volume (10+1, 24+2)</p>
            <p className="text-[11px] text-emerald-600 font-medium">Ajout direct PU=0.00 DH</p>
          </div>
          <TrendingUp className="h-8 w-8 text-emerald-500 opacity-60" />
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500 font-medium">Article de gratuité principal</p>
            <p className="text-lg font-bold text-zinc-800 dark:text-zinc-200 mt-1">1160 - Jamila Grenadine</p>
            <p className="text-[11px] text-zinc-400">Boisson fermentée préférée</p>
          </div>
          <Package className="h-8 w-8 text-sky-500 opacity-60" />
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            type="text"
            placeholder="Rechercher une promotion par nom, code article ou description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 text-xs bg-white dark:bg-zinc-900"
          />
        </div>
      </div>

      {/* Promotions List */}
      <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20 text-center">Statut</TableHead>
              <TableHead>Promotion</TableHead>
              <TableHead className="text-center">Condition Palier</TableHead>
              <TableHead className="text-center">Gratuité Offerte</TableHead>
              <TableHead className="text-center text-right w-28">Plafond / BL</TableHead>
              <TableHead className="text-center w-44">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  Chargement des promotions...
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  Aucune promotion trouvée
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((promo) => (
                <TableRow key={promo.id}>
                  <TableCell className="text-center">
                    <button
                      onClick={() => handleToggle(promo)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${promo.isActive ? "bg-emerald-600" : "bg-zinc-300"}`}
                      title={promo.isActive ? "Désactiver" : "Activer"}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${promo.isActive ? "translate-x-5" : "translate-x-1"}`}
                      />
                    </button>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${promo.isActive ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"}`}
                        />
                        <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                          {promo.titleFr}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 font-arabic">
                        {promo.titleAr}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[10px] text-amber-800 dark:text-amber-300 font-bold uppercase tracking-wider">
                        Seuil: {promo.minQuantity} u
                      </span>
                      <span className="text-[10px] text-zinc-500 truncate max-w-[130px] leading-none">
                        {promo.promoType === "buy_x_get_y"
                          ? `Codes: ${(promo.triggerProductCodes || []).join(", ") || "Tous"}`
                          : `Famille: ${promo.triggerCategory || "Toutes"}`}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold uppercase tracking-wider">
                        +{promo.rewardQtyPerTier} / palier
                      </span>
                      <span className="text-[10px] text-zinc-600 dark:text-zinc-300 truncate max-w-[130px] leading-none">
                        {promo.rewardProductCode} - {promo.rewardDesignation.split("(")[0].trim()}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center text-right">
                    <span className="text-xs text-zinc-500">
                      {promo.maxFreePerSale ? `Max ${promo.maxFreePerSale}` : "Illimité"}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOpenEdit(promo)}
                        className="h-7 px-2 text-xs gap-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Edit2 className="h-3.5 w-3.5 text-zinc-600" />
                        <span>Modifier</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(promo.id)}
                        className="h-7 px-2 text-xs gap-1 hover:bg-red-50 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit / New Promotion Modal */}
      {editingPromo && (
        <Dialog open={true} onOpenChange={() => setEditingPromo(null)}>
          <DialogContent className="max-w-lg w-full rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Gift className="h-5 w-5 text-amber-600" />
                <span>
                  {isNew ? "Créer une Nouvelle Promotion Danone" : "Modifier la Promotion"}
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Titre Français :</label>
                  <Input
                    type="text"
                    value={editingPromo.titleFr}
                    onChange={(e) => setEditingPromo({ ...editingPromo, titleFr: e.target.value })}
                    placeholder="ex: Offre Jamila 10 + 1 Gratuit"
                    className="h-9 text-xs"
                  />
                </div>
                <div data-no-translate="true">
                  <label className="font-semibold block mb-1 font-arabic">العنوان بالعربية :</label>
                  <Input
                    type="text"
                    dir="rtl"
                    value={editingPromo.titleAr}
                    onChange={(e) => setEditingPromo({ ...editingPromo, titleAr: e.target.value })}
                    placeholder="مثال: عرض رايبي جميلة 10 + 1 مجاناً"
                    className="h-9 text-xs font-arabic"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Description / Commentaire :</label>
                <Input
                  type="text"
                  value={editingPromo.description}
                  onChange={(e) => setEditingPromo({ ...editingPromo, description: e.target.value })}
                  placeholder={
                    isAr
                      ? "مثال: عند شراء 10 علب رايبي جميلة تحصل على علبة مجانية"
                      : "ex: Pour l'achat de 10 unités Raibi Jamila, 1 unité offerte"
                  }
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Type de promotion :</label>
                  <select
                    value={editingPromo.promoType}
                    onChange={(e) => setEditingPromo({ ...editingPromo, promoType: e.target.value as PromoType })}
                    className="w-full h-9 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 text-xs font-medium"
                  >
                    <option value="buy_x_get_y">Achat Produit X -&gt; Gratuité Y (10+1)</option>
                    <option value="family_volume">Volume Famille Dérivés (24+2)</option>
                    <option value="order_total_gift">Cadeau Total Commande</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Seuil Déclencheur (Min Quantité) :</label>
                  <Input
                    type="number"
                    min="1"
                    value={editingPromo.minQuantity}
                    onChange={(e) => setEditingPromo({ ...editingPromo, minQuantity: Number(e.target.value) })}
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Code(s) Article(s) Déclencheur(s) :</label>
                  <Input
                    type="text"
                    value={(editingPromo.triggerProductCodes || []).join(", ")}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        triggerProductCodes: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    placeholder="ex: 1160 ou 1010, 1011"
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Famille Déclencheur (si applicable) :</label>
                  <Input
                    type="text"
                    value={editingPromo.triggerCategory || ""}
                    onChange={(e) => setEditingPromo({ ...editingPromo, triggerCategory: e.target.value })}
                    placeholder="ex: Dérive ou UHT"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 space-y-2">
                <p className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Gift className="h-4 w-4" />
                  <span>Détail de la Gratuité Offerte (PU: 0,00 DH) :</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold block mb-0.5">Code Article Cadeau :</label>
                    <Input
                      type="text"
                      value={editingPromo.rewardProductCode}
                      onChange={(e) => setEditingPromo({ ...editingPromo, rewardProductCode: e.target.value })}
                      placeholder="1160"
                      className="h-8 text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[11px] font-semibold block mb-0.5">Désignation Cadeau :</label>
                    <Input
                      type="text"
                      value={editingPromo.rewardDesignation}
                      onChange={(e) => setEditingPromo({ ...editingPromo, rewardDesignation: e.target.value })}
                      placeholder="JAMILA GRENADINE 165G"
                      className="h-8 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold block mb-0.5">Qté Offerte par Palier :</label>
                    <Input
                      type="number"
                      min="1"
                      value={editingPromo.rewardQtyPerTier}
                      onChange={(e) => setEditingPromo({ ...editingPromo, rewardQtyPerTier: Number(e.target.value) })}
                      className="h-8 text-xs font-mono font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold block mb-0.5">Plafond Max / Vente :</label>
                    <Input
                      type="number"
                      min="1"
                      value={editingPromo.maxFreePerSale || 10}
                      onChange={(e) => setEditingPromo({ ...editingPromo, maxFreePerSale: Number(e.target.value) })}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingPromo(null)}
                className="text-xs"
              >
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={handleSaveModal}
                disabled={isSaving}
                className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isSaving ? "Enregistrement..." : "Enregistrer la Promotion"}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
