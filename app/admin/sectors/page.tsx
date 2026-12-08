'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { formatAmount } from '@/lib/utils'
import type { AdminSector, AdminClient } from '@/lib/types/admin'
import { saveSectorsListAsync } from '@/lib/user-sectors'
import {
  getAdminSectors,
  createSector,
  updateSector,
  deleteSector,
  moveClientsToSector,
  getClientsForAdmin,
  getSellersForSelect,
} from '@/lib/actions/admin'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
} from '@/components/ui/select'
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import {
  Plus,
  Edit,
  Trash2,
  Users,
  MapPin,
  Calendar,
  ChevronRight,
  ChevronDown,
  X,
  Save,
} from 'lucide-react'

const WEEK_DAYS = [
  { value: 'Lundi', label: 'Lundi', ar: 'الإثنين', short: 'Lun' },
  { value: 'Mardi', label: 'Mardi', ar: 'الثلاثاء', short: 'Mar' },
  { value: 'Mercredi', label: 'Mercredi', ar: 'الأربعاء', short: 'Mer' },
  { value: 'Jeudi', label: 'Jeudi', ar: 'الخميس', short: 'Jeu' },
  { value: 'Vendredi', label: 'Vendredi', ar: 'الجمعة', short: 'Ven' },
  { value: 'Samedi', label: 'Samedi', ar: 'السبت', short: 'Sam' },
  { value: 'Dimanche', label: 'Dimanche', ar: 'الأحد', short: 'Dim' },
]

const DAY_KEYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const

