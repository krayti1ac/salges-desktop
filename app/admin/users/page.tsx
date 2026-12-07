'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { cn, formatPhone } from '@/lib/utils'
import { getUserAuthorizedAgenciesList, saveUserAuthorizedAgencies } from '@/lib/user-agencies'
import type { AdminUser, PdaPermission, AgencyDetails } from '@/lib/types/admin'
import {
  getUsersForAdmin,
  getPdaPermissions,
  updatePdaPermissions,
  getAgenciesForAdmin,
  getSellersForSelect,
  createSeller,
  updateSeller,
} from '@/lib/actions/admin'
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
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  UserPlus,
  Edit3,
  Shield,
  Phone,
  Building2,
  Key,
  Lock,
  CheckCircle2,
  List,
  Search,
  X,
} from 'lucide-react'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

const APP_PERMISSIONS = [
  { key: 'supp_ticket', label: 'Supp.Ticket' },
  { key: 'autoriser_credit', label: 'Autoriser Crédit' },
  { key: 'autoriser_preventes', label: 'Autoriser Préventes' },
  { key: 'autoriser_vente_directe', label: 'Autoriser VenteDirecte' },
  { key: 'autoriser_avoir', label: 'Autoriser Avoir' },
  { key: 'autoriser_reglement', label: 'Autoriser Règlement' },
  { key: 'autoriser_livraison', label: 'Autoriser Livraison' },
  { key: 'remise_client', label: 'Remise Client' },
  { key: 'mode_cheque', label: 'Mode Chèque' },
  { key: 'mode_effet', label: 'Mode EFFET' },
  { key: 'mode_mixte', label: 'Mode Mixte' },
  { key: 'marche', label: 'Marché' },
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  seller: 'Vendeur',
  operator: 'Opérateur',
}

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  seller: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  operator: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400',
}

