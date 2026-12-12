'use client'

import * as React from 'react'
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

const DropdownMenu = DropdownMenuPrimitive.Root
const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger
const DropdownMenuContent = DropdownMenuPrimitive.Content
const DropdownMenuItem = DropdownMenuPrimitive.Item
const DropdownMenuCheckboxItem = DropdownMenuPrimitive.CheckboxItem
const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup
const DropdownMenuRadioItem = DropdownMenuPrimitive.RadioItem
const DropdownMenuLabel = DropdownMenuPrimitive.Label
const DropdownMenuSeparator = DropdownMenuPrimitive.Separator
const DropdownMenuGroup = DropdownMenuPrimitive.Group
const DropdownMenuPortal = DropdownMenuPrimitive.Portal
const DropdownMenuSub = DropdownMenuPrimitive.Sub
const DropdownMenuSubContent = DropdownMenuPrimitive.SubContent
const DropdownMenuSubTrigger = DropdownMenuPrimitive.SubTrigger

type DropdownMenuContentProps = React.ComponentPropsWithRef<typeof DropdownMenuContent> & {
  isRtl?: boolean
}

const DropdownMenuContentWrapper = React.forwardRef<
  HTMLDivElement,
  DropdownMenuContentProps
>(({ className, children, isRtl = false, ...props }, ref) => (
  <DropdownMenuContent
    ref={ref}
    className={cn(
      'w-64 rounded-md border border-slate-200 bg-white p-1 shadow-lg',
      'animate-in fade-in zoom-in-95 duration-200',
      isRtl ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
      className
    )}
    {...props}
  >
    <div className="react-dropdown-menu-content">{children}</div>
  </DropdownMenuContent>
))
DropdownMenuContentWrapper.displayName = 'DropdownMenuContentWrapper'

const DropdownMenuItemWrapper = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuItem> & {
    roleId?: string
    activeRole?: string
    isRtl?: boolean
  }
>(({ className, children, roleId, activeRole, isRtl = false, ...props }, ref) => (
  <DropdownMenuItem
    ref={ref}
    className={cn(
      'relative flex cursor-pointer select-none items-center rounded-sm px-2.5 py-1.5 text-xs font-medium outline-none',
      roleId === activeRole
        ? 'bg-[#e0f2fe] text-[#0369a1] font-bold shadow-xs'
        : 'text-slate-600 hover:bg-slate-100',
      'data-[active]:bg-[#e0f2fe] data-[active]:text-[#0369a1] data-[active]:font-bold',
      isRtl ? 'text-right' : 'text-left',
      className
    )}
    {...props}
  >
    {roleId === activeRole && (
      <Check className={cn('mr-1.5 ml-0.5 h-3.5 w-3.5 shrink-0 text-[#0369a1]', isRtl ? 'ml-auto mr-0' : '')} />
    )}
    {children}
  </DropdownMenuItem>
))
DropdownMenuItemWrapper.displayName = 'DropdownMenuItemWrapper'

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContentWrapper as DropdownMenuContent,
  DropdownMenuItemWrapper as DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  ChevronDown,
}
