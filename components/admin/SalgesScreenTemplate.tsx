'use client'

import React, { createContext, useContext, useMemo, useRef } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Layers,
  Lock,
  Maximize2,
  PanelLeft,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { WorkspaceDensity, WorkspaceUiMode } from '@/lib/smart-alerts'
import { resolveScreenHeaderMeta } from '@/lib/salges-ui-template'
import type { ScreenCrudPermissions } from '@/lib/menu-permissions-tree'

export interface ActiveScreenPermissionContextValue extends ScreenCrudPermissions {
  roleLabel: string
}

const DEFAULT_SCREEN_PERMS: ActiveScreenPermissionContextValue = {
  canView: true,
  canEdit: true,
  canDelete: true,
  matchedNodeIds: [],
  roleLabel: 'SALGES Admin',
}

const SalgesScreenPermissionsContext = createContext<ActiveScreenPermissionContextValue>(
  DEFAULT_SCREEN_PERMS
)

export function useSalgesScreenPermissions(): ActiveScreenPermissionContextValue {
  return useContext(SalgesScreenPermissionsContext)
}

const DELETE_ACTION_PATTERN = /(\bsupprimer\b|\bsuppression\b|\bdelete\b|\bannuler\s+bl\b|\bannuler\s+ticket\b|حذف|مسح)/i
const EDIT_ACTION_PATTERN = /(\benregistrer\b|\bsauvegarder\b|\bmodifier\b|\bajouter\b|\bnouveau\b|\bnouvelle\b|\bcréer\b|\bvalider\b|\bimporter\b|\bsave\b|\bcreate\b|\bupdate\b|حفظ|تعديل|إضافة|جديد|مصادقة|تأكيد)/i
const READ_SAFE_PATTERN = /(\bfiltrer\b|\brechercher\b|\bimprimer\b|\bexporter\b|\bexcel\b|\bpdf\b|\bconsulter\b|\bfermer\b|\bouvrir\b|\bmode\s+liste\b|\bmode\s+saisie\b|\bactualiser\b|طباعة|تصدير|بحث|تحديث|إغلاق)/i

function extractButtonIntent(el: HTMLElement): string {
  const explicit = el.getAttribute('data-perm-action') || ''
  const text = (el.textContent || '').trim()
  const title = el.getAttribute('title') || ''
  const aria = el.getAttribute('aria-label') || ''
  return `${explicit} ${text} ${title} ${aria}`.trim()
}

export interface SalgesScreenTemplateProps {
  pathname: string
  searchQuery: string
  isAr: boolean
  workspaceMode: WorkspaceUiMode
  density?: WorkspaceDensity
  focusMode?: boolean
  activeUsername: string
  currentAgency: string
  currentTime: string
  secondaryCollapsed: boolean
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>
  screenPermissions?: ScreenCrudPermissions
  activeRoleLabel?: string
  onToggleSidebar: () => void
  onMaximizePane: () => void
  onCloseToHome: () => void
  onToggleWorkspaceMode: () => void
  onToggleDensity?: () => void
  onToggleFocusMode?: () => void
  children: React.ReactNode
}