function ToggleSwitch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed',
        checked ? 'bg-primary' : 'bg-muted'
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0'
        )}
      />
    </button>
  )
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [agencies, setAgencies] = useState<AgencyDetails[]>([])
  const [, setSellers] = useState<{ id: string; seller_code: string; full_name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedPermissions, setSelectedPermissions] = useState<PdaPermission[]>([])
  const [loadingPermissions, setLoadingPermissions] = useState(false)

  const [createForm, setCreateForm] = useState<{
    full_name: string
    email: string
    phone: string
    agency_id: string | null
    seller_code: string
    pin: string
    role: 'admin' | 'seller' | 'operator'
    password: string
    confirmPassword: string
    authorizedAgencies: string[]
    rfid_code: string
  }>({
    full_name: '',
    email: '',
    phone: '',
    agency_id: null,
    seller_code: '',
    pin: '',
    role: 'operator',
    password: '',
    confirmPassword: '',
    authorizedAgencies: [],
    rfid_code: '',
  })

  const [editForm, setEditForm] = useState<{
    full_name: string
    phone: string
    agency_id: string | null
    seller_code: string
    role: 'admin' | 'seller' | 'operator'
    password: string
    confirmPassword: string
    authorizedAgencies: string[]
    rfid_code: string
    pin: string
  }>({
    full_name: '',
    phone: '',
    agency_id: null,
    seller_code: '',
    role: 'operator',
    password: '',
    confirmPassword: '',
    authorizedAgencies: [],
    rfid_code: '',
    pin: '',
  })

  // Tabs state (desktop)
  const [activeTab, setActiveTab] = useState<'liste' | 'nouvel' | 'modifier' | 'autorisations'>('liste')

  // Mode saisie / liste toggle (comme commandes fournisseur)
  const [modeSaisie, setModeSaisie] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [usersData, agenciesData, sellersData] = await Promise.all([
        getUsersForAdmin(),
        getAgenciesForAdmin(),
        getSellersForSelect(),
      ])
      const allMerged = [...usersData]
      if (typeof window !== 'undefined') {
        try {
          const saved = localStorage.getItem('salges_users_list')
          if (saved) {
            const parsed = JSON.parse(saved)
            if (Array.isArray(parsed)) {
              const seen = new Set(allMerged.map((u) => (u.seller_code || u.full_name || '').toLowerCase()))
              for (const p of parsed) {
                const code = p.username || p.sellerCode
                if (code && !seen.has(code.toLowerCase())) {
                  allMerged.push({
                    id: `local-${code}`,
                    agency_id: p.defaultAgency || null,
                    agency_name: p.defaultAgency || null,
                    agency_code: p.defaultAgency ? p.defaultAgency.split(':')[0] : null,
                    full_name: p.fullName || p.full_name || code,
                    email: null,
                    phone: p.phone || null,
                    seller_code: p.sellerCode || (p.role === 'seller' ? code : null),
                    role: p.role || (p.type === 'ADMIN' ? 'admin' : p.type === 'VENDEUR' ? 'seller' : 'operator'),
                    is_active: true,
                    created_at: new Date().toISOString(),
                  })
                  seen.add(code.toLowerCase())
                }
              }
            }
          }
        } catch {}
      }
      allMerged.sort((a, b) => {
        if (a.role === 'admin' || a.full_name.toLowerCase().includes('admin')) return -1
        if (b.role === 'admin' || b.full_name.toLowerCase().includes('admin')) return 1
        const keyA = a.seller_code || a.full_name
        const keyB = b.seller_code || b.full_name
        return keyA.localeCompare(keyB, undefined, { numeric: true, sensitivity: 'base' })
      })
      agenciesData.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))
      sellersData.sort((a, b) => a.seller_code.localeCompare(b.seller_code, undefined, { numeric: true, sensitivity: 'base' }))
      setUsers(allMerged)
      setAgencies(agenciesData)
      setSellers(sellersData)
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
    setCreateForm({
      full_name: '',
      email: '',
      phone: '',
      agency_id: agencies[0]?.id || null,
      seller_code: '',
      pin: '',
      role: 'operator',
      password: '',
      confirmPassword: '',
      authorizedAgencies: [],
      rfid_code: '',
    })
    setCreateOpen(true)
  }

  const openEditModal = async (user: AdminUser) => {
    setSelectedUser(user)
    const userCode = user.seller_code || user.full_name || ''
    const currentAgencies = getUserAuthorizedAgenciesList(userCode)
    const authorizedIds: string[] = []
    for (const ag of currentAgencies) {
      const code = ag.split(':')[0]?.trim() || ag
      const found = agencies.find((a) => a.code === code || a.id === ag || `${a.code}:${a.name}` === ag)
      if (found && !authorizedIds.includes(found.id)) {
        authorizedIds.push(found.id)
      }
    }

    setEditForm({
      full_name: user.full_name,
      phone: user.phone || '',
      agency_id: user.agency_id || '',
      seller_code: user.seller_code || '',
      role: user.role,
      password: '',
      confirmPassword: '',
      authorizedAgencies: authorizedIds,
      rfid_code: '',
      pin: '',
    })
    setEditOpen(true)
    setLoadingPermissions(true)
    try {
      const perms = await getPdaPermissions(user.id)
      setSelectedPermissions(perms)
    } catch {
      toast.error('Erreur lors du chargement des permissions')
    } finally {
      setLoadingPermissions(false)
    }
  }

  const handleCreate = async () => {
    const cleanName = createForm.full_name.trim()
    const cleanCode = (createForm.seller_code || '').trim()
    if (!cleanName) {
      toast.error('Le nom est requis')
      return
    }

    const duplicateInAgency = users.find(
      (u) =>
        u.agency_id === createForm.agency_id &&
        (u.full_name.trim().toLowerCase() === cleanName.toLowerCase() ||
          (cleanCode && u.seller_code && u.seller_code.trim().toLowerCase() === cleanCode.toLowerCase()))
    )
    if (duplicateInAgency) {
      toast.error(
        `Erreur doublon : l'utilisateur "${cleanName}" existe déjà pour cette même société (${duplicateInAgency.agency_name || 'Agence'}) !`
      )
      return
    }

    if (cleanCode) {
      const duplicateCode = users.find((u) => u.seller_code && u.seller_code.trim().toLowerCase() === cleanCode.toLowerCase())
      if (duplicateCode) {
        toast.error(`Erreur doublon : le code vendeur "${cleanCode}" est déjà utilisé par "${duplicateCode.full_name}" !`)
        return
      }
    }

    setSubmitting(true)
    try {
      const result = await createSeller({
        full_name: createForm.full_name,
        seller_code: createForm.seller_code || `USR-${Date.now().toString(36).toUpperCase()}`,
        phone: createForm.phone || null,
        agency_id: createForm.agency_id || '',
        pin: createForm.pin || createForm.password || undefined,
        role: createForm.role,
      })

      if (result.success) {
        try {
          const saved = localStorage.getItem('salges_users_list')
          const list = saved ? JSON.parse(saved) : []
          const agMatch = agencies.find(a => a.id === createForm.agency_id)
          list.push({
            username: cleanCode || cleanName,
            fullName: cleanName,
            sellerCode: cleanCode || undefined,
            type: createForm.role === 'admin' ? 'ADMIN' : createForm.role === 'seller' ? 'VENDEUR' : 'OPERATEUR',
            defaultAgency: agMatch ? `${agMatch.code}:${agMatch.name}` : '027:ABDELAILAH BOUKATCHA',
            role: createForm.role,
            phone: createForm.phone || undefined,
          })
          safeLocalStorageSetItem('salges_users_list', JSON.stringify(list))
          window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: list }))
          window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: list }))
          window.dispatchEvent(new Event('storage'))
        } catch {}
        toast.success('Utilisateur créé avec succès')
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
    if (!selectedUser) return
    const nextPass = editForm.password.trim()
    const nextConfirm = editForm.confirmPassword.trim()
    if ((nextPass || nextConfirm) && nextPass !== nextConfirm) {
      toast.error('Les mots de passe ne correspondent pas')
      return
    }

    setSubmitting(true)
    try {
      const agMap: Record<string, boolean> = {}
      if (agencies.length > 0) {
        agencies.forEach((a) => {
          const fullLabel = `${a.code}:${a.name}`
          const isAuth = editForm.authorizedAgencies.includes(a.id)
          agMap[fullLabel] = isAuth
          agMap[a.code] = isAuth
        })
      }

      const resolvedCode = editForm.seller_code.trim() || selectedUser.seller_code || selectedUser.full_name
      const targetRole = (editForm.role || selectedUser.role) as 'admin' | 'seller' | 'operator'

      const result = await updateSeller(selectedUser.id, {
        seller_code: resolvedCode,
        full_name: editForm.full_name,
        phone: editForm.phone || null,
        role: targetRole,
        password: nextPass || editForm.pin.trim() || undefined,
        authorizedAgencies: Object.keys(agMap).length > 0 ? agMap : undefined,
      })

      if (Object.keys(agMap).length > 0) {
        saveUserAuthorizedAgencies(resolvedCode, agMap)
      }

      if (result.success) {
        try {
          const saved = localStorage.getItem('salges_users_list')
          const list = saved ? JSON.parse(saved) : []
          const usersArr = Array.isArray(list) ? [...list] : []
          const matchCode = (selectedUser.seller_code || selectedUser.full_name || '').trim().toLowerCase()
          const targetRole = editForm.role || selectedUser.role
          const targetType = targetRole === 'admin' ? 'ADMIN' : targetRole === 'seller' ? 'VENDEUR' : 'OPERATEUR'
          const agMatch = agencies.find((a) => editForm.authorizedAgencies.includes(a.id)) || agencies.find((a) => a.id === editForm.agency_id)
          const idx = usersArr.findIndex((u: Record<string, unknown>) =>
            String(u.username || u.sellerCode || u.fullName || '').trim().toLowerCase() === matchCode
          )
          const updatedItem = {
            username: editForm.seller_code.trim() || selectedUser.seller_code || editForm.full_name.trim(),
            fullName: editForm.full_name.trim(),
            full_name: editForm.full_name.trim(),
            sellerCode: targetRole === 'seller' ? (editForm.seller_code.trim() || selectedUser.seller_code || undefined) : undefined,
            type: targetType,
            role: targetRole,
            phone: editForm.phone || undefined,
            defaultAgency: agMatch ? `${agMatch.code}:${agMatch.name}` : selectedUser.agency_name || '',
          }
          if (idx >= 0) {
            usersArr[idx] = { ...usersArr[idx], ...updatedItem }
          } else {
            usersArr.push(updatedItem)
          }
          safeLocalStorageSetItem('salges_users_list', JSON.stringify(usersArr))
        } catch {}

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: selectedUser }))
          window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: selectedUser }))
          window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: selectedUser }))
          window.dispatchEvent(new Event('storage'))
        }
        toast.success('Utilisateur et agences autorisées mis à jour')
        setEditOpen(false)
        fetchAll()
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSavePermissions = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    try {
      const result = await updatePdaPermissions(
        selectedUser.id,
        selectedPermissions.map((p) => ({
          permission_key: p.permission_key,
          is_allowed: p.is_allowed,
        }))
      )
      if (result.success) {
        toast.success('Permissions mises à jour')
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) => {
      const existing = prev.find((p) => p.permission_key === key)
      if (existing) {
        return prev.map((p) => (p.permission_key === key ? { ...p, is_allowed: !p.is_allowed } : p))
      }
      return [...prev, { id: `new-${key}`, profile_id: selectedUser?.id || '', permission_key: key, is_allowed: true }]
    })
  }

  const toggleAgency = (agencyId: string) => {
    setEditForm((prev) => ({
      ...prev,
      authorizedAgencies: prev.authorizedAgencies.includes(agencyId)
        ? prev.authorizedAgencies.filter((id) => id !== agencyId)
        : [...prev.authorizedAgencies, agencyId],
    }))
  }

  const getPermissionCount = (userId: string) => {
    return selectedPermissions.filter((p) => p.profile_id === userId && p.is_allowed).length
  }

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.seller_code || '').toLowerCase().includes(q) ||
      (u.agency_name || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (ROLE_LABELS[u.role] || u.role || '').toLowerCase().includes(q)
    )
  })

  const selectUserForTab = async (user: AdminUser, targetTab: 'modifier' | 'autorisations' = 'modifier') => {
    setSelectedUser(user)
    const userCode = user.seller_code || user.full_name || ''
    const currentAgencies = getUserAuthorizedAgenciesList(userCode)
    const authorizedIds: string[] = []
    for (const ag of currentAgencies) {
      const code = ag.split(':')[0]?.trim() || ag
      const found = agencies.find((a) => a.code === code || a.id === ag || `${a.code}:${a.name}` === ag)
      if (found && !authorizedIds.includes(found.id)) {
        authorizedIds.push(found.id)
      }
    }
    setEditForm({
      full_name: user.full_name,
      phone: user.phone || '',
      agency_id: user.agency_id || '',
      seller_code: user.seller_code || '',
      role: user.role,
      password: '',
      confirmPassword: '',
      authorizedAgencies: authorizedIds,
      rfid_code: '',
      pin: '',
    })
    setActiveTab(targetTab)
    setLoadingPermissions(true)
    try {
      const perms = await getPdaPermissions(user.id)
      setSelectedPermissions(perms)
    } catch {
      toast.error('Erreur lors du chargement des permissions')
    } finally {
      setLoadingPermissions(false)
    }
  }

  // ---------- Tab: Liste Utilisateurs (avec tableau + toggle Mode Saisie / Mode Liste) ----------
  const renderListeTab = () => (
    <div className="space-y-4">
      {/* Bouton bascule Mode Saisie / Mode Liste (comme commandes fournisseur) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Liste des Utilisateurs</h2>
          <p className="text-xs text-muted-foreground">
            {filteredUsers.length} / {users.length} utilisateur{users.length > 1 ? 's' : ''} enregistré{users.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!modeSaisie && (
            <div className="relative min-w-[220px]">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher nom, code, rôle, agence..."
                className="h-8 pl-8 pr-7 text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          <ModeSaisieListeToggle
            isListMode={!modeSaisie}
            onToggle={() => setModeSaisie((prev) => !prev)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={filteredUsers.length}
          />
        </div>
      </div>

      {modeSaisie ? (
        /* Mode Saisie: formulaire rapide d'ajout intégré */
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-bold flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5" /> Saisie rapide - Nouvel utilisateur
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor="quick-name">Nom complet</Label>
                <Input
                  id="quick-name"
                  value={createForm.full_name}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  placeholder="Ex: SAID ALI"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quick-phone">Téléphone</Label>
                <Input
                  id="quick-phone"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="06XXXXXXXX"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quick-agency">Agence</Label>
                <Select value={createForm.agency_id || ''} onValueChange={(v) => setCreateForm((prev) => ({ ...prev, agency_id: v || null }))}>
                  <SelectTrigger id="quick-agency">
                    <SelectValue placeholder="Sélectionner une agence" />
                  </SelectTrigger>
                  <SelectContent>
                    {agencies.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.code} - {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quick-role">Rôle</Label>
                <Select value={createForm.role} onValueChange={(v) => v && setCreateForm((prev) => ({ ...prev, role: v }))}>
                  <SelectTrigger id="quick-role">
                    <SelectValue placeholder="Sélectionner un rôle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="seller">Vendeur</SelectItem>
                    <SelectItem value="operator">Opérateur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {createForm.role === 'seller' && (
                <div className="grid gap-2">
                  <Label htmlFor="quick-seller-code">Code vendeur</Label>
                  <Input
                    id="quick-seller-code"
                    value={createForm.seller_code}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, seller_code: e.target.value.toUpperCase() }))}
                    placeholder="Ex: 105"
                  />
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="quick-pin">PIN (optionnel)</Label>
                <Input
                  id="quick-pin"
                  type="password"
                  value={createForm.pin}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, pin: e.target.value }))}
                  placeholder="PIN de connexion"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModeSaisie(false)} disabled={submitting}>
                Annuler
              </Button>
              <Button onClick={handleCreate} disabled={submitting}>
                {submitting ? 'Création...' : 'Enregistrer'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Mode Liste: tableau des utilisateurs */
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Agence</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => {
                  const roleColor = ROLE_COLORS[user.role] || ROLE_COLORS.operator
                  const permCount = user.seller_code ? getPermissionCount(user.id) : 0
                  return (
                    <TableRow
                      key={user.id}
                      className="cursor-pointer"
                      onClick={() => selectUserForTab(user, 'modifier')}
                    >
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell className="font-mono text-xs">{user.seller_code || '-'}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${roleColor}`}>
                          {ROLE_LABELS[user.role] || user.role}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Building2 className="h-3 w-3" />
                          {user.agency_name || '-'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {formatPhone(user.phone)}
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.role === 'seller' ? (
                          <Badge variant="outline" className="text-xs">
                            <Shield className="mr-1 h-3 w-3" />
                            {permCount} permissions
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEditModal(user)
                          }}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
                {filteredUsers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      Aucun utilisateur trouvé
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )

  // ---------- Tab: Nouvel Utilisateur ----------
  const renderNouvelTab = () => (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-bold flex items-center gap-1.5">
            <UserPlus className="h-3.5 w-3.5" /> Nouvel Utilisateur
          </CardTitle>
          <p className="text-xs text-muted-foreground">Créer un compte utilisateur avec accès</p>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="tab-create-name">Nom complet</Label>
              <Input
                id="tab-create-name"
                value={createForm.full_name}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))}
                placeholder="Ex: SAID ALI"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tab-create-phone">Téléphone</Label>
              <Input
                id="tab-create-phone"
                value={createForm.phone}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="06XXXXXXXX"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tab-create-agency">Agence</Label>
              <Select value={createForm.agency_id || ''} onValueChange={(v) => setCreateForm((prev) => ({ ...prev, agency_id: v || null }))}>
                <SelectTrigger id="tab-create-agency">
                  <SelectValue placeholder="Sélectionner une agence" />
                </SelectTrigger>
                <SelectContent>
                  {agencies.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.code} - {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tab-create-role">Rôle</Label>
              <Select value={createForm.role} onValueChange={(v) => v && setCreateForm((prev) => ({ ...prev, role: v }))}>
                <SelectTrigger id="tab-create-role">
                  <SelectValue placeholder="Sélectionner un rôle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="seller">Vendeur</SelectItem>
                  <SelectItem value="operator">Opérateur</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {createForm.role === 'seller' && (
              <div className="grid gap-2">
                <Label htmlFor="tab-create-seller-code">Code vendeur</Label>
                <Input
                  id="tab-create-seller-code"
                  value={createForm.seller_code}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, seller_code: e.target.value.toUpperCase() }))}
                  placeholder="Ex: 105"
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="tab-create-pin">PIN (optionnel)</Label>
              <Input
                id="tab-create-pin"
                type="password"
                value={createForm.pin}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, pin: e.target.value }))}
                placeholder="PIN de connexion"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateForm({
              full_name: '', email: '', phone: '', agency_id: agencies[0]?.id || null,
              seller_code: '', pin: '', role: 'operator', password: '', confirmPassword: '',
              authorizedAgencies: [], rfid_code: '',
            })} disabled={submitting}>
              Réinitialiser
            </Button>
            <Button onClick={handleCreate} disabled={submitting}>
              {submitting ? 'Création...' : 'Créer'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )

  // ---------- Tab: Modifier Utilisateur ----------
  const renderModifierTab = () => (
    <div className="space-y-4">
      {selectedUser ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-bold flex items-center gap-1.5">
              <Edit3 className="h-3.5 w-3.5" /> Modifier l'utilisateur
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {selectedUser?.seller_code} - {selectedUser?.full_name}
            </p>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="tab-edit-name">Nom complet</Label>
                <Input
                  id="tab-edit-name"
                  value={editForm.full_name}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, full_name: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tab-edit-phone">Téléphone</Label>
                <Input
                  id="tab-edit-phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tab-edit-agency">Agence</Label>
                <Select value={editForm.agency_id || ''} onValueChange={(v) => setEditForm((prev) => ({ ...prev, agency_id: v || null }))}>
                  <SelectTrigger id="tab-edit-agency">
                    <SelectValue placeholder="Sélectionner une agence" />
                  </SelectTrigger>
                  <SelectContent>
                    {agencies.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.code} - {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tab-edit-role">Rôle</Label>
                <Select value={editForm.role} onValueChange={(v) => v && setEditForm((prev) => ({ ...prev, role: v }))}>
                  <SelectTrigger id="tab-edit-role">
                    <SelectValue placeholder="Sélectionner un rôle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="seller">Vendeur</SelectItem>
                    <SelectItem value="operator">Opérateur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <Key className="h-4 w-4" />
                <Label className="text-sm font-semibold">Données de connexion</Label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="tab-edit-username">Utilisateur</Label>
                  <Input
                    id="tab-edit-username"
                    value={selectedUser.seller_code || selectedUser.full_name || ''}
                    disabled
                    className="bg-muted"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="tab-edit-password">Mot de passe</Label>
                  <Input
                    id="tab-edit-password"
                    type="password"
                    value={editForm.password}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, password: e.target.value }))}
                    placeholder="Nouveau mot de passe"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="tab-edit-confirm-password">Vérification</Label>
                  <Input
                    id="tab-edit-confirm-password"
                    type="password"
                    value={editForm.confirmPassword}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                    placeholder="Confirmer le mot de passe"
                  />
                </div>
              </div>
            </div>

            {selectedUser.role === 'seller' && (
              <>
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <Shield className="h-4 w-4" />
                    <Label className="text-sm font-semibold">APP Mobile - Autorisation</Label>
                  </div>
                  {loadingPermissions ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {APP_PERMISSIONS.map((perm) => {
                        const current = selectedPermissions.find((p) => p.permission_key === perm.key)
                        const checked = current ? current.is_allowed : false
                        return (
                          <div key={perm.key} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                            <span className="text-sm">{perm.label}</span>
                            <ToggleSwitch checked={checked} onChange={() => togglePermission(perm.key)} />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <Building2 className="h-4 w-4" />
                    <Label className="text-sm font-semibold">Autoriser Agence</Label>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {agencies.map((agency) => {
                      const isAuthorized = editForm.authorizedAgencies.includes(agency.id)
                      return (
                        <div
                          key={agency.id}
                          className={cn(
                            'flex items-center justify-between rounded-lg border p-2.5 cursor-pointer transition-colors',
                            isAuthorized ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                          )}
                          onClick={() => toggleAgency(agency.id)}
                        >
                          <span className="text-sm">{agency.code}: {agency.name}</span>
                          {isAuthorized && <CheckCircle2 className="h-4 w-4 text-primary" />}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <Lock className="h-4 w-4" />
                    <Label className="text-sm font-semibold">POS</Label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="tab-edit-rfid">Code RFID</Label>
                      <Input
                        id="tab-edit-rfid"
                        value={editForm.rfid_code}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, rfid_code: e.target.value }))}
                        placeholder="Code carte RFID"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="tab-edit-pin">PIN</Label>
                      <Input
                        id="tab-edit-pin"
                        type="password"
                        value={editForm.pin}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, pin: e.target.value }))}
                        placeholder="PIN de connexion"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditOpen(false)} disabled={submitting}>
                Annuler
              </Button>
              <Button onClick={handleUpdate} disabled={submitting}>
                {submitting ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
              {selectedUser?.role === 'seller' && (
                <Button onClick={handleSavePermissions} disabled={submitting || loadingPermissions}>
                  <Shield className="mr-2 h-4 w-4" />
                  Sauvegarder Permissions
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Sélectionnez un utilisateur depuis l'onglet "Liste" pour le modifier.
          </CardContent>
        </Card>
      )}
    </div>
  )

  // ---------- Tab: Autorisations ----------
  const renderAutorisationsTab = () => (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-bold flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" /> Autorisations &amp; Accès
          </CardTitle>
          <p className="text-xs text-muted-foreground">Gérer les permissions des utilisateurs (vendeurs)</p>
        </CardHeader>
        <CardContent className="p-4">
          <p className="text-xs text-muted-foreground mb-4">
            Sélectionnez un utilisateur depuis l'onglet "Liste" puis accédez à l'onglet "Modifier" pour configurer ses autorisations.
          </p>
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button onClick={openCreateModal} size="sm">
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Créer un nouvel utilisateur
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Gestion des Utilisateurs</h1>
          <p className="text-sm text-muted-foreground">
            {users.length} utilisateurs enregistrés
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/users/new">
            <Button size="sm" variant="outline" className="text-xs">
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Ajouter (Écran Desktop)
            </Button>
          </Link>
          <Link href="/admin/users/edit">
            <Button size="sm" variant="outline" className="text-xs">
              <Edit3 className="mr-1.5 h-3.5 w-3.5" />
              Modifier Utilisateur
            </Button>
          </Link>
          <Link href="/admin/permissions">
            <Button size="sm" variant="outline" className="text-xs">
              <Shield className="mr-1.5 h-3.5 w-3.5" />
              Autorisations &amp; Accès
            </Button>
          </Link>
          <Button onClick={openCreateModal} size="sm" className="text-xs">
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            Nouveau Rapide
          </Button>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-4">
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'liste' | 'nouvel' | 'modifier' | 'autorisations')}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-1 md:grid-cols-4">
            <TabsTrigger value="liste">
              <List className="mr-1.5 h-3.5 w-3.5" />
              Liste Utilisateurs
            </TabsTrigger>
            <TabsTrigger value="nouvel">
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Nouvel Utilisateur
            </TabsTrigger>
            <TabsTrigger value="modifier">
              <Edit3 className="mr-1.5 h-3.5 w-3.5" />
              Modifier Utilisateur
            </TabsTrigger>
            <TabsTrigger value="autorisations">
              <Shield className="mr-1.5 h-3.5 w-3.5" />
              Autorisations
            </TabsTrigger>
          </TabsList>

          <TabsContent value="liste" className="space-y-4">
            {renderListeTab()}
          </TabsContent>

          <TabsContent value="nouvel">
            {renderNouvelTab()}
          </TabsContent>

          <TabsContent value="modifier">
            {renderModifierTab()}
          </TabsContent>

          <TabsContent value="autorisations">
            {renderAutorisationsTab()}
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouvel Utilisateur</DialogTitle>
            <DialogDescription>Créer un compte utilisateur avec accès</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="dialog-create-name">Nom complet</Label>
              <Input
                id="dialog-create-name"
                value={createForm.full_name}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))}
                placeholder="Ex: SAID ALI"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dialog-create-phone">Téléphone</Label>
              <Input
                id="dialog-create-phone"
                value={createForm.phone}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="06XXXXXXXX"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dialog-create-agency">Agence</Label>
              <Select value={createForm.agency_id || ''} onValueChange={(v) => setCreateForm((prev) => ({ ...prev, agency_id: v || null }))}>
                <SelectTrigger id="dialog-create-agency">
                  <SelectValue placeholder="Sélectionner une agence" />
                </SelectTrigger>
                <SelectContent>
                  {agencies.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.code} - {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dialog-create-role">Rôle</Label>
              <Select value={createForm.role} onValueChange={(v) => v && setCreateForm((prev) => ({ ...prev, role: v }))}>
                <SelectTrigger id="dialog-create-role">
                  <SelectValue placeholder="Sélectionner un rôle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="seller">Vendeur</SelectItem>
                  <SelectItem value="operator">Opérateur</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {createForm.role === 'seller' && (
              <div className="grid gap-2">
                <Label htmlFor="dialog-create-seller-code">Code vendeur</Label>
                <Input
                  id="dialog-create-seller-code"
                  value={createForm.seller_code}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, seller_code: e.target.value.toUpperCase() }))}
                  placeholder="Ex: 105"
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="dialog-create-pin">PIN (optionnel)</Label>
              <Input
                id="dialog-create-pin"
                type="password"
                value={createForm.pin}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, pin: e.target.value }))}
                placeholder="PIN de connexion"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleCreate} disabled={submitting}>
              {submitting ? 'Création...' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier l'utilisateur</DialogTitle>
            <DialogDescription>
              {selectedUser?.seller_code} - {selectedUser?.full_name}
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="dialog-edit-name">Nom complet</Label>
                  <Input
                    id="dialog-edit-name"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="dialog-edit-phone">Téléphone</Label>
                  <Input
                    id="dialog-edit-phone"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="dialog-edit-agency">Agence</Label>
                  <Select value={editForm.agency_id || ''} onValueChange={(v) => setEditForm((prev) => ({ ...prev, agency_id: v || null }))}>
                    <SelectTrigger id="dialog-edit-agency">
                      <SelectValue placeholder="Sélectionner une agence" />
                    </SelectTrigger>
                    <SelectContent>
                      {agencies.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.code} - {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="dialog-edit-role">Rôle</Label>
                  <Select value={editForm.role} onValueChange={(v) => v && setEditForm((prev) => ({ ...prev, role: v }))}>
                    <SelectTrigger id="dialog-edit-role">
                      <SelectValue placeholder="Sélectionner un rôle" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="seller">Vendeur</SelectItem>
                      <SelectItem value="operator">Opérateur</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <Key className="h-4 w-4" />
                  <Label className="text-sm font-semibold">Données de connexion</Label>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid gap-2">
                    <Label htmlFor="dialog-edit-username">Utilisateur</Label>
                    <Input
                      id="dialog-edit-username"
                      value={selectedUser.seller_code || selectedUser.full_name || ''}
                      disabled
                      className="bg-muted"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="dialog-edit-password">Mot de passe</Label>
                    <Input
                      id="dialog-edit-password"
                      type="password"
                      value={editForm.password}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Nouveau mot de passe"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="dialog-edit-confirm-password">Vérification</Label>
                    <Input
                      id="dialog-edit-confirm-password"
                      type="password"
                      value={editForm.confirmPassword}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder="Confirmer le mot de passe"
                    />
                  </div>
                </div>
              </div>

              {selectedUser.role === 'seller' && (
                <>
                  <div className="rounded-lg border border-border p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b border-border pb-2">
                      <Shield className="h-4 w-4" />
                      <Label className="text-sm font-semibold">APP Mobile - Autorisation</Label>
                    </div>
                    {loadingPermissions ? (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {Array.from({ length: 8 }).map((_, i) => (
                          <Skeleton key={i} className="h-10 w-full" />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {APP_PERMISSIONS.map((perm) => {
                          const current = selectedPermissions.find((p) => p.permission_key === perm.key)
                          const checked = current ? current.is_allowed : false
                          return (
                            <div key={perm.key} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                              <span className="text-sm">{perm.label}</span>
                              <ToggleSwitch checked={checked} onChange={() => togglePermission(perm.key)} />
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-border p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b border-border pb-2">
                      <Building2 className="h-4 w-4" />
                      <Label className="text-sm font-semibold">Autoriser Agence</Label>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {agencies.map((agency) => {
                        const isAuthorized = editForm.authorizedAgencies.includes(agency.id)
                        return (
                          <div
                            key={agency.id}
                            className={cn(
                              'flex items-center justify-between rounded-lg border p-2.5 cursor-pointer transition-colors',
                              isAuthorized ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                            )}
                            onClick={() => toggleAgency(agency.id)}
                          >
                            <span className="text-sm">{agency.code}: {agency.name}</span>
                            {isAuthorized && <CheckCircle2 className="h-4 w-4 text-primary" />}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-border p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b border-border pb-2">
                      <Lock className="h-4 w-4" />
                      <Label className="text-sm font-semibold">POS</Label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="dialog-edit-rfid">Code RFID</Label>
                        <Input
                          id="dialog-edit-rfid"
                          value={editForm.rfid_code}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, rfid_code: e.target.value }))}
                          placeholder="Code carte RFID"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="dialog-edit-pin">PIN</Label>
                        <Input
                          id="dialog-edit-pin"
                          type="password"
                          value={editForm.pin}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, pin: e.target.value }))}
                          placeholder="PIN de connexion"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              {submitting ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
            {selectedUser?.role === 'seller' && (
              <Button onClick={handleSavePermissions} disabled={submitting || loadingPermissions}>
                <Shield className="mr-2 h-4 w-4" />
                Sauvegarder Permissions
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
