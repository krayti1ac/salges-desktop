'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { formatAmount, formatPhone } from '@/lib/utils'
import { DAY_NAMES_FR, DAY_NAMES_AR, type DayOfWeek } from '@/lib/visit-scheduler'
import type { AdminSeller, AdminClotureResult } from '@/lib/types/admin'
import { useLiveAgencies, useLiveSectors } from '@/lib/use-live-master-data'
import {
  getSellersForAdmin,
  getAgenciesForSelect,
  getSectorsForAdmin,
  createSeller,
  updateSeller,
  validateSellerDailyCloture,
  getSellerById,
} from '@/lib/actions/admin'
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Plus,
  Receipt,
  Phone,
  MapPin,
  Edit3,
  CheckCircle2,
  Clock,
  XCircle,
  ClipboardList,
} from 'lucide-react'

interface SellerFormInput {
  full_name: string
  seller_code: string
  phone: string
  agency_id: string
  pin: string
  sector_ids: string[]
  rest_day?: number
}

interface ClotureState {
  open: boolean
  sellerId: string
  sellerName: string
  sellerCode: string
  actualCash: string
  result: AdminClotureResult | null
  submitting: boolean
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  active: { label: 'Actif', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400', icon: CheckCircle2 },
  idle: { label: 'Inactif', color: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400', icon: Clock },
  offline: { label: 'Hors ligne', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400', icon: XCircle },
}

export default function AdminSellersPage() {
  const liveAgencies = useLiveAgencies()
  const liveSectors = useLiveSectors(true)
  const [sellers, setSellers] = useState<AdminSeller[]>([])
  const [agencies, setAgencies] = useState<{ id: string; code: string; name: string }[]>([])
  const [allSectors, setAllSectors] = useState<{ id: string; agency_id: string; code: string; name: string }[]>([])

  const effectiveAgencies = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>()
    for (const a of agencies) map.set(a.id || a.code, a)
    for (const name of liveAgencies.allAgencies) {
      const code = name.includes(':') ? name.split(':')[0].trim() : name
      const exists = Array.from(map.values()).some((a) => a.name === name || a.code === code)
      if (!exists) map.set(name, { id: name, code, name })
    }
    return Array.from(map.values())
  }, [agencies, liveAgencies.allAgencies])

  const effectiveSectors = useMemo(() => {
    const map = new Map<string, { id: string; agency_id: string; code: string; name: string }>()
    for (const s of allSectors) map.set(s.id || s.code, s)
    for (const s of liveSectors) {
      if (!map.has(s.id) && !map.has(s.code)) {
        map.set(s.id || s.code, { id: s.id || s.code, agency_id: '', code: s.code, name: s.nom })
      }
    }
    return Array.from(map.values())
  }, [allSectors, liveSectors])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedSeller, setSelectedSeller] = useState<AdminSeller | null>(null)

  const [form, setForm] = useState<SellerFormInput>({
    full_name: '',
    seller_code: '',
    phone: '',
    agency_id: '',
    pin: '',
    sector_ids: [],
    rest_day: 0,
  })

