'use client'

import React, { useEffect, useCallback, Suspense } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import SalgesScreenTemplate from '@/components/admin/SalgesScreenTemplate'
import { useDesktopShellController } from '@/hooks/useDesktopShellController'
import { ShellTopRoleBar } from '@/components/admin/shell/ShellTopRoleBar'
import { ShellSidebar } from '@/components/admin/shell/ShellSidebar'
import { ShellHeaderBar } from '@/components/admin/shell/ShellHeaderBar'
import { ShellClassicHomeBanner } from '@/components/admin/shell/ShellClassicHomeBanner'
import { ShellStatusFooter } from '@/components/admin/shell/ShellStatusFooter'
import type { MainSectionId } from '@/lib/admin/desktop-shell-types'

export type { MainSectionId, RolePermissionTemplate, SubMenuItem } from '@/lib/admin/desktop-shell-types'
export { ROLE_PERMISSION_TEMPLATES } from '@/lib/admin/desktop-shell-roles'

const CommandPalette = dynamic(() => import('@/components/admin/CommandPalette'), { ssr: false })
const ChangeAgencyModal = dynamic(() => import('@/components/admin/shell/ChangeAgencyModal'), { ssr: false })
const LogoutConfirmModal = dynamic(() => import('@/components/admin/shell/LogoutConfirmModal'), { ssr: false })

function ShellSearchObserver({ onQueryChange }: { onQueryChange: (q: string) => void }) {
  const searchParams = useSearchParams()
  const q = searchParams.toString()
  useEffect(() => {
    onQueryChange(q)
  }, [q, onQueryChange])
  return null
}