export default function SalgesScreenTemplate({
  pathname,
  searchQuery,
  isAr,
  workspaceMode,
  density = 'compact',
  focusMode = false,
  activeUsername,
  currentAgency,
  currentTime,
  secondaryCollapsed,
  scrollContainerRef,
  screenPermissions,
  activeRoleLabel = 'SALGES Admin',
  onToggleSidebar,
  onMaximizePane,
  onCloseToHome,
  onToggleWorkspaceMode,
  onToggleDensity,
  onToggleFocusMode,
  children,
}: SalgesScreenTemplateProps) {
  const bodyRef = useRef<HTMLDivElement>(null)

  const effectivePerms = useMemo<ActiveScreenPermissionContextValue>(
    () => ({
      canView: screenPermissions ? screenPermissions.canView : true,
      canEdit: screenPermissions ? screenPermissions.canEdit : true,
      canDelete: screenPermissions ? screenPermissions.canDelete : true,
      matchedNodeIds: screenPermissions?.matchedNodeIds || [],
      roleLabel: activeRoleLabel,
    }),
    [screenPermissions, activeRoleLabel]
  )

  const handlePermissionClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (effectivePerms.canEdit && effectivePerms.canDelete) return
    const target = e.target as HTMLElement | null
    if (!target) return
    const interactive = target.closest('button, [role="button"], a[data-perm-action]') as HTMLElement | null
    if (!interactive) return

    const explicit = (interactive.getAttribute('data-perm-action') || '').toLowerCase()
    const intent = extractButtonIntent(interactive)

    if (!effectivePerms.canDelete && (explicit === 'delete' || DELETE_ACTION_PATTERN.test(intent))) {
      e.preventDefault()
      e.stopPropagation()
      toast.error(
        isAr
          ? `⛔ الحذف غير مسموح: دورك (${effectivePerms.roleLabel}) لا يمنح صلاحية الحذف في هذه الشاشة`
          : `⛔ Suppression refusée : votre rôle (${effectivePerms.roleLabel}) n’autorise pas la suppression sur cet écran`
      )
      return
    }

    if (
      !effectivePerms.canEdit &&
      !READ_SAFE_PATTERN.test(intent) &&
      (explicit === 'edit' || EDIT_ACTION_PATTERN.test(intent))
    ) {
      e.preventDefault()
      e.stopPropagation()
      toast.error(
        isAr
          ? `⛔ وضع القراءة فقط: دورك (${effectivePerms.roleLabel}) لا يمنح صلاحية تعديل البيانات في هذه الشاشة`
          : `⛔ Lecture seule : votre rôle (${effectivePerms.roleLabel}) n’autorise pas la modification des données sur cet écran`
      )
    }
  }

  const handlePermissionSubmitCapture = (e: React.FormEvent<HTMLDivElement>) => {
    if (effectivePerms.canEdit) return
    e.preventDefault()
    e.stopPropagation()
    toast.error(
      isAr
        ? `⛔ وضع القراءة فقط: دورك (${effectivePerms.roleLabel}) لا يسمح بحفظ أو تغيير البيانات`
        : `⛔ Lecture seule : votre rôle (${effectivePerms.roleLabel}) n’autorise pas l’enregistrement de modifications`
    )
  }

  const headerMeta = useMemo(
    () => resolveScreenHeaderMeta(pathname, searchQuery, isAr),
    [pathname, searchQuery, isAr]
  )

  const renderRestrictedScreen = () => (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl border border-rose-200 bg-white shadow-md p-6 text-center space-y-3">
        <div className="mx-auto h-12 w-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">
          {isAr ? 'غير مصرح بالولوج إلى هذه الشاشة' : 'Accès Refusé à cet Écran'}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {isAr
            ? `الدور الممنوح لحسابك (${effectivePerms.roleLabel}) لا يتضمن صلاحية الولوج إلى "${headerMeta.title}". تواصل مع مدير النظام لتعديل صلاحيات الدور.`
            : `Le rôle attribué à votre compte (${effectivePerms.roleLabel}) n’inclut pas l’accès à « ${headerMeta.title} ». Contactez l’administrateur pour ajuster ce rôle.`}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onCloseToHome}
            className="px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer"
          >
            {isAr ? 'العودة إلى لوحة القيادة' : 'Retour au Tableau de Bord'}
          </button>
        </div>
      </div>
    </div>
  )

  const permissionStatusBadge =
    !effectivePerms.canEdit ? (
      <span
        title={isAr ? 'صلاحية القراءة فقط (بدون تعديل أو حذف)' : 'Mode Consultation seule (Modification & Suppression bloquées)'}
        className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-200 shrink-0"
      >
        <Lock className="h-2.5 w-2.5" />
        <span>{isAr ? 'قراءة فقط' : 'Lecture seule'}</span>
      </span>
    ) : !effectivePerms.canDelete ? (
      <span
        title={isAr ? 'ولوج وتعديل بدون صلاحية الحذف' : 'Accès & Modification autorisés (Suppression bloquée)'}
        className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 border border-sky-400/40 px-2 py-0.5 text-[10px] font-bold text-sky-200 shrink-0"
      >
        <Lock className="h-2.5 w-2.5" />
        <span>{isAr ? 'بدون حذف' : 'Sans supp.'}</span>
      </span>
    ) : null

  const scrollBodyTo = (position: 'top' | 'bottom') => {
    const bodyEl = bodyRef.current
    const mainEl = scrollContainerRef?.current
    const targetEl =
      bodyEl && bodyEl.scrollHeight > bodyEl.clientHeight + 4
        ? bodyEl
        : mainEl || bodyEl
    if (!targetEl) return
    targetEl.scrollTo({
      top: position === 'top' ? 0 : targetEl.scrollHeight,
      behavior: 'smooth',
    })
  }

  if (workspaceMode === 'classic') {
    return (
      <div
        data-salges-template="classic"
        className="salges-template-window flex-1 flex flex-col min-h-0 min-w-0 print:border-0 print:shadow-none print:bg-white print:overflow-visible"
        style={{
          backgroundColor: '#c0c0c0',
          borderTop: '2px solid #ffffff',
          borderLeft: '2px solid #ffffff',
          borderRight: '2px solid #404040',
          borderBottom: '2px solid #404040',
          boxShadow: 'inset -1px -1px 0px #808080, inset 1px 1px 0px #dfdfdf',
        }}
      >
        {/* En-tête unifié Mode Desktop Classique */}
        <div
          data-salges-template-header="classic"
          className="no-print print:hidden shrink-0 px-2 sm:px-2.5 py-1 flex items-center justify-between gap-1.5 sm:gap-2 select-none"
          style={{
            backgroundColor: '#0000ff',
            borderBottom: '2px solid #000080',
            color: '#ffffff',
            fontFamily: 'Tahoma, "MS Sans Serif", sans-serif',
          }}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span
              className="px-1.5 py-0.5 text-[10px] font-black tracking-wider shrink-0"
              style={{
                backgroundColor: '#000080',
                color: '#ffff99',
                border: '1px solid #8080ff',
              }}
            >
              {headerMeta.code}
            </span>
            <span className="font-bold text-xs sm:text-[13px] tracking-wide truncate" style={{ color: '#ffffff' }}>
              {headerMeta.title}
            </span>
            <span className="text-[11px] font-semibold hidden xl:inline shrink-0" style={{ color: '#ffff99' }}>
              · {isAr ? 'النمط الكلاسيكي الموحد' : 'Modèle Desktop Classique'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={isAr ? 'تبديل وضع ملء المساحة (Alt+F)' : 'Basculer le mode Plein Espace (Alt+F)'}
                className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-black cursor-pointer"
                style={{
                  backgroundColor: focusMode ? '#ffff99' : '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                <span>{focusMode ? (isAr ? 'إنهاء التركيز' : 'Quitter Focus') : (isAr ? 'تركيز' : 'Focus')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleWorkspaceMode}
              title={isAr ? 'التبديل إلى الواجهة العصرية' : 'Basculer vers le Style Moderne'}
              className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-black cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <Sparkles className="h-3 w-3 text-sky-700" />
              <span>{isAr ? 'الوضع العصري' : 'Moderne'}</span>
            </button>

            <span className="text-[11px] font-bold hidden md:inline" style={{ color: '#bae6fd' }}>
              {isAr ? `المستخدم: ${activeUsername}` : `Utilisateur : ${activeUsername}`}
            </span>
            <span className="text-[11px] font-bold hidden sm:inline" style={{ color: '#ffff99' }}>
              {currentAgency}
            </span>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleSidebar}
                title={
                  secondaryCollapsed
                    ? isAr
                      ? 'إظهار القائمة الجانبية'
                      : 'Afficher le volet latéral'
                    : isAr
                    ? 'طي القائمة الجانبية'
                    : 'Réduire / Agrandir le volet'
                }
                className="w-6 h-6 sm:w-4 sm:h-4 text-[10px] font-bold flex items-center justify-center text-black cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                _
              </button>
              <button
                type="button"
                onClick={onMaximizePane}
                title={isAr ? 'ملء الشاشة' : 'Plein écran'}
                className="hidden sm:flex w-4 h-4 text-[10px] font-bold items-center justify-center text-black cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                □
              </button>
              <button
                type="button"
                onClick={onCloseToHome}
                title={isAr ? 'إغلاق الشاشة والعودة للرئيسية' : 'Fermer le formulaire'}
                className="w-6 h-6 sm:w-4 sm:h-4 text-[10px] font-bold flex items-center justify-center text-black hover:bg-red-600 hover:text-white cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {/* Corps unifié du formulaire Classique */}
        <SalgesScreenPermissionsContext.Provider value={effectivePerms}>
          <div
            ref={bodyRef}
            data-salges-template-body="classic"
            data-perm-readonly={!effectivePerms.canEdit ? 'true' : undefined}
            data-perm-no-delete={!effectivePerms.canDelete ? 'true' : undefined}
            onClickCapture={handlePermissionClickCapture}
            onSubmitCapture={handlePermissionSubmitCapture}
            className="salges-template-body flex-1 flex flex-col min-h-0 min-w-0 overflow-auto p-1 sm:p-1.5 print:overflow-visible print:p-0 print:bg-white"
            style={{ backgroundColor: '#c0c0c0' }}
          >
            {effectivePerms.canView ? children : renderRestrictedScreen()}
          </div>
        </SalgesScreenPermissionsContext.Provider>

        {/* Barre inférieure unifiée Mode Desktop Classique */}
        <div
          data-salges-template-footer="classic"
          className="no-print print:hidden shrink-0 px-2 py-0.5 flex items-center justify-between gap-2 text-[11px] select-none"
          style={{
            backgroundColor: '#d4d0c8',
            borderTop: '1px solid #ffffff',
            fontFamily: 'Tahoma, "MS Sans Serif", sans-serif',
            color: '#000000',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="px-1.5 py-0.2 text-[10px] font-bold shrink-0"
              style={{
                backgroundColor: '#c0c0c0',
                color: '#000080',
                borderTop: '1px solid #404040',
                borderLeft: '1px solid #404040',
                borderRight: '1px solid #ffffff',
                borderBottom: '1px solid #ffffff',
              }}
            >
              {headerMeta.code} · {headerMeta.sectionBadge}
            </span>
            <button
              type="button"
              onClick={() => scrollBodyTo('top')}
              title={isAr ? 'أعلى الصفحة' : 'Haut de page'}
              className="px-1.5 h-4 text-[9px] font-bold flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <ArrowUp className="h-2.5 w-2.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollBodyTo('bottom')}
              title={isAr ? 'أسفل الصفحة' : 'Bas de page'}
              className="px-1.5 h-4 text-[9px] font-bold flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <ArrowDown className="h-2.5 w-2.5" />
            </button>
            <span className="hidden md:inline ml-1 text-[10px] font-semibold truncate" style={{ color: '#000080' }}>
              {isAr
                ? 'النمط المكتبي الكلاسيكي · مستودع دانون'
                : 'Mode Desktop Classique · Dépositaire Centrale Danone'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold shrink-0">
            <span
              className="px-1.5 hidden md:inline truncate max-w-[180px]"
              style={{ border: '1px inset #808080', color: '#000000' }}
            >
              {currentAgency}
            </span>
            <span className="px-1.5" style={{ border: '1px inset #808080' }}>
              {currentTime || '08:00'}
            </span>
            <span className="px-1.5 hidden sm:inline" style={{ border: '1px inset #808080', color: '#000080' }}>
              {isAr ? 'جاهز' : 'PRÊT'}
            </span>
          </div>
        </div>
      </div>
    )
  }

  // ==================== STYLE MODERNE UNIFIÉ ====================
  return (
    <div
      data-salges-template="smart"
      className="salges-template-window flex-1 flex flex-col min-h-0 min-w-0 rounded-xl border border-slate-200/90 bg-white shadow-sm overflow-hidden print:border-0 print:shadow-none print:rounded-none print:overflow-visible"
    >
      {/* En-tête unifié Mode Moderne (Allégé) */}
      <header
        data-salges-template-header="smart"
        className="no-print print:hidden shrink-0 px-2 sm:px-3.5 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 bg-gradient-to-r from-slate-900 via-slate-800 to-[#0c4a6e] text-white border-b border-slate-700/80 select-none"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 border border-sky-400/40 px-1.5 sm:px-2 py-0.5 text-[10px] font-black tracking-wider text-sky-200 shrink-0">
            <Layers className="hidden sm:inline h-3 w-3 text-sky-300" />
            {headerMeta.code}
          </span>
          <h2 className="text-xs sm:text-[13px] font-bold tracking-tight text-white truncate">
            {headerMeta.title}
          </h2>
          <span className="hidden md:inline-flex items-center rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200 shrink-0">
            {headerMeta.sectionBadge}
          </span>
          {permissionStatusBadge}
          {density !== 'compact' && (
            <span className="hidden 2xl:inline text-[11px] text-slate-300/85 truncate">
              — {headerMeta.subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {focusMode && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-sky-100 max-w-[180px] truncate">
              <Building2 className="h-3 w-3 text-sky-300 shrink-0" />
              <span className="truncate">{currentAgency}</span>
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSidebar}
            title={
              secondaryCollapsed
                ? isAr
                  ? 'إظهار القائمة الجانبية'
                  : 'Afficher le panneau latéral'
                : isAr
                ? 'طي القائمة الجانبية'
                : 'Réduire le panneau latéral'
            }
            className="inline-flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 transition cursor-pointer"
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>

          {!onToggleFocusMode && (
            <button
              type="button"
              onClick={onMaximizePane}
              title={isAr ? 'توسيع الشاشة' : 'Mode plein écran'}
              className="hidden sm:inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 transition cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}

          {pathname !== '/admin' && (
            <button
              type="button"
              onClick={onCloseToHome}
              title={isAr ? 'العودة إلى الرئيسية' : 'Fermer et revenir à l’accueil'}
              className="inline-flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-rose-500/20 hover:bg-rose-600 border border-rose-400/30 text-rose-100 hover:text-white transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Corps unifié Mode Moderne */}
      <SalgesScreenPermissionsContext.Provider value={effectivePerms}>
        <div
          ref={bodyRef}
          data-salges-template-body="smart"
          data-perm-readonly={!effectivePerms.canEdit ? 'true' : undefined}
          data-perm-no-delete={!effectivePerms.canDelete ? 'true' : undefined}
          onClickCapture={handlePermissionClickCapture}
          onSubmitCapture={handlePermissionSubmitCapture}
          className={`salges-template-body flex-1 flex flex-col min-h-0 min-w-0 overflow-auto bg-[#f8fafc] print:overflow-visible print:p-0 print:bg-white ${
            density === 'compact' ? 'p-1.5 sm:p-2' : 'p-2 sm:p-3.5'
          }`}
        >
          {effectivePerms.canView ? children : renderRestrictedScreen()}
        </div>
      </SalgesScreenPermissionsContext.Provider>
    </div>
  )
}
