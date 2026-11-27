'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import type { AdminPreOrder, OrderFilters, SellerForSelect } from '@/lib/types/admin'
import {
  getAdminPreOrders,
  getSellersForSelect,
  updatePreOrderStatus,
  updatePreOrderItems,
  assignPreOrderTruck,
  createPreparationOrder,
} from '@/lib/actions/admin'
import { getClientsForSelect } from '@/lib/actions/clients'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import { useLiveVendeurs, useLiveClients } from '@/lib/use-live-master-data'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Search,
  Filter,
  Eye,
  X,
  Truck,
  FileText,
  Save,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'VALIDATED', label: 'Validé' },
  { value: 'DELIVERED', label: 'Livré' },
  { value: 'CANCELLED', label: 'Annulé' },
]

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  VALIDATED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  DELIVERED: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

export default function AdminOrdersPage() {
  const liveVendeurs = useLiveVendeurs()
  const liveClients = useLiveClients(true)
  const [orders, setOrders] = useState<AdminPreOrder[]>([])
  const [sellers, setSellers] = useState<SellerForSelect[]>([])
  const [clients, setClients] = useState<{ id: string; code: string; name: string }[]>([])

  const effectiveSellers = useMemo<SellerForSelect[]>(() => {
    const map = new Map<string, SellerForSelect>()
    for (const s of sellers) map.set(s.id || s.seller_code, s)
    for (const v of liveVendeurs) {
      const vCode = String(v.code || v.id || '')
      if (!map.has(v.id) && !map.has(vCode)) {
        map.set(v.id || vCode, { id: v.id || vCode, seller_code: vCode, full_name: v.nom })
      }
    }
    return Array.from(map.values())
  }, [sellers, liveVendeurs])

  const effectiveClients = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>()
    for (const c of clients) map.set(c.id || c.code, c)
    for (const c of liveClients) {
      if (!map.has(c.id) && !map.has(c.code)) {
        map.set(c.id || c.code, { id: c.id || c.code, code: c.code, name: c.nom })
      }
    }
    return Array.from(map.values())
  }, [clients, liveClients])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<AdminPreOrder | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [filters, setFilters] = useState<OrderFilters>({
    dateFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    dateTo: new Date().toISOString().split('T')[0],
    sellerId: '',
    clientId: '',
    status: '',
    search: '',
  })

  const [agencyId, setAgencyId] = useState<string>('')

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAdminPreOrders(filters)
      setOrders(data)
    } catch {
      toast.error('Erreur lors du chargement des commandes')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    getSellersForSelect().then(setSellers).catch(() => {})
  }, [])

  useEffect(() => {
    if (agencyId) {
      getClientsForSelect(agencyId).then(setClients).catch(() => {})
    }
  }, [agencyId])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const handleFilterChange = (key: keyof OrderFilters, value: string | null) => {
    setFilters((prev) => ({ ...prev, [key]: (value ?? '') as OrderFilters[keyof OrderFilters] })
    )
  }

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput }))
  }

  const openDetails = (order: AdminPreOrder) => {
    setSelectedOrder(order)
    setEditMode(false)
    setDialogOpen(true)
  }

  const handleStatusChange = async (orderId: string, status: string) => {
    setSubmitting(true)
    try {
      const result = await updatePreOrderStatus(orderId, status)
      if (result.success) {
        toast.success('Statut mis à jour')
        fetchOrders()
        if (selectedOrder?.id === orderId) {
          setSelectedOrder({ ...selectedOrder, status: status as AdminPreOrder['status'] })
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

  const handleAssignTruck = async (orderId: string, sellerId: string) => {
    setSubmitting(true)
    try {
      const result = await assignPreOrderTruck(orderId, sellerId)
      if (result.success) {
        toast.success('Camion assigné')
        fetchOrders()
        if (selectedOrder?.id === orderId) {
          const seller = sellers.find((s) => s.id === sellerId)
          setSelectedOrder({
            ...selectedOrder,
            truck_id: sellerId,
            truck_name: seller?.full_name || null,
          })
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

  const handleCreatePreparation = async (orderId: string) => {
    setSubmitting(true)
    try {
      const result = await createPreparationOrder(orderId)
      if (result.success) {
        toast.success(`Bon de Préparation créé: ${result.referenceId}`)
        fetchOrders()
        if (selectedOrder?.id === orderId) {
          setSelectedOrder({ ...selectedOrder, status: 'VALIDATED' })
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

  const handleSaveItems = async () => {
    if (!selectedOrder) return
    setSubmitting(true)
    try {
      const result = await updatePreOrderItems(
        selectedOrder.id,
        selectedOrder.items.map((item) => ({
          productId: item.product_id,
          quantity: item.quantity,
          unitPrice: item.unit_price,
        }))
      )
      if (result.success) {
        toast.success('Quantités mises à jour')
        setEditMode(false)
        fetchOrders()
      } else {
        toast.error(result.error || 'Erreur')
      }
    } catch {
      toast.error('Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const totals = useMemo(
    () =>
      orders.reduce(
        (acc, o) => {
          acc.total += o.total
          acc.pending += o.status === 'PENDING' ? o.total : 0
          acc.validated += o.status === 'VALIDATED' ? o.total : 0
          return acc
        },
        { total: 0, pending: 0, validated: 0 }
      ),
    [orders]
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Gestion des Pré-Commandes</h1>
        <p className="text-muted-foreground">Suivi des commandes préventes et préparation des livraisons</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Commandes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatAmount(totals.total)} MAD</div>
            <p className="text-xs text-muted-foreground">{orders.length} commandes</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">En Attente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{formatAmount(totals.pending)} MAD</div>
            <p className="text-xs text-muted-foreground">
              {orders.filter((o) => o.status === 'PENDING').length} commandes
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Validées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{formatAmount(totals.validated)} MAD</div>
            <p className="text-xs text-muted-foreground">
              {orders.filter((o) => o.status === 'VALIDATED').length} commandes
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filtres avancés
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label htmlFor="date-from">Du</Label>
              <Input
                id="date-from"
                type="date"
                value={filters.dateFrom}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="date-to">Au</Label>
              <Input
                id="date-to"
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleFilterChange('dateTo', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="seller">Vendeur</Label>
              <Select
                value={filters.sellerId}
                onValueChange={(v) => handleFilterChange('sellerId', v)}
              >
                <SelectTrigger id="seller">
                  <SelectValue placeholder="Tous les vendeurs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Tous les Vendeurs</SelectItem>
                  {effectiveSellers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.seller_code}: {s.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="client">Client</Label>
              <Select
                value={filters.clientId}
                onValueChange={(v) => handleFilterChange('clientId', v)}
              >
                <SelectTrigger id="client">
                  <SelectValue placeholder="Tous les clients" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Tous les Clients</SelectItem>
                  {effectiveClients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.code}: {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="status">Statut</Label>
              <Select
                value={filters.status}
                onValueChange={(v) => handleFilterChange('status', v)}
              >
                <SelectTrigger id="status">
                  <SelectValue placeholder="Tous" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s.value || 'all'} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="search">Recherche</Label>
              <div className="flex gap-2">
                <Input
                  id="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="N° commande / Client..."
                />
                <Button variant="outline" size="icon" onClick={handleSearch}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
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
                  <TableHead>N° Commande</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Vendeur</TableHead>
                  <TableHead>Camion</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-center">Statut</TableHead>
                  <TableHead className="text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      Chargement...
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      Aucune commande trouvée
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.id.slice(0, 8)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {new Date(order.created_at).toLocaleDateString('fr-FR')}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{order.client_name}</span>
                          <span className="text-xs text-muted-foreground">{order.client_code}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{order.seller_name || '-'}</span>
                          <span className="text-xs text-muted-foreground">{order.seller_code || '-'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{order.truck_name || '-'}</TableCell>
                      <TableCell className="text-right font-mono font-medium">{formatAmount(order.total)}</TableCell>
                      <TableCell className="text-center">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[order.status] || 'bg-zinc-100 text-zinc-700'}`}>
                          {order.status}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openDetails(order)}
                          >
                            <Eye className="h-3.5 w-3.5" />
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Détails de la Pré-Commande</DialogTitle>
            <DialogDescription>
              Commande #{selectedOrder?.id.slice(0, 8)}
            </DialogDescription>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Client</p>
                  <p className="font-medium">{selectedOrder.client_name}</p>
                  <p className="text-xs text-muted-foreground">Code: {selectedOrder.client_code}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Vendeur</p>
                  <p className="font-medium">{selectedOrder.seller_name || '-'}</p>
                  <p className="text-xs text-muted-foreground">Code: {selectedOrder.seller_code || '-'}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="space-y-1">
                  <Label>Statut</Label>
                  <Select
                    value={selectedOrder.status}
                    onValueChange={(v) => v && handleStatusChange(selectedOrder.id, v)}
                    disabled={submitting}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.filter((s) => s.value).map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Camion de livraison</Label>
                  <Select
                    value={selectedOrder.truck_id || ''}
                    onValueChange={(v) => v && handleAssignTruck(selectedOrder.id, v)}
                    disabled={submitting}
                  >
                    <SelectTrigger className="w-64">
                      <SelectValue placeholder="Assigner un camion" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Aucun</SelectItem>
                      {effectiveSellers.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.seller_code}: {s.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Articles</p>
                  {!editMode && selectedOrder.status === 'PENDING' && (
                    <Button variant="outline" size="sm" onClick={() => setEditMode(true)}>
                      Modifier
                    </Button>
                  )}
                  {editMode && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditMode(false)}>
                        Annuler
                      </Button>
                      <Button size="sm" onClick={handleSaveItems} disabled={submitting}>
                        <Save className="mr-2 h-4 w-4" />
                        Enregistrer
                      </Button>
                    </div>
                  )}
                </div>
                <div className="max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ref</TableHead>
                        <TableHead>Désignation</TableHead>
                        <TableHead className="text-right">Qté</TableHead>
                        <TableHead className="text-right">PU</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedOrder.items.map((item, idx) => {
                        const catalogItem = DANONE_SUPPLIER_CATALOG.find(
                          (c) => c.codeInterne === item.product_code || c.designation === item.product_designation
                        )
                        const refCode = (item as any).product_ref || catalogItem?.refUsine || item.product_code || '-'
                        return (
                        <TableRow key={item.product_id}>
                          <TableCell className="font-mono text-xs font-bold text-sky-800">{refCode}</TableCell>
                          <TableCell>{item.product_designation}</TableCell>
                          <TableCell className="text-right">
                            {editMode ? (
                              <Input
                                type="number"
                                min="0"
                                value={item.quantity || ''}
                                onChange={(e) => {
                                  const newItems = [...selectedOrder.items]
                                  newItems[idx].quantity = parseFloat(e.target.value) || 0
                                  setSelectedOrder({ ...selectedOrder, items: newItems })
                                }}
                                className="w-20 text-right"
                              />
                            ) : (
                              <span className="font-mono">{item.quantity.toFixed(2)}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono">{formatAmount(item.unit_price)}</TableCell>
                          <TableCell className="text-right font-mono font-semibold">
                            {formatAmount(item.quantity * item.unit_price)}
                          </TableCell>
                        </TableRow>
                      )})}
                    </TableBody>
                  </Table>
                </div>
                <div className="mt-2 flex justify-between text-sm font-medium">
                  <span>Total</span>
                  <span className="font-mono">{formatAmount(selectedOrder.total)} MAD</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              <X className="mr-2 h-4 w-4" />
              Fermer
            </Button>
            {selectedOrder?.status === 'PENDING' && (
              <Button
                onClick={() => handleCreatePreparation(selectedOrder.id)}
                disabled={submitting}
              >
                <FileText className="mr-2 h-4 w-4" />
                Bon de Préparation
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}