export default function SalgesDesktopShell({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const ctrl = useDesktopShellController()

  const handleSelectSection = useCallback((id: MainSectionId) => {
    ctrl.setActiveSectionId(id)
    ctrl.setSecondaryCollapsed(false)
  }, [ctrl])

  const handleToggleCollapsed = useCallback(() => {
    ctrl.setSecondaryCollapsed((prev) => !prev)
  }, [ctrl])

  const handleCollapseMobile = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      ctrl.setSecondaryCollapsed(true)
    }
  }, [ctrl])

  const handleOpenCommandPalette = useCallback(() => {
    ctrl.setCommandPaletteOpen(true)
  }, [ctrl])

  if (ctrl.pathname === '/admin/login') {
    return <>{children}</>
  }

  const showClassicHomeBanner = ctrl.pathname === '/admin' && ctrl.workspaceMode === 'classic'

  return (
    <div
      dir={ctrl.isAr ? 'rtl' : 'ltr'}
      className={`flex flex-col h-screen supports-[height:100dvh]:h-dvh w-full max-w-full overflow-hidden bg-[#f0f4f8] font-sans text-slate-800 antialiased select-none ${
        ctrl.isAr ? 'text-right' : 'text-left'
      } ${ctrl.workspaceMode === 'classic' ? 'ms-access-classic-shell' : 'ms-access-modern-shell'} ${
        ctrl.density === 'compact' ? 'salges-density-compact' : ''
      }`}
    >
      <Suspense fallback={null}>
        <ShellSearchObserver onQueryChange={ctrl.setCurrentQuery} />
      </Suspense>

      {!ctrl.focusMode && (
        <ShellTopRoleBar
          isAr={ctrl.isAr}
          activeSmartRole={ctrl.activeSmartRole}
          visibleTopRoles={ctrl.visibleTopRoles}
          activeRoleDef={ctrl.activeRoleDef}
          onSelectRole={ctrl.handleSelectSalgesRole}
        />
      )}

      <div dir={ctrl.isAr ? 'rtl' : 'ltr'} className="flex flex-row flex-1 min-h-0 min-w-0 overflow-hidden relative">
        <ShellSidebar
          isAr={ctrl.isAr}
          pathname={ctrl.pathname}
          currentQuery={ctrl.currentQuery}
          localizedSections={ctrl.localizedSections}
          activeSectionId={ctrl.activeSectionId}
          onSelectSection={handleSelectSection}
          secondaryCollapsed={ctrl.secondaryCollapsed}
          onToggleCollapsed={handleToggleCollapsed}
          currentSection={ctrl.currentSection}
          searchScreenText={ctrl.searchScreenText}
          onSearchChange={ctrl.setSearchScreenText}
          filteredItems={ctrl.filteredItems}
          expandedIds={ctrl.expandedIds}
          onToggleExpand={ctrl.toggleExpand}
           onAction={ctrl.handleAction}
           onCollapseMobile={handleCollapseMobile}
           onLogout={() => ctrl.setLogoutConfirmOpen(true)}
         />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#f1f5f9]">
          {!ctrl.focusMode && (
            <ShellHeaderBar
              isAr={ctrl.isAr}
              setLanguage={ctrl.setLanguage}
              telegramAlertCount={ctrl.telegramAlertCount}
              userCardOpen={ctrl.userCardOpen}
              setUserCardOpen={ctrl.setUserCardOpen}
              activeUsername={ctrl.activeUsername}
              activeUserCode={ctrl.activeUserCode}
              density={ctrl.density}
              focusMode={ctrl.focusMode}
              onToggleSidebar={handleToggleCollapsed}
              onOpenCommandPalette={handleOpenCommandPalette}
              onToggleWorkspaceMode={ctrl.handleToggleWorkspaceMode}
              onToggleDensity={ctrl.handleToggleDensity}
              onToggleFocusMode={ctrl.handleToggleFocusMode}
              onCloseProgram={ctrl.handleCloseProgram}
            />
          )}

          <main ref={ctrl.mainRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-[#f1f5f9] flex flex-col relative">
            {showClassicHomeBanner && (
              <ShellClassicHomeBanner
                isAr={ctrl.isAr}
                currentAgency={ctrl.currentAgency}
                formattedToday={ctrl.formattedToday}
              />
            )}

            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.03] z-0 overflow-hidden">
              <div className="flex flex-col items-center">
                <div className="flex h-24 w-24 sm:h-36 sm:w-36 items-center justify-center rounded-3xl border-4 sm:border-8 border-[#0284c7] text-5xl sm:text-7xl font-black text-[#0284c7]">
                  S
                </div>
                <span className="text-4xl sm:text-6xl font-black tracking-widest text-slate-900 mt-3">SALGES</span>
              </div>
            </div>

            <div
              className={`flex-1 flex flex-col min-h-0 min-w-0 z-10 print:p-0 print:overflow-visible ${
                showClassicHomeBanner
                  ? 'px-2 sm:px-4 lg:px-6 pb-2 sm:pb-3'
                  : ctrl.workspaceMode === 'classic'
                  ? 'p-1 sm:p-1.5'
                  : 'p-1 sm:p-2 md:p-2.5'
              }`}
            >
              <SalgesScreenTemplate
                pathname={ctrl.pathname}
                searchQuery={ctrl.currentQuery}
                isAr={ctrl.isAr}
                workspaceMode={ctrl.workspaceMode}
                density={ctrl.density}
                focusMode={ctrl.focusMode}
                activeUsername={ctrl.activeUsername}
                currentAgency={ctrl.currentAgency}
                currentTime={ctrl.currentTime}
                secondaryCollapsed={ctrl.secondaryCollapsed}
                scrollContainerRef={ctrl.mainRef}
                screenPermissions={ctrl.currentScreenCrud}
                activeRoleLabel={ctrl.activeRoleDisplayLabel}
                onToggleSidebar={handleToggleCollapsed}
                onMaximizePane={() => ctrl.setSecondaryCollapsed(true)}
                onCloseToHome={() => router.push('/admin')}
                onToggleWorkspaceMode={ctrl.handleToggleWorkspaceMode}
                onToggleDensity={ctrl.handleToggleDensity}
                onToggleFocusMode={ctrl.handleToggleFocusMode}
              >
                {children}
              </SalgesScreenTemplate>
            </div>
          </main>
        </div>
      </div>

      {ctrl.commandPaletteOpen && (
        <CommandPalette
          open={ctrl.commandPaletteOpen}
          onOpenChange={ctrl.setCommandPaletteOpen}
          onSelectAgency={(ag) => {
            ctrl.setCurrentAgency(ag)
            toast.success(ctrl.isAr ? `وكالة SALGES النشطة : ${ag}` : `Agence SALGES active : ${ag}`)
          }}
        />
      )}

       {ctrl.changeAgencyModalOpen && (
        <ChangeAgencyModal
          isAr={ctrl.isAr}
          tempAgencySelect={ctrl.tempAgencySelect}
          setTempAgencySelect={ctrl.setTempAgencySelect}
          availableAgenciesList={ctrl.availableAgenciesList}
          onClose={() => ctrl.setChangeAgencyModalOpen(false)}
          onConfirm={ctrl.handleConfirmChangeAgency}
        />
      )}

      {ctrl.logoutConfirmOpen && (
        <LogoutConfirmModal
          isAr={ctrl.isAr}
          isLoggingOut={ctrl.isLoggingOut}
          onClose={() => ctrl.setLogoutConfirmOpen(false)}
          onConfirm={ctrl.handleConfirmLogout}
        />
      )}

      <ShellStatusFooter
        isAr={ctrl.isAr}
        currentAgency={ctrl.currentAgency}
        currentTime={ctrl.currentTime}
      />
    </div>
  )
}
