'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  User,
  Settings,
  Shield,
  ChevronDown,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

// Role definitions based on posType mapping
type Role = 'admin' | 'seller' | 'operator'
type PosType = 'ADMIN' | 'VENDEUR' | 'OTHER'

const ROLE_OPTIONS = [
  { value: 'admin', label: isAr ? 'الإدارة' : 'Admin', posTypes: ['ADMIN'] },
  { value: 'seller', label: isAr ? 'بائع' : 'Seller', posTypes: ['VENDEUR'] },
  { value: 'operator', label: isAr ? 'مشغل' : 'Operator', posTypes: ['OTHER'] },
]

function isAr(): boolean {
  // Will be evaluated at runtime; for now use a placeholder
  return false
}

export default function UserRoleSelectionPage() {
  const router = useRouter()
  const [selectedRole, setSelectedRole] = useState<Role>('operator')
  const [posType, setPosType] = useState<PosType>('OTHER')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    // Initialize from stored preferences or defaults
    const storedRole = localStorage.getItem('salges_user_role')
    const storedPosType = localStorage.getItem('salges_user_pos_type')
    if (storedRole) {
      setSelectedRole(storedRole as Role)
    }
    if (storedPosType) {
      setPosType(storedPosType as PosType)
    }
  }, [])

  const handleRoleChange = (role: Role) => {
    setSelectedRole(role)
    localStorage.setItem('salges_user_role', role)
    // Dispatch event to update the global role state
    try {
      window.dispatchEvent(
        new CustomEvent('salges-role-change', {
          detail: { role, mode: 'smart' },
        })
      )
    } catch {}
    toast.success(`${ROLE_OPTIONS.find((r) => r.value === role)?.label} تم اختياره!`)
  }

  const handlePosTypeChange = (posType: PosType) => {
    setPosType(posType)
    localStorage.setItem('salges_user_pos_type', posType)
    // Map posType to role
    const roleMap: Record<PosType, Role> = {
      ADMIN: 'admin',
      VENDEUR: 'seller',
      OTHER: 'operator',
    }
    const mappedRole = roleMap[posType]
    if (mappedRole) {
      handleRoleChange(mappedRole)
    }
  }

  const getRoleLabel = (role: Role) => {
    return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role
  }

  return (
    <div className="w-full font-sans select-none text-slate-800">
      <div className="max-w-md mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">
          {isAr ? 'اختيار الدور' : 'Role Selection'}
        </h1>

        <div className="bg-white rounded-lg shadow-sm p-8">
          <p className="text-[11px] text-slate-500 mb-6">
            {isAr
              ? 'حدد دورك للوصول إلى الميزات المناسبة'
              : 'Select your role to access appropriate features'}
          </p>

          <div className="space-y-4">
            {ROLE_OPTIONS.map((roleOpt) => {
              const isSelected = selectedRole === roleOpt.value
              return (
                <label key={roleOpt.value} className="flex items-center gap-3 px-3 py-2 rounded-border border-slate-300 cursor-pointer hover:border-sky-400 transition">
                  <input
                    type="radio"
                    checked={isSelected}
                    onChange={() => handleRoleChange(roleOpt.value)}
                    className="h-4 w-4 rounded border-sky-600 text-sky-600"
                  />
                  <div>
                    <span className="font-medium text-slate-900">
                      {roleOpt.label}
                    </span>
                    <p className="text-[10px] text-slate-500">
                      {roleOpt.posTypes.map((pt) => pt).join(', ')}
                    </p>
                  </div>
                </label>
              )
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 bg-[#f8fafc]">
            <p className="text-[10px] text-slate-500 mb-3">
              {isAr
                ? 'Type POS: القيمة المختارة تحدد الأذونات والوصول للميزات'
                : 'POS Type: The selected type determines permissions and feature access'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {['ADMIN', 'VENDEUR', 'OTHER'].map((pt) => (
                <button
                  key={pt}
                  onClick={() => handlePosTypeChange(pt as PosType)}
                  className`
                    px-3 py-1 rounded text-[10px] font-medium transition
                    ${isAr ? 'text-right' : 'text-left'}
                    ${posType === pt ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 border-slate-300'}
                  `
                >
                  {pt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}