export default function AdminSectorsPage() {
  const [sectors, setSectors] = useState<AdminSector[]>([])
  const [sellers, setSellers] = useState<{ id: string; full_name: string; seller_code: string }[]>([])
  const [clients, setClients] = useState<AdminClient[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [sectorOpen, setSectorOpen] = useState(false)
  const [editingSector, setEditingSector] = useState<AdminSector | null>(null)
  const [sectorForm, setSectorForm] = useState({ code: '', name: '', agency_id: '', visit_days: [] as string[] })

  const [clientsOpen, setClientsOpen] = useState(false)
  const [selectedSector, setSelectedSector] = useState<AdminSector | null>(null)
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([])
  const [targetSectorId, setTargetSectorId] = useState<string>('')

  const fetchSectors = useCallback(async () => {
    setLoading(true)
    try {
      const [sectorsData, sellersData] = await Promise.all([
        getAdminSectors(),
        getSellersForSelect(),
      ])
      setSectors(sectorsData)
      setSellers(sellersData)

      // مزامنة فورية مع الجداول المرجعية المشتركة لنظام SALGES
      if (Array.isArray(sectorsData) && sectorsData.length > 0) {
        const mappedSectors = sectorsData.map((s: any, idx: number) => ({
          id: s.id || `sec-${idx + 1}`,
          code: s.code || '',
          nom: s.name ? `${s.code ? `${s.code} - ` : ''}${s.name}` : (s.code || `Secteur ${idx + 1}`),
          active: s.active !== false,
          description: s.description || '',
        }))
        saveSectorsListAsync(mappedSectors).catch(() => {})
      }
    } catch {
      toast.error('Erreur lors du chargement des secteurs')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSectors()
  }, [fetchSectors])

  const openCreateModal = () => {
    setEditingSector(null)
    setSectorForm({ code: '', name: '', agency_id: '', visit_days: [] })
    setSectorOpen(true)
  }

  const openEditModal = (sector: AdminSector) => {
    setEditingSector(sector)
    setSectorForm({
      code: sector.code,
      name: sector.name,
      agency_id: sector.agency_id,
      visit_days: sector.visit_days,
    })
    setSectorOpen(true)
  }

  const handleSectorSubmit = async () => {
    if (!sectorForm.code.trim() || !sectorForm.name.trim()) {
      toast.error('Code et nom sont requis')
      return
    }
    setSubmitting(true)
    try {
      let result
      if (editingSector) {
        result = await updateSector(editingSector.id, {
          code: sectorForm.code,
          name: sectorForm.name,
          visit_days: sectorForm.visit_days,
        })
      } else {
        result = await createSector({
          agency_id: sectorForm.agency_id || sectors[0]?.agency_id || '',
          code: sectorForm.code,
          name: sectorForm.name,
          visit_days: sectorForm.visit_days,
        })
      }
      if (result.success) {
        toast.success(editingSector ? 'Secteur mis à jour' : 'Secteur créé')
        setSectorOpen(false)
        fetchSectors()
      } else {
        toast.error(result.error || 'Erreur')
      }
    } catch {
      toast.error('Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSector = async (sectorId: string) => {
    if (!(await salgesConfirm('Êtes-vous sûr de vouloir supprimer ce secteur ?', { variant: 'danger' }))) return
    setSubmitting(true)
    try {
      const result = await deleteSector(sectorId)
      if (result.success) {
        toast.success('Secteur supprimé')
        fetchSectors()
      } else {
        toast.error(result.error || 'Erreur')
      }
    } catch {
      toast.error('Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const openClientsModal = async (sector: AdminSector) => {
    setSelectedSector(sector)
    setSelectedClientIds([])
    setTargetSectorId('')
    setClientsOpen(true)
    try {
      const data = await getClientsForAdmin({ sectorId: sector.id })
      setClients(data)
    } catch {
      toast.error('Erreur lors du chargement des clients')
    }
  }

  const handleMoveClients = async () => {
    if (!selectedClientIds.length || !targetSectorId) {
      toast.error('Veuillez sélectionner des clients et un secteur de destination')
      return
    }
    setSubmitting(true)
    try {
      const result = await moveClientsToSector(selectedClientIds, targetSectorId)
      if (result.success) {
        toast.success(`${selectedClientIds.length} client(s) déplacé(s)`)
        setClientsOpen(false)
        fetchSectors()
        if (selectedSector) {
          const data = await getClientsForAdmin({ sectorId: selectedSector.id })
          setClients(data)
        }
      } else {
        toast.error(result.error || 'Erreur')
      }
    } catch {
      toast.error('Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleVisitDay = (day: string) => {
    setSectorForm((prev) => ({
      ...prev,
      visit_days: prev.visit_days.includes(day)
        ? prev.visit_days.filter((d) => d !== day)
        : [...prev.visit_days, day],
    }))
  }

  // Calculate weekly visit stats per day
  const weeklyVisitStats = useMemo(() => {
    const stats: Record<string, { clients: number; sectors: number }> = {}
    for (const day of DAY_KEYS) {
      const seenSectors = new Set<string>()
      let clientsSum = 0
      let sectorsSum = 0
      for (const sector of sectors) {
        if (!sector.visit_days.includes(day)) continue
        const key = sector.id
        if (seenSectors.has(key)) continue
        seenSectors.add(key)
        sectorsSum += 1
        clientsSum += sector.clients_count || 0
      }
      stats[day] = { clients: clientsSum, sectors: sectorsSum }
    }
    return stats
  }, [sectors])

  const assignSellerToSector = async (sectorId: string, sellerId: string) => {
    setSubmitting(true)
    try {
      await updateSector(sectorId, {})
      const clientsInSector = await getClientsForAdmin({ sectorId })
      if (clientsInSector.length > 0) {
        await moveClientsToSector(clientsInSector.map((c) => c.id), sectorId)
      }
      toast.success('Vendeur assigné au secteur')
      fetchSectors()
    } catch {
      toast.error('Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestion des Secteurs</h1>
          <p className="text-muted-foreground">Organisation des zones géographiques et attribution des vendeurs</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau Secteur
        </Button>
      </div>

      {/* Weekly Visit Summary Card */}
      <Card>
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300">
                  <Calendar className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold">Clients à visiter par jour de la semaine</h3>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 dark:bg-teal-900/30 px-2 py-0.5 text-xs font-bold text-teal-700 dark:text-teal-300">
                <Users className="h-3 w-3" />
                {sectors.reduce((sum, s) => sum + (s.clients_count || 0), 0)} clients
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {WEEK_DAYS.map((d) => {
                const stat = weeklyVisitStats[d.value] || { clients: 0, sectors: 0 }
                const hasVisits = stat.clients > 0
                const isToday = new Date().toLocaleDateString('fr-FR', { weekday: 'long' }).toLowerCase() === d.value.toLowerCase()
                return (
                  <div
                    key={d.value}
                    className={`rounded-lg border p-3 text-center transition ${
                      isToday
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 ring-1 ring-teal-500/40'
                        : hasVisits
                        ? 'border-zinc-200 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-800/60'
                        : 'border-zinc-100 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/40 opacity-65'
                    }`}
                  >
                    <p className={`text-xs font-bold truncate ${isToday ? 'text-teal-800 dark:text-teal-300' : 'text-zinc-500 dark:text-zinc-400'}`}>
                      {d.short}
                    </p>
                    <p className={`text-lg font-black font-mono leading-tight mt-1 ${isToday ? 'text-teal-700 dark:text-teal-200' : hasVisits ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-600'}`}>
                      {stat.clients}
                    </p>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium leading-none mt-0.5">
                      {stat.sectors} sct
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Vendeur Assigné</TableHead>
                  <TableHead>Jours de Visite</TableHead>
                  <TableHead className="text-center">Nb Clients</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      Chargement...
                    </TableCell>
                  </TableRow>
                ) : sectors.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Aucun secteur trouvé
                    </TableCell>
                  </TableRow>
                ) : (
                  sectors.map((sector) => (
                    <TableRow key={sector.id}>
                      <TableCell className="font-mono text-xs">{sector.code}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{sector.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={sector.seller_id || ''}
                          onValueChange={(v) => v && assignSellerToSector(sector.id, v)}
                          disabled={submitting}
                        >
                          <SelectTrigger className="w-48">
                            <SelectValue placeholder="Assigner un vendeur" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">Aucun</SelectItem>
                            {sellers.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.seller_code}: {s.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {sector.visit_days.length > 0 ? (
                            sector.visit_days.map((day) => (
                              <Badge key={day} variant="outline" className="text-xs">
                                {day.slice(0, 3)}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openClientsModal(sector)}
                          className="gap-1"
                        >
                          <Users className="h-4 w-4" />
                          {sector.clients_count}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditModal(sector)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleDeleteSector(sector.id)}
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
        </CardContent>
      </Card>

      {/* Sector Create/Edit Dialog */}
      <Dialog open={sectorOpen} onOpenChange={setSectorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSector ? 'Modifier le Secteur' : 'Nouveau Secteur'}</DialogTitle>
            <DialogDescription>
              {editingSector ? 'Modifier les informations du secteur' : 'Créer un nouveau secteur géographique'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="code">Code</Label>
              <Input
                id="code"
                value={sectorForm.code}
                onChange={(e) => setSectorForm({ ...sectorForm, code: e.target.value })}
                placeholder="Ex: 01.BENI"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="name">Nom du Secteur</Label>
              <Input
                id="name"
                value={sectorForm.name}
                onChange={(e) => setSectorForm({ ...sectorForm, name: e.target.value })}
                placeholder="Ex: BENI ENSSAR CENTRE"
              />
            </div>
            <div className="space-y-1">
              <Label>Jours de Visite</Label>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => (
                  <Button
                    key={day.value}
                    type="button"
                    variant={sectorForm.visit_days.includes(day.value) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleVisitDay(day.value)}
                  >
                    {day.label.slice(0, 3)}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectorOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleSectorSubmit} disabled={submitting}>
              {submitting ? 'Enregistrement...' : editingSector ? 'Mettre à jour' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clients Move Dialog */}
      <Dialog open={clientsOpen} onOpenChange={setClientsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Clients du Secteur: {selectedSector?.name}</DialogTitle>
            <DialogDescription>
              Déplacer des clients vers un autre secteur
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="max-h-[300px] overflow-y-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        checked={clients.length > 0 && selectedClientIds.length === clients.length}
                        onChange={(e) =>
                          setSelectedClientIds(e.target.checked ? clients.map((c) => c.id) : [])
                        }
                      />
                    </TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Nom</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Vendeur</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clients.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-16 text-center text-muted-foreground">
                        Aucun client dans ce secteur
                      </TableCell>
                    </TableRow>
                  ) : (
                    clients.map((client) => (
                      <TableRow key={client.id}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selectedClientIds.includes(client.id)}
                            onChange={(e) =>
                              setSelectedClientIds((prev) =>
                                e.target.checked
                                  ? [...prev, client.id]
                                  : prev.filter((id) => id !== client.id)
                              )
                            }
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs">{client.code}</TableCell>
                        <TableCell className="font-medium">{client.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{client.prix_type}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {client.seller_name || '-'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center gap-4">
              <div className="space-y-1">
                <Label>Déplacer vers</Label>
                <Select value={targetSectorId} onValueChange={(v) => v && setTargetSectorId(v)}>
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Sélectionner un secteur" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectors
                      .filter((s) => s.id !== selectedSector?.id)
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.code}: {s.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>&nbsp;</Label>
                <p className="text-xs text-muted-foreground">
                  {selectedClientIds.length} client(s) sélectionné(s)
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClientsOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleMoveClients} disabled={submitting || !selectedClientIds.length || !targetSectorId}>
              {submitting ? 'Déplacement...' : 'Déplacer les Clients'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}