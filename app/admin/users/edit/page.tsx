'use client'

import React, { Suspense } from 'react'
import {
  Building2,
  KeyRound,
  Link2,
  Monitor,
  RefreshCw,
  Save,
  Shield,
  Smartphone,
  UserPlus,
  Users,
} from 'lucide-react'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { useUserEditController } from '@/hooks/useUserEditController'
import { UsersListModeView } from '@/components/admin/users/edit/UsersListModeView'
import { UserProfileAndRolesTab } from '@/components/admin/users/edit/UserProfileAndRolesTab'
import { UserAgenciesTab } from '@/components/admin/users/edit/UserAgenciesTab'
import {
  UserDesktopPermissionsTab,
  UserMobilePermissionsTab,
} from '@/components/admin/users/edit/UserPermissionsTabs'
import { UserMenuTreeTab } from '@/components/admin/users/edit/UserMenuTreeTab'
import { NewUserAccountTab } from '@/components/admin/users/edit/NewUserAccountTab'
import { UserConfigModals } from '@/components/admin/users/edit/UserConfigModals'

function EditUserContent() {
  const c = useUserEditController()

  const tabs = [
    { id: 'profil' as const, label: '1. Profil & POS', icon: KeyRound, badge: c.posType },
    {
      id: 'agences' as const,
      label: '2. Agences',
      icon: Building2,
      badge: `${c.activeAgenciesCount}/${c.liveAgenciesOptions.length}`,
    },
    {
      id: 'mobile' as const,
      label: '3. Permissions Mobile',
      icon: Smartphone,
      badge: `${c.activeMobileCount}/${c.totalMobileCount}`,
    },
    {
      id: 'desktop' as const,
      label: '4. Permissions Desktop',
      icon: Monitor,
      badge: `${c.activeDesktopCount}/${c.totalDesktopCount}`,
    },
    { id: 'menus' as const, label: '5. Menus (3 Niveaux)', icon: Shield, badge: null },
    { id: 'new' as const, label: '6. Nouvel Utilisateur', icon: UserPlus, badge: null },
  ]

  return (
    <div className="w-full flex justify-center items-start pt-1 pb-8 font-sans select-none text-slate-800">
      {/* Unified SALGES Users & Permissions Hub Window */}
      <div className="w-full max-w-7xl rounded-lg border border-slate-300 bg-white shadow-md overflow-hidden">
        {/* Title Bar + Active User Selector + Mode Saisie / Mode Liste */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
              SALGES — Centre Unifié Utilisateurs &amp; Autorisations
            </span>

            {!c.showUsersListView && c.activeHubTab !== 'new' && (
              <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-md px-2.5 py-1 shadow-2xs">
                <Users className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                <span className="text-[11px] font-bold text-slate-600">Utilisateur :</span>
                <select
                  value={c.resolvedSelectedUserOption}
                  onChange={(e) => c.handleUserChange(e.target.value)}
                  className="bg-sky-50/50 border border-slate-300 rounded px-2 py-0.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 min-w-[180px]"
                >
                  {c.sortedUsersList.map((u) => (
                    <option key={u.username} value={u.username}>
                      {u.username}
                      {u.fullName && u.fullName !== u.username ? ` : ${u.fullName}` : ''} ({u.type})
                    </option>
                  ))}
                </select>
                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-extrabold uppercase">
                  {c.posType}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ModeSaisieListeToggle
              isListMode={c.showUsersListView}
              onToggle={() => c.setShowUsersListView((v) => !v)}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={c.usersList.length}
            />
            <button
              type="button"
              onClick={() => c.router.push('/admin/roles')}
              className="px-2.5 py-1 rounded border border-sky-300 bg-sky-50 text-[11px] font-bold flex items-center gap-1 text-sky-900 hover:bg-sky-100 transition cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 text-sky-700" />
              <span>{c.isAr ? 'تعريف الأدوار' : 'Définir les Rôles'}</span>
            </button>
            <button
              type="button"
              onClick={() => c.router.push('/admin/affectation')}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold flex items-center gap-1 text-slate-700 hover:bg-sky-50 hover:text-[#0284c7] transition cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Affectations</span>
            </button>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">
                _
              </span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">
                □
              </span>
              <span
                onClick={() => c.router.push('/admin')}
                className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
              >
                ✕
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Multi-Tab Navigation Strip */}
        {!c.showUsersListView && (
          <div className="bg-slate-100 border-b border-slate-300 px-3 pt-2 flex flex-wrap items-end gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = c.activeHubTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-state={isActive ? 'active' : 'inactive'}
                  onClick={() => c.setActiveHubTab(tab.id)}
                  className={`px-3 py-2 rounded-t-md border-t border-l border-r text-[11.5px] font-bold flex items-center gap-1.5 transition cursor-pointer -mb-px ${
                    isActive
                      ? 'bg-white text-[#0284c7] border-slate-300 border-b-2 border-b-white shadow-2xs z-10'
                      : 'bg-slate-200/70 text-slate-600 border-transparent hover:bg-white/80 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                        isActive ? 'bg-sky-100 text-sky-800' : 'bg-slate-300/80 text-slate-700'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Mode Liste */}
        {c.showUsersListView && (
          <UsersListModeView
            usersCount={c.usersList.length}
            filteredUsers={c.filteredUsersTable}
            selectedUser={c.selectedUser}
            usersTableSearch={c.usersTableSearch}
            onSearchChange={c.setUsersTableSearch}
            usersRoleFilter={c.usersRoleFilter}
            onRoleFilterChange={c.setUsersRoleFilter}
            usersRoleMap={c.usersRoleMap}
            definedRoles={c.definedRoles}
            isAr={c.isAr}
            onOpenUser={c.handleOpenUserFromList}
            onCreateNewClick={c.handleOpenCreateFromList}
          />
        )}

        {/* Tab 6: Nouvel Utilisateur */}
        {!c.showUsersListView && c.activeHubTab === 'new' && (
          <NewUserAccountTab controller={c} />
        )}

        {/* Tab 5: Menus (3 Niveaux) */}
        {!c.showUsersListView && c.activeHubTab === 'menus' && (
          <UserMenuTreeTab
            resolvedSelectedUserOption={c.resolvedSelectedUserOption}
            sortedUsersList={c.sortedUsersList}
            onUserChange={c.handleUserChange}
            selectedAgencyAuth={c.selectedAgencyAuth}
            onSelectedAgencyAuthChange={c.setSelectedAgencyAuth}
            authorizedAgenciesList={c.authorizedAgenciesList}
            totalSystemAgenciesCount={c.systemAgencies.length}
            allowAllMenus={c.allowAllMenus}
            onToggleAllMenus={c.handleToggleAllMenus}
            menuTree={c.menuTree}
            selectedL1={c.selectedL1}
            selectedL2={c.selectedL2}
            currentL1Node={c.currentL1Node}
            currentL2Node={c.currentL2Node}
            onSelectL1={c.handleSelectL1}
            onSelectL2={c.setSelectedL2}
            onToggleL1={c.toggleL1}
            onToggleL2={c.toggleL2}
            onToggleL3={c.toggleL3}
          />
        )}

        {/* Tab 1: Profil, Connexion, Plafonds & Rôles */}
        {!c.showUsersListView && c.activeHubTab === 'profil' && (
          <UserProfileAndRolesTab controller={c} />
        )}

        {/* Tab 2: Agences Autorisées */}
        {!c.showUsersListView && c.activeHubTab === 'agences' && (
          <UserAgenciesTab
            selectedUser={c.selectedUser}
            activeAgenciesCount={c.activeAgenciesCount}
            totalAgenciesCount={c.liveAgenciesOptions.length}
            agencySearchQuery={c.agencySearchQuery}
            onAgencySearchChange={c.setAgencySearchQuery}
            filteredAgenciesOptions={c.filteredAgenciesOptions}
            authorizedAgencies={c.authorizedAgencies}
            onToggleAgency={c.toggleAgency}
            onSelectAllAgencies={c.handleSelectAllAgencies}
          />
        )}

        {/* Tab 3: Permissions Mobile */}
        {!c.showUsersListView && c.activeHubTab === 'mobile' && (
          <UserMobilePermissionsTab
            activeMobileCount={c.activeMobileCount}
            totalMobileCount={c.totalMobileCount}
            permSearchQuery={c.permSearchQuery}
            onPermSearchChange={c.setPermSearchQuery}
            selectedAgencyAuth={c.selectedAgencyAuth}
            onSelectedAgencyAuthChange={c.setSelectedAgencyAuth}
            authorizedAgenciesList={c.authorizedAgenciesList}
            mobileTab={c.mobileTab}
            onMobileTabChange={c.setMobileTab}
            mobilePerms={c.mobilePerms}
            visibleMobileGroups={c.visibleMobileGroups}
            onToggleMobile={c.toggleMobile}
            onSetAllMobilePerms={c.handleSetAllMobilePerms}
            onToggleMobileGroup={c.handleToggleMobileGroup}
            onOpenModal={c.openPermissionModal}
            prixType={c.prixType}
            onPrixTypeChange={c.setPrixType}
          />
        )}

        {/* Tab 4: Permissions Desktop */}
        {!c.showUsersListView && c.activeHubTab === 'desktop' && (
          <UserDesktopPermissionsTab
            activeDesktopCount={c.activeDesktopCount}
            totalDesktopCount={c.totalDesktopCount}
            permSearchQuery={c.permSearchQuery}
            onPermSearchChange={c.setPermSearchQuery}
            desktopTab={c.desktopTab}
            onDesktopTabChange={c.setDesktopTab}
            desktopPerms={c.desktopPerms}
            visibleDesktopGroups={c.visibleDesktopGroups}
            onToggleDesktop={c.toggleDesktop}
            onSetAllDesktopPerms={c.handleSetAllDesktopPerms}
            onToggleDesktopGroup={c.handleToggleDesktopGroup}
            onOpenModal={c.openPermissionModal}
          />
        )}

        {/* 5 Configuration Modals (mounted only when active) */}
        {c.anyModalOpen && <UserConfigModals controller={c} />}

        {/* Bottom Action Button */}
        {!c.showUsersListView && c.activeHubTab !== 'new' && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
              <span>
                Profil en cours d&apos;édition :{' '}
                <strong className="text-slate-900">{c.selectedUser}</strong>
              </span>
              <span className="text-slate-300">•</span>
              <span>
                {c.activeAgenciesCount} agence(s) · {c.activeMobileCount} mobile ·{' '}
                {c.activeDesktopCount} desktop
              </span>
            </div>
            <button
              type="button"
              onClick={c.handleSave}
              disabled={c.saving}
              className="min-w-[220px] px-6 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] active:bg-[#026aa2] text-white rounded-md shadow-xs text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {c.saving ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Enregistrer Profil &amp; Autorisations</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function EditUserDesktopPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-slate-500">Chargement...</div>}>
      <EditUserContent />
    </Suspense>
  )
}
