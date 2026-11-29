'use client'

import AgencyQuickNav from '@/components/admin/AgencyQuickNav'

import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { salgesPrompt } from '@/lib/ui-dialogs'
import type { AgencyDetails } from '@/lib/types/admin'
import { getAgenciesForAdmin, getAgencyById, updateAgency } from '@/lib/actions/admin'
import { formatPhone } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Building2, Save, Upload, Image, Stamp, FileText, Phone, MapPin, Edit3 } from 'lucide-react'

export default function AdminAgencySettingsPage() {
  const [agencies, setAgencies] = useState<AgencyDetails[]>([])
  const [selectedAgency, setSelectedAgency] = useState<AgencyDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    header1: '',
    header2: '',
    footer1: '',
    footer2: '',
    quartier: '',
    logo_url: '',
    cachet_url: '',
  })

  const fetchAgencies = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAgenciesForAdmin()
      setAgencies(data)
    } catch {
      toast.error('Erreur lors du chargement des agences')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAgencies()
  }, [fetchAgencies])

  const openEditModal = async (agency: AgencyDetails) => {
    setSelectedAgency(agency)
    setForm({
      name: agency.name,
      phone: agency.phone || '',
      address: agency.address || '',
      header1: agency.header1 || '',
      header2: agency.header2 || '',
      footer1: agency.footer1 || '',
      footer2: agency.footer2 || '',
      quartier: agency.quartier || '',
      logo_url: agency.logo_url || '',
      cachet_url: agency.cachet_url || '',
    })
    setEditOpen(true)
  }

  const handleUpdate = async () => {
    if (!selectedAgency) return
    setSubmitting(true)
    try {
      const result = await updateAgency(selectedAgency.id, {
        name: form.name,
        phone: form.phone || null,
        address: form.address || null,
        header1: form.header1 || null,
        header2: form.header2 || null,
        footer1: form.footer1 || null,
        footer2: form.footer2 || null,
        quartier: form.quartier || null,
        logo_url: form.logo_url || null,
        cachet_url: form.cachet_url || null,
      })
      if (result.success) {
        toast.success('Agence mise à jour avec succès')
        setEditOpen(false)
        fetchAgencies()
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleImageUpload = async (field: 'logo_url' | 'cachet_url') => {
    const url = await salgesPrompt(
      `Entrer l'URL de l'image ${field === 'logo_url' ? 'du logo' : 'du cachet'}:`,
      '',
      { placeholder: 'https://...' }
    )
    if (url !== null) {
      setForm((prev) => ({ ...prev, [field]: url }))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Paramètres Agence & BL</h1>
          <p className="text-muted-foreground">
            Configuration des agences, en-têtes, pieds de page et logos
          </p>
        </div>
      </div>

      <AgencyQuickNav active="bl" />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agencies.map((agency) => (
            <Card key={agency.id} className="transition-shadow hover:shadow-md">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold">{agency.name}</CardTitle>
                    <p className="text-xs text-muted-foreground font-mono">Code: {agency.code}</p>
                  </div>
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Phone className="h-3 w-3" />
                    {formatPhone(agency.phone)}
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {agency.quartier || '-'}
                  </div>
                </div>

                {(agency.logo_url || agency.cachet_url) && (
                  <div className="flex gap-2 pt-2">
                    {agency.logo_url && (
                      <div className="flex flex-col items-center gap-1">
                        <img
                          src={agency.logo_url}
                          alt="Logo"
                          className="h-12 w-12 rounded-lg border border-border object-cover"
                        />
                        <span className="text-[10px] text-muted-foreground">Logo</span>
                      </div>
                    )}
                    {agency.cachet_url && (
                      <div className="flex flex-col items-center gap-1">
                        <img
                          src={agency.cachet_url}
                          alt="Cachet"
                          className="h-12 w-12 rounded-lg border border-border object-cover"
                        />
                        <span className="text-[10px] text-muted-foreground">Cachet</span>
                      </div>
                    )}
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => openEditModal(agency)}
                >
                  <Edit3 className="mr-2 h-4 w-4" />
                  Configurer
                </Button>
              </CardContent>
            </Card>
          ))}
          {agencies.length === 0 && (
            <Card className="sm:col-span-2 lg:col-span-3">
              <CardContent className="p-6 text-center text-muted-foreground">
                Aucune agence trouvée
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configuration Agence</DialogTitle>
            <DialogDescription>
              {selectedAgency?.code} - {selectedAgency?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedAgency && (
            <div className="grid gap-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="edit-name">Nom de l'agence</Label>
                  <Input
                    id="edit-name"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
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
                  <Label htmlFor="edit-quartier">Quartier</Label>
                  <Input
                    id="edit-quartier"
                    value={form.quartier}
                    onChange={(e) => setForm((prev) => ({ ...prev, quartier: e.target.value }))}
                  />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="edit-address">Adresse</Label>
                  <Input
                    id="edit-address"
                    value={form.address}
                    onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <Label className="text-sm font-semibold">En-tête (Header)</Label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-header1">Header 1</Label>
                    <Input
                      id="edit-header1"
                      value={form.header1}
                      onChange={(e) => setForm((prev) => ({ ...prev, header1: e.target.value }))}
                      placeholder="Ex: Central Danone"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-header2">Header 2</Label>
                    <Input
                      id="edit-header2"
                      value={form.header2}
                      onChange={(e) => setForm((prev) => ({ ...prev, header2: e.target.value }))}
                      placeholder="Ex: *Depositaire Rif *"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <Label className="text-sm font-semibold">Pied de page (Footer)</Label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-footer1">Footer 1</Label>
                    <Input
                      id="edit-footer1"
                      value={form.footer1}
                      onChange={(e) => setForm((prev) => ({ ...prev, footer1: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-footer2">Footer 2</Label>
                    <Input
                      id="edit-footer2"
                      value={form.footer2}
                      onChange={(e) => setForm((prev) => ({ ...prev, footer2: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  <Label className="text-sm font-semibold">Images</Label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-logo">Logo URL</Label>
                    <div className="flex gap-2">
                      <Input
                        id="edit-logo"
                        value={form.logo_url}
                        onChange={(e) => setForm((prev) => ({ ...prev, logo_url: e.target.value }))}
                        placeholder="https://..."
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleImageUpload('logo_url')}
                      >
                        <Upload className="h-4 w-4" />
                      </Button>
                    </div>
                    {form.logo_url && (
                      <img
                        src={form.logo_url}
                        alt="Logo preview"
                        className="h-16 w-16 rounded-lg border border-border object-cover"
                      />
                    )}
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-cachet">Cachet URL</Label>
                    <div className="flex gap-2">
                      <Input
                        id="edit-cachet"
                        value={form.cachet_url}
                        onChange={(e) => setForm((prev) => ({ ...prev, cachet_url: e.target.value }))}
                        placeholder="https://..."
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleImageUpload('cachet_url')}
                      >
                        <Stamp className="h-4 w-4" />
                      </Button>
                    </div>
                    {form.cachet_url && (
                      <img
                        src={form.cachet_url}
                        alt="Cachet preview"
                        className="h-16 w-16 rounded-lg border border-border object-cover"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              <Save className="mr-2 h-4 w-4" />
              {submitting ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}