  const [cloture, setCloture] = useState<ClotureState>({
    open: false,
    sellerId: '',
    sellerName: '',
    sellerCode: '',
    actualCash: '',
    result: null,
    submitting: false,
  })

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [sellersData, agenciesData, sectorsData] = await Promise.all([
        getSellersForAdmin(),
        getAgenciesForSelect(),
        getSectorsForAdmin(),
      ])
      sellersData.sort((a, b) => a.seller_code.localeCompare(b.seller_code, undefined, { numeric: true, sensitivity: 'base' }))
      agenciesData.sort((a, b) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))
      sectorsData.sort((a, b) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))
      setSellers(sellersData)
      setAgencies(agenciesData)
      setAllSectors(sectorsData)
    } catch {
      toast.error('Erreur lors du chargement des données')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const openCreateModal = () => {
    setForm({ full_name: '', seller_code: '', phone: '', agency_id: agencies[0]?.id || '', pin: '', sector_ids: [], rest_day: 0 })
    setCreateOpen(true)
  }

  const openEditModal = async (seller: AdminSeller) => {
    const fullSeller = await getSellerById(seller.id)
    if (!fullSeller) {
      toast.error('Erreur lors du chargement du vendeur')
      return
    }
    setSelectedSeller(fullSeller)
    setForm({
      full_name: fullSeller.full_name,
      seller_code: fullSeller.seller_code,
      phone: fullSeller.phone || '',
      agency_id: fullSeller.agency_id,
      pin: '',
      sector_ids: fullSeller.sectors.map((s) => s.id),
      rest_day: fullSeller.rest_day ?? 0,
    })
    setEditOpen(true)
  }

  const handleCreate = async () => {
    setSubmitting(true)
    try {
      const result = await createSeller({
        full_name: form.full_name,
        seller_code: form.seller_code,
        phone: form.phone || null,
        agency_id: form.agency_id,
        pin: form.pin || undefined,
        sectors: form.sector_ids,
        rest_day: form.rest_day,
      })
      if (result.success) {
        toast.success('Vendeur créé avec succès')
        setCreateOpen(false)
        fetchAll()
      } else {
        toast.error(result.error || 'Erreur lors de la création')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdate = async () => {
    if (!selectedSeller) return
    setSubmitting(true)
    try {
      const result = await updateSeller(selectedSeller.id, {
        seller_code: form.seller_code || selectedSeller.seller_code,
        full_name: form.full_name,
        phone: form.phone || null,
        pin: form.pin.trim() || undefined,
        sectors: form.sector_ids,
        rest_day: form.rest_day,
      })
      if (result.success) {
        toast.success('Vendeur mis à jour')
        setEditOpen(false)
        fetchAll()
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const openClotureModal = (seller: AdminSeller) => {
    setCloture({
      open: true,
      sellerId: seller.id,
      sellerName: seller.full_name,
      sellerCode: seller.seller_code,
      actualCash: '',
      result: null,
      submitting: false,
    })
  }

  const handleCloture = async () => {
    if (!cloture.sellerId) return
    const amount = parseFloat(cloture.actualCash)
    if (isNaN(amount) || amount < 0) {
      toast.error('Veuillez saisir un montant valide')
      return
    }
    setCloture((prev) => ({ ...prev, submitting: true }))
    try {
      const result = await validateSellerDailyCloture(cloture.sellerId, amount)
      setCloture((prev) => ({ ...prev, result, submitting: false }))
      if (result.success) {
        toast.success('Clôture validée avec succès')
      } else {
        toast.error(result.error || 'Erreur lors de la clôture')
      }
    } catch {
      setCloture((prev) => ({ ...prev, submitting: false }))
      toast.error('Erreur lors de la validation')
    }
  }

  const filteredSectors = useMemo(
    () => {
      const agencyFiltered = effectiveSectors.filter((s) => !s.agency_id || s.agency_id === form.agency_id)
      return agencyFiltered.length > 0 ? agencyFiltered : effectiveSectors
    },
    [effectiveSectors, form.agency_id]
  )

  const activeSellers = useMemo(() => sellers.filter((s) => s.status === 'active').length, [sellers])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestion des Vendeurs</h1>
          <p className="text-muted-foreground">
            {sellers.length} vendeurs enregistrés ({activeSellers} actifs)
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau Vendeur
        </Button>
      </div>

      {loading ? (
        <div className="rounded-md border border-border bg-background shadow-xs">
          <Table>
            <TableBody>
              {Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-20" />
                  </TableCell>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-40" />
                  </TableCell>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                  <TableCell className="h-10">
                    <Skeleton className="h-4 w-20" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-md border border-border bg-background shadow-xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-48">Vendeur</TableHead>
                <TableHead className="w-52">Téléphone & Agence</TableHead>
                <TableHead className="text-center w-24">Statut</TableHead>
                <TableHead className="text-right w-40">Ventes / Espèce</TableHead>
                <TableHead className="text-center w-32">Secteurs</TableHead>
                <TableHead className="text-center w-40">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sellers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    Aucun vendeur trouvé
                  </TableCell>
                </TableRow>
              ) : (
                sellers.map((seller) => {
                  const statusCfg = STATUS_CONFIG[seller.status] || STATUS_CONFIG.idle
                  const StatusIcon = statusCfg.icon
                  const agencyName = agencies.find((a) => a.id === seller.agency_id)?.name || '-'
                  return (
                    <TableRow key={seller.id} className="hover:bg-muted/50">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm">{seller.full_name}</span>
                          <span className="text-xs text-muted-foreground font-mono">
                            Code: {seller.seller_code}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {formatPhone(seller.phone)}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            {agencyName}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${statusCfg.color}`}>
                          <StatusIcon className="h-3 w-3" />
                          {statusCfg.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-xs text-muted-foreground">Ventes</span>
                          <span className="font-mono font-semibold text-sm">{formatAmount(seller.todayRevenue)}</span>
                          <span className="text-xs text-muted-foreground">Espèce</span>
                          <span className="font-mono font-semibold text-sm text-green-600">{formatAmount(seller.todayCash)}</span>
                          <span className="text-xs text-muted-foreground">Camion</span>
                          <span className="font-mono font-semibold text-sm">{formatAmount(seller.truckStockValue)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {seller.sectors.length > 0 ? (
                          <div className="flex flex-wrap justify-center gap-1">
                            {seller.sectors.map((s) => (
                              <Badge key={s.id} variant="outline" className="text-xs">
                                {s.code}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => openEditModal(seller)}
                          >
                            <Edit3 className="mr-1 h-3.5 w-3.5" />
                            <span>Modifier</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => openClotureModal(seller)}
                          >
                            <ClipboardList className="mr-1 h-3.5 w-3.5" />
                            <span>Clôture</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouveau Vendeur</DialogTitle>
            <DialogDescription>Créer un compte vendeur avec accès Mobile</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Nom complet</Label>
              <Input
                id="create-name"
                value={form.full_name}
                onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                placeholder="Ex: SAID ALI"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-code">Code vendeur</Label>
              <Input
                id="create-code"
                value={form.seller_code}
                onChange={(e) => setForm((prev) => ({ ...prev, seller_code: e.target.value.toUpperCase() }))}
                placeholder="Ex: 105"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-phone">Téléphone</Label>
              <Input
                id="create-phone"
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="06XXXXXXXX"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-agency">Agence</Label>
              <Select
                value={form.agency_id}
                onValueChange={(v) => v && setForm((prev) => ({ ...prev, agency_id: v, sector_ids: [] }))}
              >
                <SelectTrigger id="create-agency">
                  <SelectValue placeholder="Sélectionner une agence" />
                </SelectTrigger>
                <SelectContent>
                  {effectiveAgencies.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.code} - {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-rest-day">Jour de Repos Vendeur</Label>
              <Select value={String(form.rest_day ?? 0)} onValueChange={(val) => setForm((prev) => ({ ...prev, rest_day: parseInt(val || '0', 10) }))}>
                <SelectTrigger id="create-rest-day">
                  <SelectValue placeholder="Choisir le jour de repos" />
                </SelectTrigger>
                <SelectContent>
                  {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {DAY_NAMES_FR[d]} ({DAY_NAMES_AR[d]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-pin">PIN (optionnel, min. 4 caractères)</Label>
              <Input
                id="create-pin"
                type="password"
                value={form.pin}
                onChange={(e) => setForm((prev) => ({ ...prev, pin: e.target.value }))}
                placeholder="PIN de connexion Mobile"
              />
            </div>
            <div className="grid gap-2">
              <Label>Secteurs assignés</Label>
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-lg border border-border p-2">
                {filteredSectors.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sélectionnez une agence d&apos;abord</p>
                ) : (
                  filteredSectors.map((s) => {
                    const checked = form.sector_ids.includes(s.id)
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors ${
                          checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="rounded"
                          checked={checked}
                          onChange={(e) => {
                            setForm((prev) => ({
                              ...prev,
                              sector_ids: e.target.checked
                                ? [...prev.sector_ids, s.id]
                                : prev.sector_ids.filter((id) => id !== s.id),
                            }))
                          }}
                        />
                        <span>
                          {s.code} - {s.name}
                        </span>
                      </label>
                    )
                  })
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleCreate} disabled={submitting}>
              {submitting ? 'Création...' : 'Créer le vendeur'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Modifier le vendeur</DialogTitle>
            <DialogDescription>
              {selectedSeller?.seller_code} - {selectedSeller?.full_name}
            </DialogDescription>
          </DialogHeader>
          {selectedSeller && (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Nom complet</Label>
                <Input
                  id="edit-name"
                  value={form.full_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-phone">Téléphone</Label>
                <Input
                  id="edit-phone"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-pin">Nouveau PIN / Mot de passe</Label>
                <Input
                  id="edit-pin"
                  type="password"
                  value={form.pin}
                  onChange={(e) => setForm((prev) => ({ ...prev, pin: e.target.value }))}
                  placeholder="Laisser vide pour conserver l'actuel"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-rest-day">Jour de Repos Vendeur</Label>
                <Select value={String(form.rest_day ?? 0)} onValueChange={(val) => setForm((prev) => ({ ...prev, rest_day: parseInt(val || '0', 10) }))}>
                  <SelectTrigger id="edit-rest-day">
                    <SelectValue placeholder="Choisir le jour de repos" />
                  </SelectTrigger>
                  <SelectContent>
                    {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {DAY_NAMES_FR[d]} ({DAY_NAMES_AR[d]})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Secteurs assignés</Label>
                <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-lg border border-border p-2">
                  {allSectors
                    .filter((s) => s.agency_id === selectedSeller.agency_id)
                    .map((s) => {
                      const checked = form.sector_ids.includes(s.id)
                      return (
                        <label
                          key={s.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors ${
                            checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="rounded"
                            checked={checked}
                            onChange={(e) => {
                              setForm((prev) => ({
                                ...prev,
                                sector_ids: e.target.checked
                                  ? [...prev.sector_ids, s.id]
                                  : prev.sector_ids.filter((id) => id !== s.id),
                              }))
                            }}
                          />
                          <span>
                            {s.code} - {s.name}
                          </span>
                        </label>
                      )
                    })}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              {submitting ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cloture.open} onOpenChange={(open) => setCloture((prev) => ({ ...prev, open }))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Clôture & Validation Caisse</DialogTitle>
            <DialogDescription>
              {cloture.sellerCode} - {cloture.sellerName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {!cloture.result ? (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="cloture-cash">Montant espèces reçu (MAD)</Label>
                  <Input
                    id="cloture-cash"
                    type="number"
                    step="0.01"
                    value={cloture.actualCash}
                    onChange={(e) => setCloture((prev) => ({ ...prev, actualCash: e.target.value }))}
                    placeholder="0.00"
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCloture((prev) => ({ ...prev, open: false }))}>
                    Annuler
                  </Button>
                  <Button onClick={handleCloture} disabled={cloture.submitting}>
                    {cloture.submitting ? 'Validation...' : 'Valider la clôture'}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-border p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Vendeur</span>
                    <span className="font-medium">
                      {cloture.result.sellerCode} - {cloture.result.sellerName}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Date</span>
                    <span className="font-mono text-xs">
                      {cloture.result.receiptDate ? new Date(cloture.result.receiptDate).toLocaleString('fr-FR') : '-'}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>N° Reçu</span>
                    <span className="font-mono">{cloture.result.receiptNumber}</span>
                  </div>
                </div>
                <div className="rounded-lg bg-muted/50 p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Espèces attendues</span>
                    <span className="font-mono font-semibold">{formatAmount(cloture.result.expectedCash)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Espèces reçues</span>
                    <span className="font-mono font-semibold">{formatAmount(cloture.result.actualCashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Écart</span>
                    <span
                      className={`font-mono font-bold ${
                        (cloture.result.difference ?? 0) === 0
                          ? 'text-green-600'
                          : (cloture.result.difference ?? 0) > 0
                          ? 'text-orange-600'
                          : 'text-destructive'
                      }`}
                    >
                      {(cloture.result.difference ?? 0) === 0
                        ? '0,00'
                        : (cloture.result.difference ?? 0) > 0
                        ? `+${formatAmount(cloture.result.difference ?? 0)}`
                        : formatAmount(cloture.result.difference ?? 0)}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-3 text-center text-sm text-green-700 dark:text-green-400">
                  <CheckCircle2 className="mx-auto mb-1 h-5 w-5" />
                  Clôture journalière validée avec succès
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCloture((prev) => ({ ...prev, open: false, result: null }))}>
                    Fermer
                  </Button>
                  <Button onClick={() => window.print()}>
                    <Receipt className="mr-2 h-4 w-4" />
                    Imprimer Bon de Décharge
                  </Button>
                </DialogFooter>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}